import type { Conn, Ctl, DevDef, PortDef, Sig, VDesc } from "./types";
import type { Dev, Engine } from "./engine";
import { DB, F, G, rmsPk, sat } from "./util";
import { face, hbar, knobArt, ladder, lcd, led, rr, txt, vuMeter } from "./gfx";
import { music, noise8, pinkBuf, tour, loopSrc } from "./audio";
import { drawPattern, paintVideo } from "./video";

// ---- tiny DSL ----
const I = (id: string, name: string, conn: Conn, sig: Sig, ch?: number): PortDef => ({ id, name, dir: "in", conn, sig, ch });
const O = (id: string, name: string, conn: Conn, sig: Sig, ch?: number): PortDef => ({ id, name, dir: "out", conn, sig, ch });
const tog = (id: string, name: string, def = 0, grp?: string): Ctl => ({ k: "toggle", id, name, def, grp });
const sel = (id: string, name: string, opts: string[], def = 0, grp?: string): Ctl => ({ k: "select", id, name, opts, def, grp });
const btn = (id: string, name: string, grp?: string): Ctl => ({ k: "button", id, name, grp });
const knob = (id: string, name: string, min: number, max: number, def: number, unit = "", x: { step?: number; grp?: string; v?: boolean; log?: boolean } = {}): Ctl =>
  ({ k: "knob", id, name, min, max, def, unit, ...x });
const range = (n: number, f: (i: number) => any) => Array.from({ length: n }, (_, i) => f(i));

const CH8 = ["FL", "FR", "C", "LFE", "SL", "SR", "BL", "BR"];
const PRE = ["FL", "FR", "C", "SUB", "SL", "SR", "BL", "BR"];
const S = (e: Engine, p: AudioParam, v: number) => p.setTargetAtTime(v, e.ctx!.currentTime, .02);
const power = (e: Engine, d: Dev) => (d.def.stage ? (d.st.pwr !== 1 ? "STANDBY (switch off)" : e.mains[d.def.stage] ? "ON" : "no mains: power the sequencer") : "ON");
const cabled = (d: Dev, ids: string[]) => ids.filter(i => d.by.get(i)!.cables.length).length;

// Generic front panel for devices without custom art.
function plain(d: Dev, e: Engine, c: CanvasRenderingContext2D, w: number, h: number, extra?: () => void) {
  face(c, w, h);
  txt(c, d.def.model, 38, h * .38, Math.max(14, Math.min(30, h * .34)), "#f2f4f8", "left", "800");
  txt(c, d.def.name, 38, h * .72, Math.max(9, Math.min(12, h * .2)), "#8b919b", "left", "500");
  if (d.def.stage) led(c, 232, h * .38, 5, e.pwr(d), "#38e07b");
  if (extra) { extra(); return; }
  const cs = d.def.ctls.filter(x => !x.grp), cw = 64, cols = Math.floor((w - 290) / cw), rows = Math.max(1, Math.floor((h - 8) / 46));
  cs.slice(0, cols * rows).forEach((k, i) => {
    const x = 270 + (i % cols) * cw + cw / 2, y = 8 + Math.floor(i / cols) * 46, v = d.st[k.id];
    if (k.k === "knob") knobArt(c, x, y + 17, 13, (v - k.min) / (k.max - k.min));
    else if (k.k === "toggle") led(c, x, y + 17, 7, v === 1, "#eeaf31");
    else if (k.k === "select") { rr(c, x - 28, y + 6, 56, 22, 3); c.fillStyle = "#06100b"; c.fill(); txt(c, k.opts[v] ?? "", x, y + 17, 10, "#8dffb8", "center", "500"); }
    else { rr(c, x - 18, y + 8, 36, 18, 4); c.fillStyle = "#3a3e46"; c.fill(); }
    txt(c, k.name.slice(0, 11), x, y + 38, 9, "#9aa0aa", "center", "600");
  });
}

// ---- power sequencer ----
const POW: DevDef = {
  id: "pow", model: "PS-8", name: "Power Sequencer", U: 1, stage: 0, ports: [], ctls: [tog("main", "MAIN BREAKER", 0)], anim: true,
  info: (d, e) => [d.st.main ? "Breaker ON. " + [1, 2, 3].map(i => `stage ${i} ${e.mains[i] ? "up" : "..."}`).join(", ") : "Breaker OFF: nothing in the room has power.", "Stage 1 sources · 2 processing · 3 amplifiers (last on, first off)."],
  art: (d, e, c, w, h) => plain(d, e, c, w, h, () => {
    led(c, 320, h * .5, 8, d.st.main === 1, "#eeaf31"); txt(c, "MAIN", 320, h * .85, 10, "#9aa0aa", "center");
    ["SRC", "PROC", "AMP"].forEach((s, i) => { led(c, 420 + i * 60, h * .5, 8, e.mains[i + 1], "#38e07b"); txt(c, s, 420 + i * 60, h * .85, 10, "#9aa0aa", "center"); });
  }),
};

// ---- Media server ----
const MS_SRC = ["7.1 channel tour", "Stereo demo: Night Drive", "Pink noise 8ch -20 dBFS", "File"];
function msFrame(d: Dev, e: Engine) {
  const cv = d.n.cv as HTMLCanvasElement, c = cv.getContext("2d")!, w = cv.width, h = cv.height, hd = e.port(d, "hdmi");
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#10131c"); g.addColorStop(1, "#04050a"); c.fillStyle = g; c.fillRect(0, 0, w, h);
  txt(c, "MS-8000", 24, 30, 22, "#8dffb8", "left", "800");
  txt(c, (d.st.play ? "PLAYING  " : "STOPPED  ") + (d.st.src === 3 ? (d.n.fileName || "no file loaded") : MS_SRC[d.st.src]), 24, 62, 17, "#cfd3da", "left", "500");
  const pos: [number, number][] = [[.25, .3], [.75, .3], [.5, .26], [.5, .6], [.1, .55], [.9, .55], [.25, .86], [.75, .86]];
  pos.forEach(([x, y], i) => {
    const l = d.st.play ? e.lvl(hd, i) : -90, a = Math.max(0, Math.min(1, (l + 55) / 45));
    c.fillStyle = `rgba(255,${Math.round(120 + 100 * a)},${Math.round(80 - 40 * a)},${.15 + .85 * a})`;
    rr(c, w * x - 38, h * y - 20, 76, 40, 8); c.fill(); txt(c, CH8[i], w * x, h * y, 17, "#fff", "center", "700");
  });
}
const MS: DevDef = {
  id: "ms", model: "MS-8000", name: "Media Server / Disc Transport", U: 2, stage: 1, anim: true,
  ports: [O("hdmi", "HDMI OUT", "hdmi", "hdmi", 8), O("coax", "COAX OUT", "rca", "digital", 2), O("opt", "OPTICAL OUT", "toslink", "digital", 2),
    ...range(8, i => O("a" + (i + 1), "ANALOG " + CH8[i], "rca", "line"))],
  ctls: [sel("src", "Source", MS_SRC, 0), tog("play", "PLAY", 0), tog("loop", "Loop", 1), btn("load", "Load file…")],
  init(d, e) {
    const c = e.ctx!, P = (i: string) => e.port(d, i), mix = G(c, 1, 8);
    d.n.mix = mix; mix.connect(P("hdmi").node);
    const sp = c.createChannelSplitter(8); mix.connect(sp);
    range(8, i => { const g = G(c, 1); sp.connect(g, i); g.connect(P("a" + (i + 1)).node); });
    const lo = G(c, 1), ro = G(c, 1), tap = (i: number, v: number, dst: AudioNode) => { const x = G(c, v); sp.connect(x, i); x.connect(dst); };
    tap(0, 1, lo); tap(2, .707, lo); tap(4, .707, lo); tap(6, .707, lo); tap(1, 1, ro); tap(2, .707, ro); tap(5, .707, ro); tap(7, .707, ro);
    const mg = c.createChannelMerger(2); lo.connect(mg, 0, 0); ro.connect(mg, 0, 1); mg.connect(P("coax").node); mg.connect(P("opt").node);
    const cv = document.createElement("canvas"); cv.width = 640; cv.height = 360; d.n.cv = cv;
  },
  apply(d, e, id) {
    if (!e.ctx) return;
    const n = d.n, run = e.pwr(d) && d.st.play === 1;
    if (n.stop && (!run || id === "src" || n.key !== d.st.src)) { n.stop(); n.stop = null; }
    if (run && !n.stop) {
      const c = e.ctx; n.key = d.st.src;
      if (d.st.src === 0) n.stop = tour(c, n.mix);
      else if (d.st.src === 1) n.stop = music(c, n.mix, { bpm: 104 });
      else if (d.st.src === 2) { n.pink ||= pinkBuf(c, 4); n.stop = noise8(c, n.mix, n.pink); }
      else if (n.el) { n.el.play().catch(() => 0); n.stop = () => n.el.pause(); }
    }
    if (n.el) n.el.loop = d.st.loop === 1;
  },
  action(d, e, id) {
    if (id !== "load" && id !== "loadAudio") return;
    const audioOnly = id === "loadAudio";
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = audioOnly ? "audio/*" : "audio/*,video/*";
    inp.onchange = () => {
      const f = inp.files?.[0]; if (!f) return;
      const n = d.n, c = e.ctx!;
      if (n.stop) { n.stop(); n.stop = null; }
      if (n.el) {
        n.el.pause();
        URL.revokeObjectURL(n.el.src);
        n.fileSource.disconnect();
      }
      n.isVideo = f.type.startsWith("video") || /\.(mp4|m4v|mov|webm|mkv)$/i.test(f.name);
      const el = n.el = document.createElement(n.isVideo ? "video" : "audio") as HTMLMediaElement;
      el.src = URL.createObjectURL(f); el.preload = "auto"; (el as HTMLVideoElement).playsInline = true;
      const source = n.fileSource = c.createMediaElementSource(el);
      source.connect(n.mix);
      n.fileName = f.name;
      if (audioOnly) {
        e.ensure();
        e.set(d, "pwr", 1);
        if (!e.dev("pow").st.main) e.set(e.dev("pow"), "main", 1);
      }
      e.set(d, "src", 3);
      if (audioOnly) e.set(d, "play", 1);
    };
    inp.click();
  },
  video: (d, e) => {
    if (d.n.nowPlaying) return d.n.nowPlaying;
    const movie = !d.st.play && d.n.movie?.();
    if (movie) return { el: movie, w: movie.videoWidth, h: movie.videoHeight, name: "Audi Screen 1", res: "movie", fit: 0, br: 1, ct: 1, sat: 1, osd: [] };
    if (d.st.src === 3 && d.n.isVideo && d.n.el) return { el: d.n.el, w: 1920, h: 1080, name: d.n.fileName, res: "file", fit: 0, br: 1, ct: 1, sat: 1, osd: [] };
    return { el: d.n.cv, w: 640, h: 360, render: () => msFrame(d, e), name: "MS-8000", res: "1080p60", fit: 0, br: 1, ct: 1, sat: 1, osd: [] };
  },
  info: (d, e) => [power(e, d), d.st.play ? "Playing: " + (d.st.src === 3 ? d.n.fileName || "no file loaded" : MS_SRC[d.st.src]) : "Stopped. Press PLAY.",
    "HDMI carries 7.1 audio + picture. COAX/OPTICAL carry a stereo downmix. Analog 7.1 RCA outputs are line level."],
  art: (d, e, c, w, h) => plain(d, e, c, w, h, () => {
    lcd(c, 270, 12, 250, h - 24, [d.st.play && e.pwr(d) ? "▶ PLAY" : "■ STOP", (d.st.src === 3 ? d.n.fileName || "no file" : MS_SRC[d.st.src]).slice(0, 24)]);
    led(c, 560, h * .35, 6, d.st.play === 1 && e.pwr(d), "#38e07b"); txt(c, "PLAY", 560, h * .68, 10, "#9aa0aa", "center");
  }),
};

