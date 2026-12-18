import { CHANNELS, LEGACY } from "./channels";
import type { Conn, DevDef, PortDef, VDesc } from "./types";
import { DEFS } from "./devices";
import { Spatial } from "./spatial";
import { rmsPk } from "./util";

const AN = (s: string) => s === "line" || s === "mic" || s === "phono";
const KEY = "birthday-studio1";
const PATCH_VERSION = 6;
const formerNames = ["FL", "FR", "C", "LFE", "SL", "SR", "BL", "BR", "TFL", "TFR", "TRL", "TRR",
  "LFE2", "LW", "RW", "TSL", "TSR", "LFE3", "LFE4"];
const formerIndices = LEGACY.map(name => CHANNELS.indexOf(name));

function migrateSettings(device: string, key: string) {
  if (device === "hall-volume") {
    const i = formerNames.indexOf(key);
    return i >= 0 ? LEGACY[i] : key;
  }
  const match = (device === "avp" ? /^(tr|ds)(\d+)$/ : device === "pa" ? /^(g|m)(\d+)$/ : /^$/).exec(key);
  if (!match || !match[1]) return key;
  const offset = device === "avp" ? 0 : 1, index = formerIndices[Number(match[2]) - offset];
  return index === undefined ? "" : match[1] + (index + offset);
}

function migratePort(key: string) {
  const numbered = /^(avp\.[ap]|pa\.[io]|spk\.s)(\d+)$/.exec(key);
  if (!numbered) return key;
  const index = formerIndices[Number(numbered[2]) - 1];
  return index === undefined ? "" : numbered[1] + (index + 1);
}

export class Port {
  node!: GainNode;
  cables: Cable[] = [];
  an: AnalyserNode[] | null = null;
  lv: { rms: number; pk: number; t: number }[] = [];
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
export class Cable {
  constructor(public id: number, public a: Port, public b: Port, public mode: "ok" | "level" | "none") {}
}

const fits = (a: Conn, b: Conn) => a === b || (a === "combo" && (b === "xlr" || b === "trs")) || (b === "combo" && (a === "xlr" || a === "trs"));

// The studio: devices, cables, mains, WebAudio graph. The AudioContext is created on the first user gesture (ensure()).
export class Engine {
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
    if (this.ctx) { if (this.ctx.state === "suspended") void this.ctx.resume(); return this.ctx; }
    const AC = window.AudioContext || (window as any).webkitAudioContext;
    const c = this.ctx = new AC({ latencyHint: .2 });
    this.sink = c.createGain(); this.sink.gain.value = 0; this.sink.connect(c.destination);
    this.sp = new Spatial(c);
    for (const d of this.devs) for (const p of d.ports) {
      const n = p.def.ch ?? 1, g = p.node = c.createGain();
      g.channelCount = n; g.channelCountMode = "explicit"; g.channelInterpretation = n > 2 ? "discrete" : "speakers";
    }
    for (const d of this.devs) d.def.init?.(d, this);
    for (const cb of this.cables) this.wire(cb);
    this.refresh();
    return c;
  }
  private wire(cb: Cable) { if (this.ctx && cb.mode !== "none") cb.a.node.connect(cb.b.node); }

