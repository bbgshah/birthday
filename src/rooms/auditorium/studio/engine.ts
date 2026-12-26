import { BANKS, CHANNELS } from "./channels";
import type { DevDef, PortDef, VDesc } from "./types";
import { cableMode, plugFits } from "./patching";
import { DEFS } from "./devices";
import { DEFAULT_HALL_VOLUME, Spatial } from "./spatial";
import { S } from "./devices/shared";
import { rmsPk } from "./util";
import {audioLatencyReport} from "./audio-reliability.ts";
import {nextMeterSample,meterReading,type MeterSample} from "./console/meter-model.ts";

const KEY = "birthday-studio1";
const PATCH_VERSION = 8;
const HALL_LEVEL_VERSION = 2;

export class Port {
  node!: GainNode;
  cables: Cable[] = [];
  an: (AnalyserNode|undefined)[] = [];
  splitter?:ChannelSplitterNode;
  lv: MeterSample[] = [];
  constructor(public dev: Dev, public def: PortDef) {}
  get key() { return `${this.dev.def.id}.${this.def.id}`; }
  get label() { return `${this.dev.def.model} · ${this.def.name}`; }
}
export class Dev {
  st: Record<string, number> = {};
  n: Record<string, any> = {};
  ports: Port[];
  by = new Map<string, Port>();
  constructor(public def: DevDef) {
    this.ports = def.ports.map(p => new Port(this, p));
    this.ports.forEach(p => this.by.set(p.def.id, p));
    if (def.stage) this.st.pwr = 1;
    for (const c of def.ctls) this.st[c.id] = c.k === "knob" ? c.def : c.k === "button" ? 0 : (c.def ?? 0);
  }
}
class Cable {
  constructor(public id: number, public a: Port, public b: Port, public mode: "ok" | "level" | "none") {}
}

// The studio: devices, cables, mains, WebAudio graph. The AudioContext is created on the first user gesture (ensure()).
export class Engine {
  readonly patchVersion = PATCH_VERSION;
  ctx: AudioContext | null = null;
  sp!: Spatial;
  sink!: GainNode;
  devs: Dev[] = DEFS.map((d: DevDef) => new Dev(d));
  by = new Map<string, Dev>(this.devs.map(d => [d.def.id, d] as [string, Dev]));
  cables: Cable[] = [];
  mains = [true, false, false, false];
  subs = new Set<() => void>();
  private seqT: number[] = [];
  private saveT = 0;
  private nid = 1;
  meterBudget = 12;
  private videoPath = new Set<Port>();

  constructor() {
    (window as any).StudioEngine = this; // read by multiplayer sync
    this.load();
    this.dev("ms").st.play = 0;
    this.stopTests();
    this.seq(this.dev("pow").st.main === 1);
  }

  // Calibration is session-only, even for saves made before the rack was wired.
  stopTests() {
    this.dev("sg").st.pwr = 0;
    this.dev("avp").st.tt = 0;
  }

  dev(id: string) { return this.by.get(id)!; }
  port(d: Dev, id: string) { return d.by.get(id)!; }
  pwr(d: Dev) { return !d.def.stage || (d.st.pwr === 1 && this.mains[d.def.stage] && !!this.ctx); }
  emit() { this.subs.forEach(f => f()); }

  // Power sequencer: sources first, amplifiers last; off in one go.
  seq(on: boolean) {
    this.seqT.forEach(clearTimeout); this.seqT = [];
    if (!on) { this.stopTests(); this.mains = [true, false, false, false]; this.refresh(); return; }
    [200, 1600, 3000].forEach((ms, i) => this.seqT.push(window.setTimeout(() => { this.mains[i + 1] = true; this.refresh(); }, ms)));
  }