// ---- Signal generator ----
const SG: DevDef = {
  id: "sg", model: "SG-4", name: "Audio Signal Generator", U: 1, stage: 1,
  ports: range(8, i => O("o" + (i + 1), "OUT " + (i + 1), "xlr", "line")),
  ctls: [sel("mode", "Signal", ["Pink noise", "White noise", "Sine", "Sweep 20-20k", "Channel ID 1→8"], 0), knob("f", "Freq", 20, 20000, 1000, "Hz", { log: true }),
    knob("lv", "Level", -60, 0, -20, "dBFS", { step: 1 }), sel("outs", "Outputs", ["1-2", "All 8"], 1)],
  init(d, e) {
    const c = e.ctx!, n = d.n; n.lvl = G(c, DB(-20)); n.gates = range(8, i => { const g = G(c, 0); n.lvl.connect(g); g.connect(e.port(d, "o" + (i + 1)).node); return g; });
    n.pink = pinkBuf(c, 4);
  },
  apply(d, e) {
    if (!e.ctx) return;
    const c = e.ctx, n = d.n, m = d.st.mode, key = m + ":" + e.pwr(d);
    S(e, n.lvl.gain, DB(d.st.lv));
    if (n.key !== key) {
      n.key = key; n.src?.forEach((s: AudioScheduledSourceNode) => { try { s.stop(); } catch { /* */ } s.disconnect(); }); clearInterval(n.t); n.src = [];
      if (e.pwr(d)) {
        const mk = (s: AudioNode) => { s.connect(n.lvl); n.src.push(s); };
        if (m === 0) mk(loopSrc(c, n.pink));
        else if (m === 1) { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), a = b.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1; const s = loopSrc(c, b); const g = G(c, .5); s.connect(g); n.src.push(s); g.connect(n.lvl); }
        else { const o = c.createOscillator(); n.osc = o; o.frequency.value = m === 4 ? 1000 : d.st.f; o.start(); mk(o);
          if (m === 3) { const sw = () => { const t = c.currentTime; o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(20, t); o.frequency.exponentialRampToValueAtTime(20000, t + 10); }; sw(); n.t = setInterval(sw, 10500); } }
        if (m === 4) { n.k = 0; n.t = setInterval(() => { n.k = (n.k + 1) % 8; d.def.apply!(d, e); }, 1000); }
      }
    }
    if (n.osc && m === 2) S(e, n.osc.frequency, d.st.f);
    n.gates.forEach((g: GainNode, i: number) => S(e, g.gain, m === 4 ? (i === n.k ? 1 : 0) : d.st.outs === 1 || i < 2 ? 1 : 0));
  },
  info: (d, e) => [power(e, d), `${cabled(d, range(8, i => "o" + (i + 1)))}/8 outputs patched`, d.st.mode === 4 ? "Channel ID: a 1 kHz tone steps through outputs 1 to 8 once a second - ideal for proving every cable is on the right channel." : "Use a test signal to check each link before playing programme."],
  art: (d, e, c, w, h) => plain(d, e, c, w, h),
};

// ---- Turntable + phono preamp + microphone ----
const PH: DevDef = {
  id: "ph", model: "PH-1", name: "Phono Preamplifier (RIAA)", U: 1, stage: 1,
  ports: [I("l", "PHONO IN L", "rca", "phono"), I("r", "PHONO IN R", "rca", "phono"), O("ol", "LINE OUT L", "rca", "line"), O("or", "LINE OUT R", "rca", "line")],
  ctls: [sel("cart", "Cartridge", ["MM", "MC"], 0), tog("sub", "Subsonic", 1), knob("tr", "Trim", -6, 6, 0, "dB", { step: .5 })],
  init(d, e) {
    const c = e.ctx!, n = d.n; n.ch = ["l", "r"].map((s, k) => {
      const hp = F(c, "highpass", 20, .707), lo = F(c, "lowshelf", 500, .7, 16), hi = F(c, "highshelf", 2122, .7, -16), g = G(c, 110), st = sat(c);
      e.port(d, s).node.connect(hp); hp.connect(lo); lo.connect(hi); hi.connect(g); g.connect(st.i); st.o.connect(e.port(d, k ? "or" : "ol").node);
      return { hp, g };
    });
  },
  apply(d, e) { if (e.ctx) d.n.ch.forEach((x: any) => { S(e, x.hp.frequency, d.st.sub ? 20 : 2); S(e, x.g.gain, (d.st.cart ? 1100 : 110) * DB(d.st.tr)); }); },
  info: (d, e) => [power(e, d), d.st.cart ? "MC gain (+61 dB): too hot for an MM cartridge - it will overload." : "MM gain (+41 dB).", cabled(d, ["l", "r"]) ? "Turntable patched." : "No turntable patched."],
  art: (d, e, c, w, h) => plain(d, e, c, w, h),
};
const DAC: DevDef = {
  id: "dac", model: "DAC-1", name: "Reference D/A Converter", U: 1, stage: 1,
  ports: [I("coax", "COAX IN", "rca", "digital", 2), I("opt", "OPTICAL IN", "toslink", "digital", 2), O("xl", "XLR OUT L", "xlr", "line"), O("xr", "XLR OUT R", "xlr", "line"), O("rl", "RCA OUT L", "rca", "line"), O("rr", "RCA OUT R", "rca", "line")],
  ctls: [sel("in", "Input", ["COAX", "OPTICAL"], 0), sel("filt", "Filter", ["Sharp", "Slow", "Minimum"], 0), tog("ph", "Invert phase", 0), knob("vol", "Volume", -60, 0, 0, "dB", { step: .5 }), tog("mu", "Mute", 0)],
  init(d, e) {
    const c = e.ctx!, n = d.n, sum = G(c, 1, 2); n.gi = ["coax", "opt"].map(p => { const g = G(c, 0); e.port(d, p).node.connect(g); g.connect(sum); return g; });
    const sp = c.createChannelSplitter(2); sum.connect(sp);
    n.ch = [0, 1].map(k => { const lp = F(c, "lowpass", 21000, .7), g = G(c, 1); sp.connect(lp, k); lp.connect(g); g.connect(e.port(d, k ? "xr" : "xl").node); g.connect(e.port(d, k ? "rr" : "rl").node); return { lp, g }; });
  },
  lock(d: Dev, e: Engine) { const p = e.port(d, d.st.in ? "opt" : "coax"), cb = p.cables[0]; return !!cb && cb.mode === "ok" && e.pwr(cb.a.dev); },
  apply(d, e) {
    if (!e.ctx) return; const lk = (d.def as any).lock(d, e);
    d.n.gi.forEach((g: GainNode, i: number) => S(e, g.gain, i === d.st.in ? 1 : 0));
    d.n.ch.forEach((x: any) => { S(e, x.lp.frequency, [21000, 17000, 19000][d.st.filt]); S(e, x.g.gain, lk && !d.st.mu ? DB(d.st.vol) * (d.st.ph ? -1 : 1) : 0); });
  },
  info(d, e) { const lk = (this as any).lock(d, e); return [power(e, d), lk ? `LOCK ${(e.ctx?.sampleRate ?? 48000) / 1000} kHz` : "NO LOCK: patch a digital cable from the media server into the selected input.", d.st.mu ? "Muted" : ""].filter(Boolean); },
  art(d, e, c, w, h) { const lk = (this as any).lock(d, e) && e.pwr(d); plain(d, e, c, w, h, () => { lcd(c, 270, 10, 200, h - 20, [["COAX", "OPT"][d.st.in] + (lk ? " LOCK" : " --"), lk ? "48.0 kHz" : "no signal"]); knobArt(c, 520, h / 2, 15, (d.st.vol + 60) / 60); txt(c, "VOL", 520, h - 8, 9, "#9aa0aa", "center"); }); },
} as DevDef;