  check(a: Port, b: Port): { ok: boolean; msg: string; o?: Port; i?: Port; mode?: Cable["mode"] } {
    if (a.def.dir === b.def.dir) return { ok: false, msg: "Pick one output and one input." };
    const o = a.def.dir === "out" ? a : b, i = o === a ? b : a;
    if (o.dev === i.dev) return { ok: false, msg: "A device cannot be patched into itself." };
    if (!fits(o.def.conn, i.def.conn)) return { ok: false, msg: `${o.def.conn.toUpperCase()} plug does not fit a ${i.def.conn.toUpperCase()} socket.` };
    if (i.cables.length) return { ok: false, msg: `${i.label} already has a cable.` };
    const mode = o.def.sig === i.def.sig ? "ok" : AN(o.def.sig) && AN(i.def.sig) ? "level" : "none";
    return { ok: true, msg: "", o, i, mode };
  }
  note(cb: Cable) {
    if (cb.mode === "none") return "Plugged in, but this signal type means nothing to that input: no audio.";
    if (cb.mode === "level") return `${cb.a.def.sig}-level signal into a ${cb.b.def.sig}-level input: expect wrong levels.`;
    return "";
  }
  plug(a: Port, b: Port): { ok: boolean; msg: string } {
    const r = this.check(a, b);
    if (!r.ok) return r;
    const cb = new Cable(this.nid++, r.o!, r.i!, r.mode!);
    this.cables.push(cb); cb.a.cables.push(cb); cb.b.cables.push(cb);
    this.wire(cb); this.refresh(); this.save();
    return { ok: true, msg: this.note(cb) };
  }
  unplug(cb: Cable) {
    if (this.ctx && cb.mode !== "none") try { cb.a.node.disconnect(cb.b.node); } catch { /* not connected */ }
    this.cables = this.cables.filter(x => x !== cb);
    cb.a.cables = cb.a.cables.filter(x => x !== cb); cb.b.cables = cb.b.cables.filter(x => x !== cb);
    this.refresh(); this.save();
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

  lvl(p: Port, ch = 0): number {
    if (!this.ctx) return -90;
    if (!p.an) {
      const n = p.def.ch ?? 1, mk = () => { const a = this.ctx!.createAnalyser(); a.fftSize = 1024; a.connect(this.sink); return a; };
      if (n > 1) { const s = this.ctx.createChannelSplitter(n); p.node.connect(s); p.an = []; for (let i = 0; i < n; i++) { const a = mk(); s.connect(a, i); p.an.push(a); } }
      else { const a = mk(); p.node.connect(a); p.an = [a]; }
    }
    const a = p.an[ch];
    if (!a) return -90;
    const t = performance.now(), l = p.lv[ch] ||= { rms: -90, pk: -90, t: 0 };
    if (t - l.t >= 12) { l.t = t; [l.rms, l.pk] = rmsPk(a); }
    return l.rms;
  }
  pk(p: Port, ch = 0) { this.lvl(p, ch); return p.lv[ch]?.pk ?? -90; }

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
      for (const p of d.ports) if (p.def.dir === "out") p.node.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, .02);
    }
    this.emit();
  }

  save() {
    clearTimeout(this.saveT);
    this.saveT = window.setTimeout(() => {
      try {
        const s: Record<string, Record<string, number>> = {};
        this.devs.forEach(d => { s[d.def.id] = d.st; });
        localStorage.setItem(KEY, JSON.stringify({ wired: true, cinemaPatch: PATCH_VERSION, s, c: this.cables.map(c => [c.a.key, c.b.key]) }));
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
          const id = old ? migrateSettings(d.def.id, key) : key;
          if (!Object.hasOwn(d.st, id) || typeof value !== "number" || !Number.isFinite(value)) continue;
          const control = d.def.ctls.find(item => item.id === id);
          if (control?.k === "select" && (!Number.isInteger(value) || value < 0 || value >= control.opts.length)) continue;
          d.st[id] = control?.k === "knob"
            ? Math.min(control.max, Math.max(control.min, value))
            : id === "pwr" || control?.k === "toggle" ? Number(value === 1) : value;
        }
      }
      if (old && saved.s?.["hall-volume"]?.gh === 1) {
        this.dev("hall-volume").st.ghl = this.dev("hall-volume").st.ghr = 1;
      }
      if (!(saved.cinemaPatch >= 2) && this.dev("avp").st.mode === 0) this.dev("avp").st.mode = 2;
      const find = (k: string) => { const [di, pi] = String(k).split("."); return this.by.get(di)?.by.get(pi); };
      const patch: string[][] = [
        ["ms.hdmi", "vmx.i1"], ["tpg.o", "vmx.i2"], ["vmx.oa", "dcp.h1"],
        ["dcp.ho", "avp.h1"], ["avp.ho", "vsc.i"], ["vsc.o", "dpx.in"],
        ["dpx.out", "mon.in"], ["ms.coax", "dac.coax"], ["ms.opt", "dac.opt"],
        ["dac.xl", "mx.c1"], ["dac.xr", "mx.c2"], ["ph.ol", "mx.tl"], ["ph.or", "mx.tr"],
        ["dcp.o9", "height.il"], ["dcp.o10", "height.ir"],
      ];
      for (let i = 1; i <= CHANNELS.length; i++) {
        patch.push(["avp.p" + i, "pa.i" + i], ["pa.o" + i, "spk.s" + i]);
        if (i > 2 && i <= 8) patch.push(["sg.o" + i, "mx.c" + i]);
      }
      for (const side of ["l", "r"]) {
        patch.push(["mx.m" + side, "geq.i" + side], ["geq.o" + side, "lim.i" + side],
          ["lim.o" + side, "vu.i" + side], ["vu.t" + side, "rta.i" + side],
          ["rta.t" + side, "fosi.i" + side], ["fosi.t" + side, "nf" + side + ".in"],
          ["mx.c" + side, "cue.i" + side]);
      }
      const cables = Array.isArray(saved.c) ? saved.c.filter((pair: unknown): pair is string[] =>
        Array.isArray(pair) && pair.length === 2 && pair.every(port => typeof port === "string")) : [];
      const migrated = old ? cables.map((pair: string[]) => pair.map(migratePort)) : cables;
      const programmeInputs = new Set(["vmx.i1", "dcp.h1", "avp.h1", "vsc.i", "dpx.in", "mon.in"]);
      const previousCount = saved.cinemaPatch >= 5 ? 19 : saved.cinemaPatch === 4 ? 13 : saved.cinemaPatch === 3 ? 12 : 8;
      const unchanged = new Set(formerIndices.slice(0, previousCount).map(i => i + 1));
      const defaults = !saved.wired ? patch : !old ? [] : patch.filter(([a, b]) => {
        if (saved.cinemaPatch < 2 || !saved.cinemaPatch) {
          return a.startsWith("pa.o") || b.startsWith("pa.i") || programmeInputs.has(b);
        }
        const output = /^(?:pa\.i|spk\.s)(\d+)$/.exec(b);
        return output !== null && !unchanged.has(Number(output[1]));
      });
      for (const pair of [...migrated, ...defaults]) {
        const a = find(pair[0]), b = find(pair[1]);
        if (!a || !b) continue;
        const r = this.check(a, b);
        if (!r.ok) continue;
        const cb = new Cable(this.nid++, r.o!, r.i!, r.mode!);
        this.cables.push(cb); cb.a.cables.push(cb); cb.b.cables.push(cb);
      }
      if (saved.wired && old) this.save();
    } catch { /* ignore corrupt save */ }
  }
}