  ensure(): AudioContext {
    if (this.ctx) {
      if (this.ctx.state !== "running" && this.ctx.state !== "closed") void this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    let c:AudioContext;
    try{c=new AC({latencyHint:"interactive",sampleRate:48_000});}
    catch{c=new AC({latencyHint:"interactive"});}
    this.ctx=c;
    this.sink = c.createGain(); this.sink.gain.value = 0; this.sink.connect(c.destination);
    this.sp = new Spatial(c);
    for (const d of this.devs) for (const p of d.ports) {
      const n = p.def.ch ?? 1, g = p.node = c.createGain();
      g.channelCount = n; g.channelCountMode = "explicit"; g.channelInterpretation = n > 2 ? "discrete" : "speakers";
    }
    for (const d of this.devs) d.def.init?.(d, this);
    for (const cb of this.cables) this.wire(cb);
    this.refresh();
    if (c.state !== "running") void c.resume().catch(() => {});
    return c;
  }
  latency(){
    const c=this.ctx;
    return c?audioLatencyReport(c.sampleRate,c.baseLatency,c.outputLatency):undefined;
  }
  private wire(cb: Cable) { if (this.ctx && cb.mode !== "none") cb.a.node.connect(cb.b.node); }

  check(a: Port, b: Port): { ok: boolean; msg: string; o?: Port; i?: Port; mode?: Cable["mode"] } {
    if (a.def.dir === b.def.dir) return { ok: false, msg: "Pick one output and one input." };
    const o = a.def.dir === "out" ? a : b, i = o === a ? b : a;
    if (o.dev === i.dev) return { ok: false, msg: "A device cannot be patched into itself." };
    if (!plugFits(o.def.conn, i.def.conn)) return { ok: false, msg: `${o.def.conn.toUpperCase()} plug does not fit a ${i.def.conn.toUpperCase()} socket.` };
    if (o.def.conn === "pcm" && o.def.ch !== i.def.ch) return { ok: false, msg: "PCM bank widths differ." };
    if (i.cables.length) return { ok: false, msg: `${i.label} already has a cable.` };
    const mode = cableMode(o.def.sig, i.def.sig);
    return { ok: true, msg: "", o, i, mode };
  }
  note(cb: Cable) {
    if (cb.mode === "none") return "Plugged in, but this signal type means nothing to that input: no audio.";
    if (cb.mode === "level") return `${cb.a.def.sig}-level signal into a ${cb.b.def.sig}-level input: expect wrong levels.`;
    return "";
  }
  plug(a: Port, b: Port, notify = true): { ok: boolean; msg: string } {
    const r = this.check(a, b);
    if (!r.ok) return r;
    const cb = new Cable(this.nid++, r.o!, r.i!, r.mode!);
    this.cables.push(cb); cb.a.cables.push(cb); cb.b.cables.push(cb);
    this.wire(cb);
    if (notify) { this.refresh(); this.save(); }
    return { ok: true, msg: this.note(cb) };
  }
  unplug(cb: Cable, notify = true) {
    if (this.ctx && cb.mode !== "none") try { cb.a.node.disconnect(cb.b.node); } catch { /* not connected */ }
    this.cables = this.cables.filter(x => x !== cb);
    cb.a.cables = cb.a.cables.filter(x => x !== cb); cb.b.cables = cb.b.cables.filter(x => x !== cb);
    if (notify) { this.refresh(); this.save(); }
  }
  syncPatch(values: unknown[]) {
    const key = (c: Cable) => c.a.key + ">" + c.b.key;
    const find = (value: string) => {
      const [device, port] = value.split(".");
      return this.by.get(device)?.by.get(port);
    };
    const next = new Map<string, [Port, Port]>();
    for (const value of values) {
      if (typeof value !== "string") return;
      const [output, input, extra] = value.split(">");
      if (extra !== undefined || !input) return;
      const a = find(output), b = find(input);
      if (!a || !b) return;
      next.set(value, [a, b]);
    }
    const have = new Set(this.cables.map(key));
    for (const cable of this.cables) if (!next.has(key(cable))) this.unplug(cable, false);
    for (const [id, [a, b]] of next) if (!have.has(id)) this.plug(a, b, false);
    this.refresh();
    this.save();
  }

  dest(p: Port): Port | null { const c = p.cables[0]; return c ? (c.a === p ? c.b : c.a) : null; }

  video(p: Port): VDesc | null {
    if (!this.ctx) return null;
    const cb = p.cables[0];
    if (!cb || cb.mode === "none" || cb.b !== p || !this.pwr(cb.a.dev) || this.videoPath.has(p)) return null;
    this.videoPath.add(p);
    try { return cb.a.dev.def.video?.(cb.a.dev, this, cb.a.def.id) ?? null; }
    finally { this.videoPath.delete(p); }
  }
  // The picture that reaches the cinema screen (display processor input), or null.
  screen(): VDesc | null {
    const d = this.dev("dpx");
    if (!this.pwr(d)) return null;
    const v = this.video(this.port(d, "in"));
    return v && { ...v, br: v.br * d.st.br * [.88, 1, 1.12][d.st.lamp] };
  }

  private meterSource(port: Port) {
    const cable = port.cables[0];
    return port.dev.def.id === "spk" && cable?.mode === "ok" ? cable.a : port;
  }

  lvl(port: Port, ch = 0): number {
    const p=this.meterSource(port);
    if(!this.ctx||!Number.isInteger(ch)||ch<0||ch>=(p.def.ch??1))return -90;
    if(!p.an[ch]){
      // Allocate only the requested lane. A 14-channel trunk must not
      // exceed the remaining per-frame metering allocation budget.
      if(this.meterBudget<=0)return -90;
      this.meterBudget--;
      const n=p.def.ch??1,a=this.ctx.createAnalyser();a.fftSize=1024;a.connect(this.sink);
      if(n>1){
        if(!p.splitter){p.splitter=this.ctx.createChannelSplitter(n);p.node.connect(p.splitter);}
        p.splitter.connect(a,ch);
      }else p.node.connect(a);
      p.an[ch]=a;
    }
    const t=performance.now(),previous=p.lv[ch];
    if(!previous||t-previous.t>=75){
      const [rms,pk]=rmsPk(p.an[ch]!);
      p.lv[ch]=nextMeterSample(previous,rms,pk,t);
    }
    return p.lv[ch].rms;
  }
  pk(p: Port, ch = 0) { this.lvl(p, ch); return this.meterSource(p).lv[ch]?.pk ?? -90; }
  meter(port:Port,ch=0){
    const p=this.meterSource(port),active=this.ctx?.state==="running"&&this.pwr(p.dev);
    if(active)this.lvl(port,ch);
    return meterReading(p.lv[ch],active,performance.now());
  }

  set(d: Dev, id: string, v: number) {
    if (!Object.hasOwn(d.st, id) || !Number.isFinite(v)) return;
    if (d.def.id === "ms" && id === "play" && v && !d.n.el) return;
    const control = d.def.ctls.find(item => item.id === id);
    if (control?.k === "select" && (!Number.isInteger(v) || v < 0 || v >= control.opts.length)) return;
    d.st[id] = control?.k === "knob" ? Math.min(control.max, Math.max(control.min, v)) : v;
    if (d.def.id === "ms" && d.st.play && id === "play") this.stopTests();
    if (d.def.id === "pow" && id === "main") this.seq(v === 1);
    else this.refresh(d, id);
    this.save();
  }
  act(d: Dev, id: string) { this.ensure(); d.def.action?.(d, this, id); this.refresh(d, id); }

  refresh(only?: Dev, id?: string) {
    if (this.ctx) for (const d of this.devs) {
      d.def.apply?.(d, this, d === only ? id : undefined);
      const on = this.pwr(d) && (d.def.ready?.(d, this) ?? true);
      for (const p of d.ports) if (p.def.dir === "out") S(this, p.node.gain, on ? 1 : 0);
    }
    this.emit();
  }

  save() {
    clearTimeout(this.saveT);
    this.saveT = window.setTimeout(() => {
      try {
        const s: Record<string, Record<string, number>> = {};
        this.devs.forEach(d => { s[d.def.id] = d.st; });
        localStorage.setItem(KEY, JSON.stringify({ wired: true, cinemaPatch: PATCH_VERSION, hallLevelVersion: HALL_LEVEL_VERSION, s, c: this.cables.map(c => [c.a.key, c.b.key]) }));
      } catch { /* storage unavailable */ }
    }, 400);
  }
  private load() {
    try {
      let j;
      try { j = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { j = null; }
      if (!j?.wired) {
        Object.assign(this.dev("mx").st, { pn1: -1, pn2: 1, f1: 0, f2: 0 });
      }
      const saved = j ?? {};
      const old = saved.cinemaPatch < PATCH_VERSION || !saved.cinemaPatch;
      for (const d of this.devs) {
        const state = saved.s?.[d.def.id];
        if (!state || typeof state !== "object") continue;
        for (const [key, value] of Object.entries(state)) {
          const id = old && d.def.id === "hall-volume" && (key === "Lc" || key === "Rc") ? key.toUpperCase() : key;
          if (old && ((d.def.id === "avp" && (key === "tt" || /^tr\d/.test(key))) ||
            (d.def.id === "pa" && /^[gm]\d/.test(key)))) continue;
          if (!Object.hasOwn(d.st, id) || typeof value !== "number" || !Number.isFinite(value)) continue;
          const control = d.def.ctls.find(item => item.id === id);
          if (control?.k === "select" && (!Number.isInteger(value) || value < 0 || value >= control.opts.length)) continue;
          d.st[id] = control?.k === "knob"
            ? Math.min(control.max, Math.max(control.min, value))
            : id === "pwr" || control?.k === "toggle" ? Number(value === 1) : value;
        }
      }
      const hallVolume = this.dev("hall-volume");
      const migrateDefaultLevel = saved.hallLevelVersion !== HALL_LEVEL_VERSION && [0, 2].includes(saved.s?.["hall-volume"]?.master);
      if (migrateDefaultLevel) hallVolume.st.master = DEFAULT_HALL_VOLUME;
      if (this.dev("avp").st.in === 6) this.dev("avp").st.in = 0;
      const find = (k: string) => { const [di, pi] = String(k).split("."); return this.by.get(di)?.by.get(pi); };
      const patch: string[][] = [
        ["ms.hdmi", "vmx.i1"], ["tpg.o", "vmx.i2"], ["vmx.oa", "dcp.h1"],
        ["dcp.ho", "avp.h1"], ["avp.ho", "vsc.i"], ["vsc.o", "dpx.in"],
        ["dpx.out", "mon.in"], ["ms.coax", "dac.coax"], ["ms.opt", "dac.opt"],
        ["dac.xl", "mx.c1"], ["dac.xr", "mx.c2"], ["ph.ol", "mx.tl"], ["ph.or", "mx.tr"],
        ["stems.dry", "avp.dry"], ["stems.wet", "avp.wet"],
      ];
      for (let bank = 0; bank < BANKS; bank++) patch.push(["stems.b" + bank, "avp.b" + bank], ["avp.p" + bank, "io.b" + bank]);
      for (let i = 1; i <= CHANNELS.length; i++) {
        patch.push(["io.o" + i, "pa.i" + i], ["pa.o" + i, "spk.s" + i]);
        if (i > 2 && i <= 8) patch.push(["sg.o" + i, "mx.c" + i]);
      }
      for (const side of ["l", "r"]) {
        patch.push(["mx.m" + side, "geq.i" + side], ["geq.o" + side, "lim.i" + side],
          ["lim.o" + side, "vu.i" + side], ["vu.t" + side, "rta.i" + side],
          ["rta.t" + side, "fosi.i" + side], ["fosi.t" + side, "nf" + side + ".in"],
          ["mx.c" + side, "cue.i" + side]);
      }
      const cables: string[][] = Array.isArray(saved.c) ? saved.c.filter((pair: unknown): pair is string[] =>
        Array.isArray(pair) && pair.length === 2 && pair.every(port => typeof port === "string")) : [];
      const rebuiltPort = /^(?:avp\.[ap]\d|pa\.[io]\d|spk\.s\d|height\.)/;
      const preserved = old ? cables.filter(pair => pair.every(port => !rebuiltPort.test(port))) : cables;
      const defaults = !saved.wired ? patch : old ? patch.filter(([a, b]) =>
        rebuiltPort.test(a) || rebuiltPort.test(b) || a.startsWith("stems.")) : [];
      for (const pair of [...preserved, ...defaults]) {
        const a = find(pair[0]), b = find(pair[1]);
        if (!a || !b) continue;
        const r = this.check(a, b);
        if (!r.ok) continue;
        const cb = new Cable(this.nid++, r.o!, r.i!, r.mode!);
        this.cables.push(cb); cb.a.cables.push(cb); cb.b.cables.push(cb);
      }
      if (saved.wired && (old || migrateDefaultLevel)) this.save();
    } catch { /* ignore corrupt save */ }
  }
}