// ---- Console ----
const strip = (i: number): Ctl[] => { const g = "CH " + i; return [
  sel("m" + i, "Input", ["LINE", "MIC"], 0, g), tog("p" + i, "PAD -20", 0, g), tog("ph" + i, "+48V", 0, g), knob("t" + i, "Trim", -10, 60, 0, "dB", { step: 1, grp: g }),
  tog("h" + i, "HPF 80", 0, g), knob("eh" + i, "Hi 8k", -15, 15, 0, "dB", { step: .5, grp: g }), knob("em" + i, "Mid 1k", -15, 15, 0, "dB", { step: .5, grp: g }), knob("el" + i, "Lo 100", -15, 15, 0, "dB", { step: .5, grp: g }),
  knob("pn" + i, "Pan", -1, 1, 0, "", { step: .05, grp: g }), tog("so" + i, "SOLO", 0, g), tog("mu" + i, "MUTE", 0, g), knob("f" + i, "Fader", -80, 10, -10, "dB", { step: .5, grp: g, v: true })]; };
const MX: DevDef = {
  id: "mx", model: "MX-8", name: "8-channel Analog Console", stage: 1, layout: "strips", anim: true,
  ports: [...range(8, i => I("c" + (i + 1), `CH ${i + 1} IN`, "combo", "line")), I("tl", "2TK RTN L", "rca", "line"), I("tr", "2TK RTN R", "rca", "line"),
    O("ml", "MAIN L", "xlr", "line"), O("mr", "MAIN R", "xlr", "line"), O("cl", "CTRL RM L", "xlr", "line"), O("cr", "CTRL RM R", "xlr", "line")],
  ctls: [...range(8, i => strip(i + 1)).flat(), knob("mf", "Main fader", -80, 10, -6, "dB", { step: .5, grp: "MASTER", v: true }), knob("crl", "Ctrl room", -60, 0, -20, "dB", { step: 1, grp: "MASTER" }), tog("dim", "DIM", 0, "MASTER"),
    knob("tk", "2TK level", -40, 10, 0, "dB", { step: .5, grp: "MASTER" }), tog("tkcr", "2TK→CR", 1, "MASTER"), tog("tkmn", "2TK→MAIN", 0, "MASTER")],
  init(d, e) {
    const c = e.ctx!, n = d.n, P = (i: string) => e.port(d, i), main = G(c, 1, 2), solo = G(c, 1, 1);
    n.ch = range(8, i => {
      const tr = G(c, 1), hp = F(c, "highpass", 10), lo = F(c, "lowshelf", 100, .7), mid = F(c, "peaking", 1000, .9), hi = F(c, "highshelf", 8000, .7), fd = G(c, .3), pan = c.createStereoPanner(), so = G(c, 0), an = c.createAnalyser();
      an.fftSize = 1024; P("c" + (i + 1)).node.connect(tr); tr.connect(hp); hp.connect(lo); lo.connect(mid); mid.connect(hi); hi.connect(fd);
      fd.connect(pan); pan.connect(main); fd.connect(so); so.connect(solo); fd.connect(an); an.connect(e.sink);
      return { tr, hp, lo, mid, hi, fd, pan, so, an };
    });
    const sp = c.createChannelSplitter(2); main.connect(sp);
    n.mfl = G(c, .5); n.mfr = G(c, .5); sp.connect(n.mfl, 0); sp.connect(n.mfr, 1); n.mfl.connect(P("ml").node); n.mfr.connect(P("mr").node);
    n.anL = c.createAnalyser(); n.anR = c.createAnalyser(); n.mfl.connect(n.anL); n.mfr.connect(n.anR); n.anL.connect(e.sink); n.anR.connect(e.sink);
    const mm = c.createChannelMerger(2); n.mfl.connect(mm, 0, 0); n.mfr.connect(mm, 0, 1);
    const tm = c.createChannelMerger(2); P("tl").node.connect(tm, 0, 0); P("tr").node.connect(tm, 0, 1);
    n.tk = G(c, 1, 2); tm.connect(n.tk); n.tkmn = G(c, 0); n.tk.connect(n.tkmn); n.tkmn.connect(main);
    n.crM = G(c, 1); n.crS = G(c, 0); n.tkcr = G(c, 1); const cs = G(c, 1, 2); mm.connect(n.crM); n.crM.connect(cs); solo.connect(n.crS); n.crS.connect(cs); n.tk.connect(n.tkcr); n.tkcr.connect(cs);
    n.crL = G(c, .1, 2); cs.connect(n.crL); const s2 = c.createChannelSplitter(2); n.crL.connect(s2); s2.connect(P("cl").node, 0); s2.connect(P("cr").node, 1);
  },
  apply(d, e) {
    if (!e.ctx) return; const n = d.n, s = d.st; let anySolo = false;
    n.ch.forEach((k: any, j: number) => {
      const i = j + 1; S(e, k.tr.gain, DB(s["t" + i] + (s["m" + i] ? 10 : 0) - (s["p" + i] ? 20 : 0)));
      S(e, k.hp.frequency, s["h" + i] ? 80 : 10); S(e, k.lo.gain, s["el" + i]); S(e, k.mid.gain, s["em" + i]); S(e, k.hi.gain, s["eh" + i]);
      S(e, k.fd.gain, s["mu" + i] || s["f" + i] <= -79 ? 0 : DB(s["f" + i])); S(e, k.pan.pan, s["pn" + i]); S(e, k.so.gain, s["so" + i] ? 1 : 0); if (s["so" + i]) anySolo = true;
    });
    const mf = s.mf <= -79 ? 0 : DB(s.mf); S(e, n.mfl.gain, mf); S(e, n.mfr.gain, mf);
    S(e, n.crM.gain, anySolo ? 0 : 1); S(e, n.crS.gain, anySolo ? 1 : 0); S(e, n.crL.gain, DB(s.crl) * (s.dim ? .1 : 1));
    S(e, n.tk.gain, DB(s.tk)); S(e, n.tkcr.gain, s.tkcr ? 1 : 0); S(e, n.tkmn.gain, s.tkmn ? 1 : 0);
  },
  meters: (d, e) => e.ctx && d.n.ch ? [...d.n.ch.map((k: any, i: number) => ({ n: "CH" + (i + 1), v: rmsPk(k.an)[0] })), { n: "MAIN L", v: rmsPk(d.n.anL)[0] }, { n: "MAIN R", v: rmsPk(d.n.anR)[0] }] : [],
  info: (d, e) => [power(e, d), `${cabled(d, range(8, i => "c" + (i + 1)))}/8 channel inputs patched`,
    "Mic channels need: input = MIC, +48V for condensers, trim up (+40 dB), fader up.", "Control room outputs feed the monitors; MAIN outputs feed the rest of the system.",
    d.st.tkcr ? "2TK return is routed to the control room monitors." : "2TK return is not monitored."],
  art(d, e, c, w, h) {
    c.fillStyle = "#23262c"; c.fillRect(0, 0, w, h); c.fillStyle = "#15171b"; c.fillRect(0, 0, w, 36);
    txt(c, "MX-8  8-channel analog console", 24, 18, 22, "#f2f4f8", "left", "800"); led(c, w - 40, 18, 8, e.pwr(d), "#38e07b");
    const m = d.n.ch ? (this as any).meters(d, e) : [], sw = (w - 330) / 8;
    for (let j = 0; j < 8; j++) {
      const i = j + 1, x = 20 + j * sw, cx = x + sw / 2, st = d.st; c.fillStyle = j & 1 ? "#272a31" : "#2b2e36"; c.fillRect(x, 44, sw - 6, h - 52);
      txt(c, "CH " + i, cx, 60, 15, "#cfd3da", "center", "700");
      knobArt(c, cx, 100, 17, (st["t" + i] + 10) / 70, "#eeaf31"); ([["eh", 150], ["em", 190], ["el", 230]] as [string, number][]).forEach(([k, y]) => knobArt(c, cx, y, 14, (st[k + i] + 15) / 30));
      knobArt(c, cx, 275, 13, (st["pn" + i] + 1) / 2, "#6ec1ff");
      led(c, cx - 22, 318, 6, st["mu" + i] === 1, "#ff4d4d"); led(c, cx + 22, 318, 6, st["so" + i] === 1, "#ffd23b"); led(c, cx, 346, 5, st["ph" + i] === 1, "#ff6b6b");
      const fy0 = 380, fy1 = h - 40, f = Math.max(0, Math.min(1, (st["f" + i] + 80) / 90)), fy = fy1 - f * (fy1 - fy0);
      c.fillStyle = "#0b0c0e"; c.fillRect(cx - 3, fy0, 6, fy1 - fy0); c.fillStyle = "#d9dde4"; rr(c, cx - 20, fy - 12, 40, 24, 3); c.fill(); c.fillStyle = "#111"; c.fillRect(cx - 18, fy - 1, 36, 2);
      ladder(c, cx + 28, fy0, 9, fy1 - fy0, m[j]?.v ?? -90, -90, 16);
    }
    const mx = 20 + 8 * sw + 10; c.fillStyle = "#2b2e36"; c.fillRect(mx, 44, w - mx - 20, h - 52); txt(c, "MASTER", mx + 150, 60, 15, "#cfd3da", "center", "700");
    knobArt(c, mx + 70, 120, 22, (d.st.crl + 60) / 60, "#eeaf31"); txt(c, "CTRL RM", mx + 70, 156, 12, "#9aa0aa", "center");
    knobArt(c, mx + 150, 120, 22, (d.st.tk + 40) / 50); txt(c, "2TK", mx + 150, 156, 12, "#9aa0aa", "center");
    led(c, mx + 230, 110, 7, d.st.dim === 1, "#eeaf31"); txt(c, "DIM", mx + 230, 136, 12, "#9aa0aa", "center");
    const fy0 = 380, fy1 = h - 40, f = Math.max(0, Math.min(1, (d.st.mf + 80) / 90)), fy = fy1 - f * (fy1 - fy0), fx = mx + 110;
    c.fillStyle = "#0b0c0e"; c.fillRect(fx - 3, fy0, 6, fy1 - fy0); c.fillStyle = "#e0b35a"; rr(c, fx - 24, fy - 13, 48, 26, 3); c.fill();
    ladder(c, fx + 40, fy0, 11, fy1 - fy0, m[8]?.v ?? -90, -90, 16); ladder(c, fx + 56, fy0, 11, fy1 - fy0, m[9]?.v ?? -90, -90, 16);
  },
} as DevDef;

// ---- Graphic EQ ----
const BANDS = [20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000];
const bn = (f: number) => (f >= 1000 ? f / 1000 + "k" : String(f));
const GEQ: DevDef = {
  id: "geq", model: "GEQ-231", name: "Dual 31-band Graphic EQ", U: 3, stage: 1, layout: "faders",
  ports: [I("il", "IN L", "xlr", "line"), I("ir", "IN R", "xlr", "line"), O("ol", "OUT L", "xlr", "line"), O("or", "OUT R", "xlr", "line")],
  ctls: [tog("bp", "Bypass", 0), tog("lk", "Link L=R", 0), knob("gi", "Input", -12, 12, 0, "dB", { step: .5 }), knob("go", "Output", -12, 12, 0, "dB", { step: .5 }),
    ...(["l", "r"] as const).flatMap(s => BANDS.map((f, i) => knob(s + i, bn(f), -12, 12, 0, "dB", { step: .5, v: true, grp: s === "l" ? "LEFT" : "RIGHT" })))],
  init(d, e) {
    const c = e.ctx!, n = d.n; n.ch = [["il", "ol"], ["ir", "or"]].map(([i, o]) => {
      const gi = G(c, 1), go = G(c, 1), dry = G(c, 0), wet = G(c, 1), fl = BANDS.map(f => F(c, "peaking", f, 4.3));
      e.port(d, i).node.connect(gi); gi.connect(dry); dry.connect(go); let prev: AudioNode = gi; fl.forEach(f => { prev.connect(f); prev = f; }); prev.connect(wet); wet.connect(go); go.connect(e.port(d, o).node);
      return { gi, go, dry, wet, fl };
    });
  },
  apply(d, e, id) {
    if (!e.ctx) return; const s = d.st;
    if (d.st.lk && id && /^[lr]\d+$/.test(id)) { const o = (id[0] === "l" ? "r" : "l") + id.slice(1); s[o] = s[id]; }
    d.n.ch.forEach((k: any, ci: number) => { S(e, k.gi.gain, DB(s.gi)); S(e, k.go.gain, DB(s.go)); S(e, k.dry.gain, s.bp ? 1 : 0); S(e, k.wet.gain, s.bp ? 0 : 1); k.fl.forEach((f: BiquadFilterNode, i: number) => S(e, f.gain, s[(ci ? "r" : "l") + i])); });
  },
  info: (d, e) => [power(e, d), d.st.bp ? "BYPASSED" : "Active", `${cabled(d, ["il", "ir"])}/2 inputs patched`],
  art(d, e, c, w, h) {
    face(c, w, h); txt(c, "GEQ-231", 38, 22, 20, "#f2f4f8", "left", "800"); led(c, 160, 22, 5, e.pwr(d)); txt(c, d.st.bp ? "BYPASS" : "EQ IN", 200, 22, 11, d.st.bp ? "#eeaf31" : "#38e07b");
    (["l", "r"] as const).forEach((s, r) => { const y0 = 36 + r * 70, x0 = 36, bw = (w - 72) / 31;
      BANDS.forEach((f, i) => { const x = x0 + i * bw + bw / 2, v = d.st[s + i]; c.fillStyle = "#07080a"; c.fillRect(x - 1.5, y0, 3, 56);
        c.fillStyle = "#d9dde4"; c.fillRect(x - 5, y0 + 28 - v * 2.2 - 3, 10, 6); if (i % 3 === 1) txt(c, bn(f), x, y0 + 64, 8, "#8b919b", "center"); }); });
  },
} as DevDef;

// ---- Limiter, VU, RTA ----
const LIM: DevDef = {
  id: "lim", model: "LIM-2", name: "Stereo Compressor / Limiter", U: 1, stage: 1, anim: true,
  ports: [I("il", "IN L", "xlr", "line"), I("ir", "IN R", "xlr", "line"), O("ol", "OUT L", "xlr", "line"), O("or", "OUT R", "xlr", "line")],
  ctls: [knob("th", "Thresh", -40, 0, -12, "dB", { step: 1 }), knob("ra", "Ratio", 1, 20, 4, ":1", { step: .5 }), knob("at", "Attack", 1, 100, 10, "ms", { step: 1 }), knob("rl", "Release", 20, 1000, 200, "ms", { step: 10 }), knob("mk", "Makeup", 0, 24, 0, "dB", { step: .5 }), tog("by", "Bypass", 0)],
  init(d, e) {
    const c = e.ctx!, n = d.n; n.ch = [["il", "ol"], ["ir", "or"]].map(([i, o]) => {
      const cp = c.createDynamicsCompressor(), mk = G(c, 1), dry = G(c, 0), wet = G(c, 1), out = G(c, 1); cp.knee.value = 6;
      e.port(d, i).node.connect(cp); cp.connect(mk); mk.connect(wet); wet.connect(out); e.port(d, i).node.connect(dry); dry.connect(out); out.connect(e.port(d, o).node); return { cp, mk, dry, wet };
    });
  },
  apply(d, e) { if (e.ctx) d.n.ch.forEach((k: any) => { const s = d.st; S(e, k.cp.threshold, s.th); S(e, k.cp.ratio, s.ra); S(e, k.cp.attack, s.at / 1000); S(e, k.cp.release, s.rl / 1000); S(e, k.mk.gain, DB(s.mk)); S(e, k.dry.gain, s.by ? 1 : 0); S(e, k.wet.gain, s.by ? 0 : 1); }); },
  meters: (d, e) => e.ctx && d.n.ch ? d.n.ch.map((k: any, i: number) => ({ n: "GR " + "LR"[i], v: k.cp.reduction, gr: true })) : [],
  info: (d, e) => [power(e, d), d.st.by ? "BYPASSED" : "Active", `${cabled(d, ["il", "ir"])}/2 inputs patched`],
  art: (d, e, c, w, h) => plain(d, e, c, w, h),
};
const thru = (): PortDef[] => [I("il", "IN L", "xlr", "line"), I("ir", "IN R", "xlr", "line"), O("tl", "THRU L", "xlr", "line"), O("tr", "THRU R", "xlr", "line")];
const VU: DevDef = {
  id: "vu", model: "VU-2", name: "Stereo Analog VU Meter", U: 3, stage: 1, anim: true, ports: thru(),
  ctls: [knob("cal", "0 VU =", -24, -6, -14, "dBFS", { step: 1 }), tog("lamp", "Lamp", 1)],
  init(d, e) { ["l", "r"].forEach(s => e.port(d, "i" + s).node.connect(e.port(d, "t" + s).node)); d.n.vu = [-20, -20]; d.n.t = performance.now(); },
  info: (d, e) => [power(e, d), "Insert in-line: patch a source into IN and take THRU onward. Reads average level (300 ms)."],
  art(d, e, c, w, h) {
    face(c, w, h); const now = performance.now(); d.n.vu ??= [-20, -20]; const dt = Math.min(.2, (now - (d.n.t ?? now)) / 1000); d.n.t = now;
    ["l", "r"].forEach((s, i) => { const v = e.pwr(d) ? e.lvl(e.port(d, (d.def.id === "fosi" ? "t" : "i") + s)) - d.st.cal : -30, k = 1 - Math.exp(-dt / .3); d.n.vu[i] += (Math.max(-21, v) - d.n.vu[i]) * k;
      vuMeter(c, 60 + i * 280, 16, 250, h - 32, d.n.vu[i], d.st.lamp === 1 && e.pwr(d), "CH " + "LR"[i]); });
    txt(c, d.def.model, 320, h - 9, 13, "#8b919b", "center", "700");
  },
};
const RTA: DevDef = {
  id: "rta", model: "RTA-1", name: "Real-time Spectrum Analyzer", U: 3, stage: 1, anim: true, ports: thru(),
  ctls: [sel("rng", "Range", ["90 dB", "60 dB"], 0), sel("avg", "Average", ["Fast", "Slow"], 0), tog("hold", "Peak hold", 1)],
  init(d, e) {
    const c = e.ctx!; ["l", "r"].forEach(s => e.port(d, "i" + s).node.connect(e.port(d, "t" + s).node));
    const m = G(c, 1, 1), a = c.createAnalyser(); a.fftSize = 4096; ["il", "ir"].forEach(p => e.port(d, p).node.connect(m)); m.connect(a); a.connect(e.sink); d.n.an = a; d.n.fb = new Float32Array(a.frequencyBinCount); d.n.pk = new Array(31).fill(-120);
  },
  info: (d, e) => [power(e, d), "Insert in-line like the VU meter. Shows 1/3-octave bands: use it with pink noise to flatten the room with the GEQ."],
  art(d, e, c, w, h) {
    face(c, w, h); txt(c, "RTA-1", 40, 18, 14, "#f2f4f8", "left", "800"); c.fillStyle = "#050a08"; c.fillRect(40, 30, w - 80, h - 44);
    const a: AnalyserNode | undefined = d.n.an; if (!a || !e.pwr(d)) return;
    a.smoothingTimeConstant = d.st.avg ? .92 : .6; a.getFloatFrequencyData(d.n.fb);
    const nyq = e.ctx!.sampleRate / 2, bins = d.n.fb.length, lo = d.st.rng ? -70 : -100, bw = (w - 80) / 31;
    BANDS.forEach((f, i) => { const a0 = Math.floor((f / Math.SQRT2 / (nyq)) * bins), a1 = Math.max(a0 + 1, Math.floor((f * Math.SQRT2 / nyq) * bins)); let m = -140;
      for (let k = a0; k < Math.min(a1, bins); k++) m = Math.max(m, d.n.fb[k]); const f01 = Math.max(0, Math.min(1, (m - lo) / (-10 - lo)));
      d.n.pk[i] = Math.max(m, d.n.pk[i] - .4); const pk = Math.max(0, Math.min(1, (d.n.pk[i] - lo) / (-10 - lo)));
      c.fillStyle = f01 > .85 ? "#ff4d4d" : f01 > .6 ? "#ffc13b" : "#3be07a"; c.fillRect(40 + i * bw + 1, h - 14 - f01 * (h - 44), bw - 2, f01 * (h - 44));
      if (d.st.hold) { c.fillStyle = "#fff"; c.fillRect(40 + i * bw + 1, h - 14 - pk * (h - 44), bw - 2, 2); } if (i % 3 === 1) txt(c, bn(f), 40 + i * bw + bw / 2, h - 8, 8, "#8b919b", "center"); });
  },
};

// ---- AV processor ----
const AVIN = ["HDMI 1", "HDMI 2", "HDMI 3", "HDMI 4", "COAX", "OPTICAL", "7.1 ANALOG", "STEREO"];
const AVPORT = ["h1", "h2", "h3", "h4", "coax", "opt", "a1", "sl"];
const AVMODE = ["Direct", "Stereo", "Upmix", "All-ch stereo"];
const AVP: DevDef = {
  id: "avp", model: "AVP-71", name: "7.1 AV Processor", U: 3, stage: 2, anim: true,
  ports: [...range(4, k => I("h" + (k + 1), "HDMI IN " + (k + 1), "hdmi", "hdmi", 8)), I("coax", "COAX IN", "rca", "digital", 2), I("opt", "OPTICAL IN", "toslink", "digital", 2),
    ...range(8, i => I("a" + (i + 1), "7.1 IN " + CH8[i], "rca", "line")), I("sl", "STEREO IN L", "rca", "line"), I("sr", "STEREO IN R", "rca", "line"),
    O("ho", "HDMI OUT", "hdmi", "hdmi", 8), ...range(8, i => O("p" + (i + 1), "PRE OUT " + PRE[i], "xlr", "line"))],
  ctls: [sel("in", "Input", AVIN, 0), knob("vol", "Volume", -80, 10, -30, "dB", { step: .5 }), tog("mu", "Mute", 0), sel("mode", "Mode", AVMODE, 0), sel("sp", "Speakers", ["Small", "Large"], 0),
    knob("xo", "Crossover", 40, 150, 80, "Hz", { step: 5 }), knob("sub", "Sub trim", -12, 12, 0, "dB", { step: .5 }), sel("tt", "Test tone", ["Off", ...PRE, "Cycle"], 0),
    ...range(8, i => knob("tr" + i, "Trim " + PRE[i], -12, 12, 0, "dB", { step: .5, grp: "Channel trims" })), ...range(8, i => knob("ds" + i, "Dist " + PRE[i], 0, 12, 3, "m", { step: .1, grp: "Speaker distances" }))],
  init(d, e) {
    const c = e.ctx!, n = d.n, P = (i: string) => e.port(d, i), bus = G(c, 1, 8); n.sel = [];
    const add = (src: AudioNode) => { const g = G(c, 0); src.connect(g); g.connect(bus); n.sel.push(g); };
    range(4, k => add(P("h" + (k + 1)).node)); add(P("coax").node); add(P("opt").node);
    { const m = c.createChannelMerger(8); range(8, i => P("a" + (i + 1)).node.connect(m, 0, i)); add(m); }
    { const m = c.createChannelMerger(2); P("sl").node.connect(m, 0, 0); P("sr").node.connect(m, 0, 1); add(m); }
    n.prog = G(c, 1, 8); bus.connect(n.prog); bus.connect(P("ho").node); const sp = c.createChannelSplitter(8); n.prog.connect(sp);
    const sub = G(c, 1, 1), ns = c.createBufferSource(), ng = G(c, .6); ns.buffer = pinkBuf(c, 4); ns.loop = true; ns.start(); ns.connect(ng);
    n.gI = []; n.gL = []; n.gR = []; n.dir = []; n.hpG = []; n.lpG = []; n.hp = []; n.lp = []; n.tr = []; n.dl = []; n.vg = []; n.tg = []; n.an = [];
    for (let i = 0; i < 8; i++) {
      const mi = G(c, 1, 1), gI = G(c, 0), gL = G(c, 0), gR = G(c, 0), pre = G(c, 1, 1);
      sp.connect(gI, i); gI.connect(mi); sp.connect(gL, 0); gL.connect(mi); sp.connect(gR, 1); gR.connect(mi);
      n.gI.push(gI); n.gL.push(gL); n.gR.push(gR);
      if (i === 3) { mi.connect(pre); sub.connect(pre); }
      else {
        const dir = G(c, 0), hp1 = F(c, "highpass", 80), hp2 = F(c, "highpass", 80), hpG = G(c, 1), lp1 = F(c, "lowpass", 80), lp2 = F(c, "lowpass", 80), lpG = G(c, 1);
        mi.connect(dir); dir.connect(pre); mi.connect(hp1); hp1.connect(hp2); hp2.connect(hpG); hpG.connect(pre); mi.connect(lp1); lp1.connect(lp2); lp2.connect(lpG); lpG.connect(sub);
        n.dir[i] = dir; n.hpG[i] = hpG; n.lpG[i] = lpG; n.hp.push(hp1, hp2); n.lp.push(lp1, lp2);
      }
      const tg = G(c, 0), tr = G(c, 1), dl = c.createDelay(.06), vg = G(c, 0.03); ng.connect(tg); tg.connect(pre); pre.connect(tr); tr.connect(dl); dl.connect(vg); vg.connect(P("p" + (i + 1)).node);
      n.tg.push(tg); n.tr.push(tr); n.dl.push(dl); n.vg.push(vg);
    }
  },
  apply(d, e, id) {
    if (!e.ctx) return; const n = d.n, s = d.st;
    n.sel.forEach((g: GainNode, k: number) => S(e, g.gain, k === s.in ? 1 : 0));
    const tt = s.tt; S(e, n.prog.gain, tt === 0 ? 1 : 0);
    if (tt === 9 && !n.cyc) n.cyc = setInterval(() => { n.cs = ((n.cs ?? 0) + 1) % 8; AVP.apply!(d, e); }, 1100);
    if (tt !== 9 && n.cyc) { clearInterval(n.cyc); n.cyc = 0; }
    const act = tt === 9 ? (n.cs ?? 0) : tt - 1, I8 = new Array(8).fill(0), L8 = new Array(8).fill(0), R8 = new Array(8).fill(0), mode = s.mode;
    if (mode === 0) I8.fill(1); else { I8[0] = 1; I8[1] = 1; }
    if (mode === 2) { L8[2] = R8[2] = .707; L8[4] = .5; R8[4] = -.5; L8[5] = -.5; R8[5] = .5; L8[6] = .35; R8[6] = -.35; L8[7] = -.35; R8[7] = .35; }
    if (mode === 3) { L8[2] = R8[2] = .707; L8[4] = 1; L8[6] = 1; R8[5] = 1; R8[7] = 1; }
    const maxD = Math.max(...range(8, i => s["ds" + i])), large = s.sp === 1, v = s.mu ? 0 : DB(s.vol) * .03 / .03;
    for (let i = 0; i < 8; i++) {
      S(e, n.gI[i].gain, I8[i]); S(e, n.gL[i].gain, i > 1 ? L8[i] : 0); S(e, n.gR[i].gain, i > 1 ? R8[i] : 0);
      if (i !== 3) { S(e, n.dir[i].gain, large ? 1 : 0); S(e, n.hpG[i].gain, large ? 0 : 1); S(e, n.lpG[i].gain, large ? 0 : 1); }
      S(e, n.tr[i].gain, DB(s["tr" + i] + (i === 3 ? s.sub : 0))); S(e, n.dl[i].delayTime, (maxD - s["ds" + i]) / 343);
      S(e, n.vg[i].gain, v); S(e, n.tg[i].gain, tt > 0 && i === act ? 1 : 0);
    }
    n.hp.concat(n.lp).forEach((f: BiquadFilterNode) => S(e, f.frequency, s.xo));
    if (id === "in" || id === "vol" || id === "mu" || id === "mode") n.osdT = performance.now();
  },
  video(d, e) {
    const k = d.st.in; const v = k < 4 ? e.video(e.port(d, "h" + (k + 1))) : null; if (!v) return null;
    return performance.now() - (d.n.osdT ?? -1e9) < 3500 ? { ...v, osd: [...v.osd, AVIN[k], d.st.mu ? "MUTE" : `VOL ${d.st.vol.toFixed(1)} dB`, AVMODE[d.st.mode]] } : v;
  },
  meters: (d, e) => range(8, i => ({ n: PRE[i], v: e.lvl(e.port(d, "p" + (i + 1))) })),
  info: (d, e) => { const k = d.st.in, p = e.port(d, AVPORT[k]); return [power(e, d), `Input ${AVIN[k]}: ` + (p.cables.length ? "source patched" : "NOTHING PATCHED"), d.st.mu ? "MUTED" : `Volume ${d.st.vol} dB`,
    `${cabled(d, range(8, i => "p" + (i + 1)))}/8 pre-outs patched to amplifier`, d.st.tt ? "Test tone active: programme is muted." : ""].filter(Boolean); },
  art(d, e, c, w, h) {
    face(c, w, h); txt(c, "AVP-71", 38, 30, 26, "#f2f4f8", "left", "800"); txt(c, "7.1 AV PROCESSOR", 38, 58, 11, "#8b919b", "left", "500"); led(c, 232, 30, 5, e.pwr(d));
    const o = e.pwr(d); lcd(c, 270, 14, 200, h - 28, o ? [AVIN[d.st.in], d.st.mu ? "MUTE" : `${d.st.vol.toFixed(1)} dB`, AVMODE[d.st.mode]] : ["", "", ""]);
    const m = o && d.n.vg ? (d.def.meters!(d, e) as { v: number }[]) : [];
    PRE.forEach((s, i) => { const x = 500 + i * 13; ladder(c, x, 18, 9, h - 56, m[i]?.v ?? -90, -90, 12); txt(c, s, x + 5, h - 18, 7, "#8b919b", "center"); });
    knobArt(c, 140, h - 36, 14, (d.st.vol + 80) / 90); txt(c, "VOLUME", 140, h - 12, 9, "#9aa0aa", "center");
  },
};

// ---- Power amplifier ----
const PA: DevDef = {
  id: "pa", model: "PA-8", name: "8-channel Power Amplifier", U: 4, stage: 3, anim: true,
  ports: [...range(8, i => I("i" + (i + 1), "INPUT " + (i + 1), "xlr", "line")), ...range(8, i => O("o" + (i + 1), "SPEAKER " + (i + 1), "spk", "speaker"))],
  ctls: [...range(8, i => knob("g" + (i + 1), "Gain " + (i + 1), -40, 0, 0, "dB", { step: .5, grp: "Input attenuators" })), ...range(8, i => tog("m" + (i + 1), "Mute " + (i + 1), 0, "Channel mutes"))],
  init(d, e) {
    const c = e.ctx!; d.n.g = range(8, i => { const g = G(c, 1.6), s = sat(c); e.port(d, "i" + (i + 1)).node.connect(g); g.connect(s.i); s.o.connect(e.port(d, "o" + (i + 1)).node); return g; });
  },
  apply(d, e) {
    if (!e.ctx) return; const n = d.n, p = e.pwr(d);
    if (p && !n.ready && !n.tm) n.tm = window.setTimeout(() => { n.ready = true; n.tm = 0; e.refresh(); }, 2500);
    if (!p) { n.ready = false; clearTimeout(n.tm); n.tm = 0; }
    n.g.forEach((g: GainNode, i: number) => S(e, g.gain, d.st["m" + (i + 1)] ? 0 : 1.6 * DB(d.st["g" + (i + 1)])));
  },
  ready: d => !!d.n.ready,
  meters: (d, e) => range(8, i => ({ n: "CH" + (i + 1), v: e.lvl(e.port(d, "o" + (i + 1))) })),
  info: (d, e) => [power(e, d), e.pwr(d) && !d.n.ready ? "PROTECT relay: outputs live in a few seconds" : e.pwr(d) ? "Outputs live" : "", `${cabled(d, range(8, i => "i" + (i + 1)))}/8 inputs and ${cabled(d, range(8, i => "o" + (i + 1)))}/8 speaker outputs patched`,
    "Wire amplifier channel n to the speaker panel terminal of the speaker you want it to drive."].filter(Boolean),
  art(d, e, c, w, h) {
    face(c, w, h); txt(c, "PA-8", 38, 36, 30, "#f2f4f8", "left", "800"); txt(c, "8-CHANNEL POWER AMPLIFIER", 38, 66, 11, "#8b919b", "left", "500"); led(c, 200, 36, 5, e.pwr(d));
    led(c, 40, 100, 6, e.pwr(d) && !d.n.ready, "#eeaf31"); txt(c, "PROTECT", 56, 100, 10, "#9aa0aa"); led(c, 40, 124, 6, e.pwr(d) && !!d.n.ready, "#38e07b"); txt(c, "READY", 56, 124, 10, "#9aa0aa");
    const m = e.pwr(d) && d.n.g ? (d.def.meters!(d, e) as { v: number }[]) : [];
    range(8, i => { const x = 190 + i * 53, v = m[i]?.v ?? -90; ladder(c, x, 20, 18, h - 64, v, e.ctx ? e.pk(e.port(d, "o" + (i + 1))) : -90, 18); led(c, x + 9, h - 32, 6, v > -3, "#ff4d4d"); txt(c, String(i + 1), x + 9, h - 12, 11, "#9aa0aa", "center"); });
  },
};
const SPK: DevDef = {
  id: "spk", model: "SP-8", name: "Speaker Distribution Panel", U: 2, stage: 0, anim: true,
  ports: range(8, i => I("s" + (i + 1), "→ " + PRE[i] + " SPEAKER", "spk", "speaker")), ctls: [],
  init(d, e) { range(8, i => e.port(d, "s" + (i + 1)).node.connect(e.sp.hall[i])); },
  meters: (d, e) => range(8, i => ({ n: PRE[i], v: e.lvl(e.port(d, "s" + (i + 1))) })),
  info: (d) => [`${cabled(d, range(8, i => "s" + (i + 1)))}/8 speaker lines connected`, "Each terminal is wired to the speaker named on it. Cross two cables and the sound comes from the wrong place."],
  art(d, e, c, w, h) {
    face(c, w, h); txt(c, "SP-8", 38, 26, 22, "#f2f4f8", "left", "800"); txt(c, "SPEAKER LINE PANEL", 38, 52, 10, "#8b919b", "left", "500");
    const m = d.n.tm !== undefined || e.ctx ? (d.def.meters!(d, e) as { v: number }[]) : [];
    PRE.forEach((s, i) => { const x = 200 + i * 52; txt(c, s, x + 18, 26, 13, "#cfd3da", "center", "700"); hbar(c, x, 46, 36, 8, m[i]?.v ?? -90, -50); led(c, x + 18, 80, 5, (m[i]?.v ?? -90) > -50, "#38e07b"); });
  },
};
// near-field monitors
const NF = (id: string, lr: number): DevDef => ({
  id, model: "NF-" + "LR"[lr], name: "Active near-field monitor " + "LR"[lr], stage: 2, anim: true, ports: [I("in", "XLR IN", "xlr", "line")], ctls: [knob("lv", "Level", -40, 6, 0, "dB", { step: .5 })],
  init(d, e) { const c = e.ctx!, g = G(c, 1); d.n.g = g; e.port(d, "in").node.connect(g); g.connect(e.sp.near[lr]); d.n.an = c.createAnalyser(); d.n.an.fftSize = 1024; g.connect(d.n.an); d.n.an.connect(e.sink); },
  apply(d, e) { if (e.ctx) S(e, d.n.g.gain, e.pwr(d) ? 1.6 * DB(d.st.lv) : 0); },
  info: (d, e) => [power(e, d), d.by.get("in")!.cables.length ? "Fed from the console" : "No signal cable: patch console CTRL RM output here."],
  art(d, e, c, w, h) {
    c.fillStyle = "#101114"; rr(c, 0, 0, w, h, 14); c.fill(); const lv = d.n.an && e.pwr(d) ? rmsPk(d.n.an)[0] : -90, k = Math.max(0, (lv + 60) / 60);
    for (const [y, r] of [[h * .3, 38], [h * .68, 70]] as const) { c.beginPath(); c.arc(w / 2, y, r + 6, 0, 7); c.fillStyle = "#050506"; c.fill(); c.beginPath(); c.arc(w / 2, y, r - 4 + k * 5, 0, 7); c.fillStyle = "#23262c"; c.fill(); c.beginPath(); c.arc(w / 2, y, r * .35, 0, 7); c.fillStyle = "#0c0d10"; c.fill(); }
    led(c, w - 22, h - 20, 6, e.pwr(d), "#38e07b"); txt(c, "NF-" + "LR"[lr], 12, h - 20, 12, "#8b919b");
  },
});

// ---- Video ----
const PAT = ["Colour bars", "Grid", "Grey ramp", "White", "Focus", "Moving ball"];
const vdesc = (el: CanvasImageSource, name: string, res: string, render?: () => void): VDesc => ({ el, w: 1920, h: 1080, render, name, res, fit: 0, br: 1, ct: 1, sat: 1, osd: [] });
const TPG: DevDef = {
  id: "tpg", model: "TPG-1", name: "Video Pattern Generator", U: 1, stage: 1, ports: [O("o", "HDMI OUT", "hdmi", "hdmi", 8)], ctls: [sel("pat", "Pattern", PAT, 0), sel("res", "Format", ["1080p60", "2160p30"], 0)],
  init(d) { const cv = document.createElement("canvas"); cv.width = 960; cv.height = 540; d.n.cv = cv; },
  video: d => vdesc(d.n.cv, "TPG-1 " + PAT[d.st.pat], ["1080p60", "2160p30"][d.st.res], () => drawPattern(d.n.cv.getContext("2d"), 960, 540, d.st.pat, performance.now() / 1000)),
  info: (d, e) => [power(e, d), "Pattern: " + PAT[d.st.pat], d.by.get("o")!.cables.length ? "HDMI patched" : "HDMI not patched"],
  art: (d, e, c, w, h) => plain(d, e, c, w, h),
};
const VMX: DevDef = {
  id: "vmx", model: "VMX-42", name: "HDMI Matrix 4×2", U: 1, stage: 1,
  ports: [...range(4, i => I("i" + (i + 1), "HDMI IN " + (i + 1), "hdmi", "hdmi", 8)), O("oa", "HDMI OUT A", "hdmi", "hdmi", 8), O("ob", "HDMI OUT B", "hdmi", "hdmi", 8)],
  ctls: [sel("a", "Output A", ["IN 1", "IN 2", "IN 3", "IN 4"], 0), sel("b", "Output B", ["IN 1", "IN 2", "IN 3", "IN 4"], 0)],
  init(d, e) { const c = e.ctx!; d.n.g = ["oa", "ob"].map(o => range(4, i => { const g = G(c, 0); e.port(d, "i" + (i + 1)).node.connect(g); g.connect(e.port(d, o).node); return g; })); },
  apply(d, e) { if (e.ctx) d.n.g.forEach((row: GainNode[], o: number) => row.forEach((g, i) => S(e, g.gain, i === d.st[o ? "b" : "a"] ? 1 : 0))); },
  video: (d, e, p) => e.video(e.port(d, "i" + (d.st[p === "oa" ? "a" : "b"] + 1))),
  info: (d, e) => [power(e, d), `A ← IN ${d.st.a + 1}, B ← IN ${d.st.b + 1}`],
  art: (d, e, c, w, h) => plain(d, e, c, w, h),
};
const VSC: DevDef = {
  id: "vsc", model: "VSC-1", name: "Video Scaler / Processor", U: 1, stage: 1, ports: [I("i", "HDMI IN", "hdmi", "hdmi", 8), O("o", "HDMI OUT", "hdmi", "hdmi", 8)],
  ctls: [sel("fit", "Aspect", ["Fit", "Fill", "Stretch", "Native"], 0), sel("rs", "Output", ["1080p", "1440p", "2160p"], 2), knob("br", "Bright", .5, 1.5, 1, "", { step: .05 }), knob("ct", "Contrast", .5, 1.5, 1, "", { step: .05 }), knob("sat", "Colour", 0, 2, 1, "", { step: .05 })],
  init(d, e) { e.port(d, "i").node.connect(e.port(d, "o").node); },
  video: (d, e) => { const v = e.video(e.port(d, "i")); return v && { ...v, fit: d.st.fit, br: v.br * d.st.br, ct: v.ct * d.st.ct, sat: v.sat * d.st.sat, res: ["1080p", "1440p", "2160p"][d.st.rs] }; },
  info: (d, e) => [power(e, d), "Aspect " + ["Fit", "Fill", "Stretch", "Native"][d.st.fit] + ": Fill crops, Stretch distorts, Fit letterboxes."],
  art: (d, e, c, w, h) => plain(d, e, c, w, h),
};
const DPX: DevDef = {
  id: "dpx", model: "DPX-1", name: "Cinema Display Processor", U: 1, stage: 1,
  ports: [I("in", "HDMI IN", "hdmi", "hdmi", 8), O("out", "PROGRAM", "hdmi", "hdmi", 8)],
  init(d, e) { e.port(d, "in").node.connect(e.port(d, "out").node); },
  video: (_, e) => e.screen(),
  ctls: [knob("br", "Panel", .5, 1.5, 1, "", { step: .05 }), sel("lamp", "Light output", ["Eco", "Normal", "Boost"], 1)],
  info: (d, e) => [power(e, d), e.screen() ? "Picture is on the cinema screen." : "No picture: patch the video chain into HDMI IN (the screen shows its normal home UI until then)."],
  art: (d, e, c, w, h) => plain(d, e, c, w, h, () => { lcd(c, 270, 10, 230, h - 20, [e.screen() ? "SIGNAL " + e.screen()!.res : "NO SIGNAL", "→ CINEMA SCREEN"]); }),
};
const MON: DevDef = {
  id: "mon", model: "MON-1", name: "Preview Monitor 24″", stage: 2, ports: [I("in", "HDMI IN", "hdmi", "hdmi", 8)], ctls: [knob("br", "Brightness", .5, 1.5, 1, "", { step: .05 })], anim: true,
  info: (d, e) => [power(e, d), e.video(e.port(d, "in")) ? "Showing the video patched into HDMI IN." : "No signal."],
  art(d, e, c, w, h) {
    c.fillStyle = "#050506"; c.fillRect(0, 0, w, h); const v = e.pwr(d) ? e.video(e.port(d, "in")) : null;
    if (v) { v.br *= d.st.br; paintVideo(c, w, h, v); } else { txt(c, e.pwr(d) ? "NO SIGNAL" : "", w / 2, h / 2, 30, "#46505c", "center", "700"); }
    led(c, w - 14, h - 8, 4, e.pwr(d), "#38e07b");
  },
};

// ---- Dolby Atmos cinema processor ----
const DCP_IN = ["HDMI 1", "HDMI 2", "COAX"], DCP_PORT = ["h1", "h2", "coax"], DCP_CH = ["L", "R", "C", "LFE", "LSS", "RSS", "LRS", "RRS", "LTS", "RTS"];
const DCP_IP = "192.168.1.151";
const DCP: DevDef = {
  id: "dcp", model: "CP-Atmos", name: "Dolby Atmos Cinema Processor", U: 2.25, stage: 2, anim: true,
  ports: [I("h1", "HDMI IN 1", "hdmi", "hdmi", 8), I("h2", "HDMI IN 2", "hdmi", "hdmi", 8), I("coax", "COAX IN", "rca", "digital", 2), O("ho", "HDMI OUT", "hdmi", "hdmi", 8),
    ...range(10, i => O("o" + (i + 1), "OUT " + DCP_CH[i], "xlr", "line"))],
  ctls: [sel("in", "Input", DCP_IN, 0), knob("fader", "Fader", 0, 10, 7, "", { step: .1 }), tog("mu", "Mute", 0), sel("page", "Page", ["Home", "Inputs", "Meters", "Settings"], 0),
    btn("pg0", "Home"), btn("pg1", "Inputs"), btn("pg2", "Meters"), btn("pg3", "Settings")],
  init(d, e) {
    const c = e.ctx!, n = d.n, P = (i: string) => e.port(d, i), bus = G(c, 1, 8); n.sel = [];
    const add = (src: AudioNode) => { const g = G(c, 0); src.connect(g); g.connect(bus); n.sel.push(g); };
    add(P("h1").node); add(P("h2").node);
    { const m = c.createChannelMerger(8), s2 = c.createChannelSplitter(2); P("coax").node.connect(s2); s2.connect(m, 0, 0); s2.connect(m, 1, 1); add(m); }
    n.mg = G(c, 1, 8); bus.connect(n.mg); n.mg.connect(P("ho").node); const sp = c.createChannelSplitter(8); n.mg.connect(sp);
    for (let i = 0; i < 8; i++) { const g = G(c, 1, 1); sp.connect(g, i); g.connect(P("o" + (i + 1)).node); }
    // Atmos heights are folded down from the surrounds in this simple renderer.
    [[4, 6], [5, 7]].forEach((src, j) => { const g = G(c, 1, 1); src.forEach(k => { const t = G(c, .5, 1); sp.connect(t, k); t.connect(g); }); g.connect(P("o" + (9 + j)).node); });
  },
  apply(d, e) {
    if (!e.ctx || !d.n.mg) return; const s = d.st;
    d.n.sel.forEach((g: GainNode, k: number) => S(e, g.gain, k === s.in ? 1 : 0));
    S(e, d.n.mg.gain, s.mu || s.fader < .05 ? 0 : DB((s.fader - 7) * 5)); // 7.0 is reference, 0.1 = 0.5 dB
  },
  action(d, e, id) { if (id.startsWith("pg")) e.set(d, "page", +id.slice(2)); },
  video(d, e) { return d.st.in < 2 ? e.video(e.port(d, DCP_PORT[d.st.in])) : null; },
  meters: (d, e) => range(10, i => ({ n: DCP_CH[i], v: e.lvl(e.port(d, "o" + (i + 1))) })),
  info: (d, e) => { const p = e.port(d, DCP_PORT[d.st.in]); return [power(e, d), `Input ${DCP_IN[d.st.in]}: ` + (p.cables.length ? "source patched" : "NOTHING PATCHED"), d.st.mu ? "MUTED" : `Fader ${d.st.fader.toFixed(1)} (7.0 = reference)`, `${cabled(d, range(10, i => "o" + (i + 1)))}/10 outputs patched`]; },
  art(d, e, c, w, h) {
    const on = e.pwr(d), s = d.st, m = on && d.n.mg ? (d.def.meters!(d, e) as { v: number }[]) : [], conn = d.by.get(DCP_PORT[s.in])!.cables.length > 0;
    const live = m.some(x => x.v > -75), atmos = s.in < 2 && conn && live;
    c.save(); c.scale(w / 1280, h / 265);
    const R = (x: number, y: number, ww: number, hh: number, r: number, f: string | CanvasGradient) => { rr(c, x, y, ww, hh, r); c.fillStyle = f; c.fill(); };
    R(0, 0, 1280, 265, 10, "#0a0a0c"); c.strokeStyle = "#24242a"; c.lineWidth = 3; c.stroke();
    const g = c.createLinearGradient(0, 0, 640, 0); g.addColorStop(0, "#0c0c0e"); g.addColorStop(1, "#151519"); R(8, 8, 632, 249, 8, g);
    R(800, 8, 470, 249, 8, "#101012");
    if (!d.n.gp) { const t = document.createElement("canvas"); t.width = t.height = 4; const x = t.getContext("2d")!; x.fillStyle = "#16161a"; x.fillRect(0, 0, 4, 4); x.fillStyle = "#2c2c32"; x.beginPath(); x.arc(2, 2, 1.1, 0, 7); x.fill(); d.n.gp = c.createPattern(t, "repeat"); }
    c.fillStyle = d.n.gp; c.fillRect(822, 30, 436, 202); c.strokeStyle = "#2a2a2f"; c.lineWidth = 2; c.strokeRect(822, 30, 436, 202);
    const knobAt = (x: number, y: number, r: number, a: number) => {
      const gr = c.createRadialGradient(x - r * .3, y - r * .35, r * .1, x, y, r); gr.addColorStop(0, "#2a2a2f"); gr.addColorStop(1, "#08080a");
      c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = gr; c.fill(); c.strokeStyle = "#2e2e34"; c.lineWidth = 1.5; c.stroke();
      c.strokeStyle = "#5d616b"; c.lineWidth = 3; c.beginPath(); c.moveTo(x + Math.cos(a) * r * .66, y + Math.sin(a) * r * .66); c.lineTo(x + Math.cos(a) * r * .86, y + Math.sin(a) * r * .86); c.stroke();
    };
    knobAt(190, 133, 48, (-225 + s.fader / 10 * 270) * Math.PI / 180); knobAt(703, 133, 22, (-90 + s.in * 120) * Math.PI / 180);
    const sg = c.createLinearGradient(0, 20, 0, 245); sg.addColorStop(0, "#1a2c58"); sg.addColorStop(.5, on ? "#3b78f0" : "#12151c"); sg.addColorStop(1, "#1a2c58");
    if (on) { c.shadowColor = "#3b78f0"; c.shadowBlur = 18; } R(643, 20, 14, 225, 5, on ? sg : "#12151c"); c.shadowBlur = 0;
    // Dolby mark
    c.fillStyle = "#f2f4f8"; c.beginPath(); c.arc(50, 224, 11, -Math.PI / 2, Math.PI / 2); c.fill(); c.beginPath(); c.arc(46, 224, 11, Math.PI / 2, Math.PI * 1.5); c.fill();
    c.fillStyle = "#0a0a0c"; c.fillRect(47.5, 211, 1, 26); txt(c, "Dolby", 68, 225, 25, "#f2f4f8", "left", "700");
    // LCD
    R(305, 55, 250, 150, 4, "#030405");
    const bars = (x0: number, pitch: number, y0: number, y1: number, bw: number, lab: boolean) => {
      const n = Math.round((y1 - y0) / 4);
      for (let i = 0; i < 10; i++) {
        const lit = Math.round(Math.max(0, Math.min(1, ((m[i]?.v ?? -90) + 60) / 60)) * n);
        for (let k = 0; k < n; k++) { c.fillStyle = k < lit ? "#4a86e8" : "#23262c"; c.fillRect(x0 + i * pitch, y1 - (k + 1) * 4, bw, 3); }
        if (lab) txt(c, DCP_CH[i], x0 + i * pitch + bw / 2, y1 + 13, 7, "#8b919b", "center", "600");
      }
    };
    if (on) {
      if (s.page === 0) {
        c.fillStyle = s.mu ? "#ff6a5a" : "#f2f4f8"; c.beginPath(); c.moveTo(314, 72); c.lineTo(320, 72); c.lineTo(327, 66); c.lineTo(327, 84); c.lineTo(320, 78); c.lineTo(314, 78); c.closePath(); c.fill();
        txt(c, "FADER", 348, 73, 9, "#c8ccd4", "left", "600"); txt(c, s.mu ? "MUTE" : s.fader.toFixed(1), 372, 73, 15, "#fff", "left", "800");
        txt(c, DCP_IP, 541, 73, 8, "#8b919b", "right", "500");
        txt(c, s.in < 2 ? "7.1 DOLBY SURROUND + DOLBY ATMOS" : "2.0 PCM STEREO", 310, 100, 12.5, "#f2f4f8", "left", "700");
        [["INPUT STATUS", 312, conn ? "CONNECTED" : "NO SIGNAL", conn], ["SAMPLE RATE", 392, "48 KHZ", true], ["DOLBY ATMOS", 471, atmos ? "ACTIVE" : "INACTIVE", atmos]].forEach(([t, x, v, ok]) => {
          txt(c, t as string, x as number, 126, 7.5, "#f2f4f8", "left", "700"); led(c, (x as number) + 4, 139, 2.6, !!ok, "#52d86b"); txt(c, v as string, (x as number) + 11, 139, 7, ok ? "#52d86b" : "#8b919b", "left", "600");
        });
        bars(312, 23.5, 152, 192, 16, true);
      } else if (s.page === 1) {
        txt(c, "INPUT SELECT", 312, 75, 13, "#f2f4f8", "left", "700");
        DCP_IN.forEach((n, i) => { const ok = d.by.get(DCP_PORT[i])!.cables.length > 0, y = 108 + i * 28; if (i === s.in) R(310, y - 12, 240, 24, 3, "#1e3a74");
          txt(c, n, 322, y, 11, "#f2f4f8", "left", "700"); led(c, 470, y, 3, ok, "#52d86b"); txt(c, ok ? "CONNECTED" : "NO SIGNAL", 478, y, 7, ok ? "#52d86b" : "#8b919b", "left", "600"); });
        txt(c, "Turn the input knob to change source", 312, 190, 8, "#8b919b", "left", "500");
      } else if (s.page === 2) {
        txt(c, "OUTPUT LEVELS", 312, 72, 11, "#f2f4f8", "left", "700"); bars(312, 23.5, 85, 185, 16, true);
      } else {
        txt(c, "SETTINGS", 312, 72, 13, "#f2f4f8", "left", "700");
        [["FORMAT", "7.1.2 ATMOS"], ["FADER REFERENCE", "7.0"], ["SAMPLE RATE", "48 KHZ"], ["IP ADDRESS", DCP_IP], ["FIRMWARE", "3.4.1"]].forEach(([a, b], i) => { txt(c, a, 312, 100 + i * 20, 8.5, "#8b919b", "left", "600"); txt(c, b, 545, 100 + i * 20, 9, "#f2f4f8", "right", "700"); });
      }
    }
    // navigation
    R(556, 55, 32, 150, 3, "#141417");
    for (let i = 0; i < 4; i++) {
      const y = 55 + i * 37.5, sel = i === s.page; if (sel) R(557, y + 1, 30, 35.5, 2, "#dcdde2");
      const col = sel ? "#101114" : "#aeb2ba", x = 572, yy = y + 19; c.strokeStyle = col; c.lineWidth = 1.6; c.lineJoin = "round";
      if (i === 0) { c.beginPath(); c.moveTo(x - 8, yy + 1); c.lineTo(x, yy - 7); c.lineTo(x + 8, yy + 1); c.moveTo(x - 5, yy); c.lineTo(x - 5, yy + 8); c.lineTo(x + 5, yy + 8); c.lineTo(x + 5, yy); c.stroke(); }
      else if (i === 1) { [-5, 0, 5].forEach((j, q) => { c.beginPath(); c.moveTo(x + j, yy - 8); c.lineTo(x + j, yy + 8); c.stroke(); c.fillStyle = col; c.fillRect(x + j - 2.5, yy - 3 + q * 3, 5, 3); }); }
      else if (i === 2) { c.beginPath(); [[-9, 0], [-5, 0], [-2, -7], [2, 7], [5, 0], [9, 0]].forEach(([a, b], q) => (q ? c.lineTo(x + a, yy + b) : c.moveTo(x + a, yy + b))); c.stroke(); }
      else { c.beginPath(); c.arc(x, yy, 5, 0, 7); c.stroke(); for (let q = 0; q < 8; q++) { const a = q * Math.PI / 4; c.beginPath(); c.moveTo(x + Math.cos(a) * 6.5, yy + Math.sin(a) * 6.5); c.lineTo(x + Math.cos(a) * 9, yy + Math.sin(a) * 9); c.stroke(); } }
    }
    c.restore();
  },
};

const FOSI: DevDef = {
  ...VU, id: "fosi", model: "Fosi Audio", name: "Stereo monitor amplifier", U: 3,
  ctls: [...VU.ctls, knob("vol", "Gain", -60, 12, -6, "dB", { step: 1 }), tog("mu", "Mute")],
  init(d, e) {
    d.n.amps = ["l", "r"].map(side => {
      const gain = G(e.ctx!, 0);
      e.port(d, "i" + side).node.connect(gain);
      gain.connect(e.port(d, "t" + side).node);
      return gain;
    });
  },
  apply(d, e) {
    for (const amp of d.n.amps) S(e, amp.gain, d.st.mu ? 0 : DB(d.st.vol));
  },
  info: (d, e) => [power(e, d), d.st.mu ? "Muted" : d.st.vol + " dB"],
};

export const DEFS: DevDef[] = [FOSI, { ...VU, id: "cue", model: "VU • CUE" }, { ...VU, id: "height", model: "VU • HEIGHT" }, POW, MS, SG, PH, DAC, MX, GEQ, LIM, VU, RTA, AVP, PA, SPK, DCP, NF("nfl", 0), NF("nfr", 1), TPG, VMX, VSC, DPX, MON];
