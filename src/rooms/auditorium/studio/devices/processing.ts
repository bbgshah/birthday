import workletUrl from "../upmix-worklet.ts?worker&url";
import { CENTRE, FOLD_L, FOLD_R, FRONT_SUB_L, FRONT_SUB_R, HDMI, LEFT, REAR_CENTRE, RIGHT, SPLIT, isSub } from "../channels";
import type { Ctl, DevDef } from "../types";
import { DB, F, G, rmsPk } from "../util";
import { face, knobArt, ladder, lcd, led, rr, txt } from "../gfx";
import { pinkBuf } from "../audio";
import { I, O, tog, sel, btn, knob, range, OUT, NOUT, S, power, cabled, plain, BANDS, bandLabel } from "./shared";

// ---- Console ----
const strip = (i: number): Ctl[] => { const g = "CH " + i; return [
  sel("m" + i, "Input", ["LINE", "MIC"], 0, g), tog("p" + i, "PAD -20", 0, g), tog("ph" + i, "+48V", 0, g), knob("t" + i, "Trim", -10, 60, 0, "dB", { step: 1, grp: g }),
  tog("h" + i, "HPF 80", 0, g), knob("eh" + i, "Hi 8k", -15, 15, 0, "dB", { step: .5, grp: g }), knob("em" + i, "Mid 1k", -15, 15, 0, "dB", { step: .5, grp: g }), knob("el" + i, "Lo 100", -15, 15, 0, "dB", { step: .5, grp: g }),
  knob("pn" + i, "Pan", -1, 1, 0, "", { step: .05, grp: g }), tog("so" + i, "SOLO", 0, g), tog("mu" + i, "MUTE", 0, g), knob("f" + i, "Fader", -80, 10, -10, "dB", { step: .5, grp: g, v: true })]; };
export const MX: DevDef = {
  id: "mx", model: "Yamaha DM3", name: "8-strip Mixing Console", stage: 1, layout: "strips", anim: true,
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
    txt(c, "Yamaha DM3  mixing console", 24, 18, 22, "#f2f4f8", "left", "800"); led(c, w - 40, 18, 8, e.pwr(d), "#38e07b");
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
export const GEQ: DevDef = {
  id: "geq", model: "dbx 231s", name: "Dual 31-band Graphic EQ", U: 3, stage: 1, layout: "faders",
  ports: [I("il", "IN L", "xlr", "line"), I("ir", "IN R", "xlr", "line"), O("ol", "OUT L", "xlr", "line"), O("or", "OUT R", "xlr", "line")],
  ctls: [tog("bp", "Bypass", 0), tog("lk", "Link L=R", 0), knob("gi", "Input", -12, 12, 0, "dB", { step: .5 }), knob("go", "Output", -12, 12, 0, "dB", { step: .5 }),
    ...(["l", "r"] as const).flatMap(s => BANDS.map((f, i) => knob(s + i, bandLabel(f), -12, 12, 0, "dB", { step: .5, v: true, grp: s === "l" ? "LEFT" : "RIGHT" })))],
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
    face(c, w, h); txt(c, "dbx 231s", 38, 22, 20, "#f2f4f8", "left", "800"); led(c, 160, 22, 5, e.pwr(d)); txt(c, d.st.bp ? "BYPASS" : "EQ IN", 200, 22, 11, d.st.bp ? "#eeaf31" : "#38e07b");
    (["l", "r"] as const).forEach((s, r) => { const y0 = 36 + r * 70, x0 = 36, bw = (w - 72) / 31;
      BANDS.forEach((f, i) => { const x = x0 + i * bw + bw / 2, v = d.st[s + i]; c.fillStyle = "#07080a"; c.fillRect(x - 1.5, y0, 3, 56);
        c.fillStyle = "#d9dde4"; c.fillRect(x - 5, y0 + 28 - v * 2.2 - 3, 10, 6); if (i % 3 === 1) txt(c, bandLabel(f), x, y0 + 64, 8, "#8b919b", "center"); }); });
  },
} as DevDef;

// ---- Limiter, VU, RTA ----
export const LIM: DevDef = {
  id: "lim", model: "dbx 166xs", name: "Stereo Compressor / Limiter", U: 1, stage: 1, anim: true,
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

// ---- AV processor ----
const AVIN = ["HDMI 1", "HDMI 2", "HDMI 3", "HDMI 4", "COAX", "OPTICAL", "20.4.12 ANALOG", "STEREO"];
const AVPORT = ["h1", "h2", "h3", "h4", "coax", "opt", "a1", "sl"];
const TT = ["Off", "Cycle", ...OUT];
const AVMODE = ["Direct", "Stereo", "Upmix", "All-ch stereo"];
export const AVP: DevDef = {
  id: "avp", model: "Maestro X7 + Spatial DSP", name: "20.4.12 AV Processor", U: 8, stage: 2, anim: true,
  ports: [...range(4, k => I("h" + (k + 1), "HDMI IN " + (k + 1), "hdmi", "hdmi", 8)), I("coax", "COAX IN", "rca", "digital", 2), I("opt", "OPTICAL IN", "toslink", "digital", 2),
    ...range(NOUT, i => I("a" + (i + 1), "IN " + OUT[i], "rca", "line")), I("sl", "STEREO IN L", "rca", "line"), I("sr", "STEREO IN R", "rca", "line"),
    O("ho", "HDMI OUT", "hdmi", "hdmi", 8), ...range(NOUT, i => O("p" + (i + 1), "OUT " + OUT[i], "xlr", "line"))],
  ctls: [sel("in", "Input", AVIN, 0), knob("vol", "Volume", -80, 10, -30, "dB", { step: .5 }), tog("mu", "Mute", 0), sel("mode", "Mode", AVMODE, 2), sel("sp", "Direct speakers", ["Small", "Large"], 0),
    knob("xo", "Crossover", 40, 150, 80, "Hz", { step: 5 }), knob("amb", "Ambient threshold", 0, 2, .45, "", { step: .05 }),
    knob("decor", "Decorrelation", 0, 1, .65, "", { step: .05 }), knob("sub", "Sub trim", -12, 12, 0, "dB", { step: .5 }), sel("tt", "Test tone", TT, 0),
    ...range(NOUT, i => knob("tr" + i, "Trim " + OUT[i], -12, 12, 0, "dB", { step: .5, grp: "Channel trims" })), ...range(NOUT, i => knob("ds" + i, "Dist " + OUT[i], 0, 12, 3, "m", { step: .1, grp: "Speaker distances" }))],
  init(d, e) {
    const c = e.ctx!, n = d.n, P = (i: string) => e.port(d, i).node, digital = G(c, 1, 8);
    n.sel = AVPORT.slice(0, 6).map(id => {
      const g = G(c, 0, 8);
      P(id).connect(g).connect(digital);
      return g;
    });
    digital.connect(P("ho"));
    const split = c.createChannelSplitter(8);
    digital.connect(split);
    const stereo = c.createChannelMerger(2);
    n.stereoRoutes = [LEFT, RIGHT].map((ch, i) => {
      const line = G(c, 0, 1), disc = G(c, 0, 1), analog = G(c, 0, 1);
      P(i ? "sr" : "sl").connect(line).connect(stereo, 0, i);
      split.connect(disc, i).connect(stereo, 0, i);
      P("a" + (ch + 1)).connect(analog).connect(stereo, 0, i);
      return { line, disc, analog };
    });
    n.workInput = G(c, 0, 2);
    stereo.connect(n.workInput);
    const stereoSplit = c.createChannelSplitter(2);
    stereo.connect(stereoSplit);
    const noise = c.createBufferSource();
    noise.buffer = pinkBuf(c, 4); noise.loop = true; noise.start();
    n.outputs = range(NOUT, i => {
      const pre = G(c, 1, 1), work = G(c, 0, 1), direct = G(c, 0, 1), plain = G(c, 0, 1);
      const fixed = G(c, 1, 1), delay = c.createDelay(.06), vol = G(c, 0, 1), test = G(c, 0, 1);
      const analog = G(c, 0, 1), disc = G(c, 1, 1);
      const source = HDMI.indexOf(OUT[i]);
      if (source >= 0) split.connect(disc, source);
      P("a" + (i + 1)).connect(analog).connect(direct);
      disc.connect(direct);
      const side = FOLD_L[i] >= FOLD_R[i] ? 0 : 1;
      stereoSplit.connect(plain, side);
      if (i === CENTRE || i === REAR_CENTRE) stereoSplit.connect(plain, 1);
      const type = isSub(i) ? "lowpass" : "highpass";
      const filters = [F(c, type, 80), F(c, type, 80)];
      const dryDirect = G(c, 0, 1), filteredDirect = G(c, 1, 1);
      direct.connect(dryDirect).connect(fixed);
      direct.connect(filteredDirect).connect(filters[0]);
      plain.connect(filters[0]).connect(filters[1]).connect(fixed);
      fixed.connect(pre);
      work.connect(pre);
      noise.connect(test).connect(fixed);
      pre.connect(delay).connect(vol).connect(P("p" + (i + 1)));
      return { work, direct, dryDirect, filteredDirect, plain, fixed, delay, vol, test, analog, disc, filters };
    });
    n.redirect = [LEFT, RIGHT].map((front, i) => {
      const g = G(c, 0, 1);
      n.outputs[front].direct.connect(g).connect(n.outputs[i ? FRONT_SUB_R : FRONT_SUB_L].filters[0]);
      return g;
    });
    const fallback = () => { n.workState = "Stereo fallback"; AVP.apply!(d, e); e.emit(); };
    n.workState = "Loading DSP";
    if (!c.audioWorklet) { fallback(); return; }
    void c.audioWorklet.addModule(workletUrl).then(() => {
      const dsp = new AudioWorkletNode(c, "auditorium-20-4-12", {
        numberOfInputs: 1, numberOfOutputs: 2, outputChannelCount: [SPLIT, NOUT - SPLIT],
        channelCount: 2, channelCountMode: "explicit", channelInterpretation: "discrete",
      });
      const banks = [c.createChannelSplitter(SPLIT), c.createChannelSplitter(NOUT - SPLIT)];
      n.workInput.connect(dsp);
      for (let i = 0; i < banks.length; i++) dsp.connect(banks[i], i);
      for (let i = 0; i < NOUT; i++) banks[i < SPLIT ? 0 : 1].connect(n.outputs[i].work, i % SPLIT);
      dsp.onprocessorerror = () => { n.dsp = undefined; dsp.disconnect(); fallback(); };
      n.dsp = dsp; n.workState = "36-channel DSP ready";
      AVP.apply!(d, e);
      e.emit();
    }).catch(error => { console.warn("Auditorium upmixer could not start", error); fallback(); });
  },
  apply(d, e, id) {
    if (!e.ctx) return;
    const n = d.n, s = d.st, dsp = n.dsp as AudioWorkletNode | undefined;
    const isAnalog = s.in === 6, isLine = s.in === 7, cycle = s.tt === 1;
    const upmix = s.mode === 2 && !!dsp, live = s.tt === 0;
    const direct = s.mode === 0 && !isLine, all = s.mode === 3;
    n.sel.forEach((g: GainNode, k: number) => S(e, g.gain, k === s.in ? 1 : 0));
    for (const { analog, disc, line } of n.stereoRoutes) {
      S(e, analog.gain, Number(isAnalog)); S(e, disc.gain, Number(!isAnalog && !isLine)); S(e, line.gain, Number(isLine));
    }
    if (cycle && !n.cyc) n.cyc = setInterval(() => { n.cs = ((n.cs ?? -1) + 1) % NOUT; AVP.apply!(d, e); }, 1100);
    if (!cycle && n.cyc) { clearInterval(n.cyc); n.cyc = 0; n.cs = 0; }
    const active = cycle ? (n.cs ?? 0) : s.tt - 2;
    S(e, n.workInput.gain, Number(upmix && live && e.pwr(d) && !s.mu));
    if (dsp) {
      S(e, dsp.parameters.get("crossover")!, s.xo);
      S(e, dsp.parameters.get("ambientThreshold")!, s.amb);
      S(e, dsp.parameters.get("decorrelation")!, s.decor);
    }
    for (const g of n.redirect) S(e, g.gain, Number(direct && live && s.sp === 0));
    const far = Math.max(...range(NOUT, i => s["ds" + i]));
    for (let i = 0; i < NOUT; i++) {
      const { work, direct: path, dryDirect, filteredDirect, plain, fixed, delay, vol, test, analog, disc, filters } = n.outputs[i];
      const front = i === LEFT || i === RIGHT || i === FRONT_SUB_L || i === FRONT_SUB_R;
      const trim = s["tr" + i] + (isSub(i) ? s.sub : 0);
      if (dsp && (!n.workTrims || n.workTrims[i] !== trim)) {
        dsp.port.postMessage({ channel: i, dB: trim });
        (n.workTrims ??= [])[i] = trim;
      }
      S(e, work.gain, Number(upmix && live));
      S(e, path.gain, Number(direct && live));
      S(e, analog.gain, Number(isAnalog));
      S(e, disc.gain, Number(!isAnalog));
      const full = s.sp === 1 && !isSub(i);
      S(e, dryDirect.gain, Number(full));
      S(e, filteredDirect.gain, Number(!full));
      S(e, plain.gain, live && !upmix && !direct && (front || all) ? (all ? .38 : 1) : 0);
      for (const f of filters) S(e, f.frequency, s.xo);
      S(e, fixed.gain, DB(trim));
      S(e, delay.delayTime, (far - s["ds" + i]) / 343);
      S(e, vol.gain, s.mu ? 0 : DB(s.vol));
      S(e, test.gain, live || i !== active ? 0 : .6);
    }
    if (id === "in" || id === "vol" || id === "mu" || id === "mode") n.osdT = performance.now();
  },
  video(d, e) {
    const k = d.st.in, v = k < 4 ? e.video(e.port(d, "h" + (k + 1))) : null;
    if (!v) return null;
    return performance.now() - (d.n.osdT ?? -1e9) < 3500 ? { ...v, osd: [...v.osd, AVIN[k], d.st.mu ? "MUTE" : `VOL ${d.st.vol.toFixed(1)} dB`, AVMODE[d.st.mode]] } : v;
  },
  meters: (d, e) => range(NOUT, i => ({ n: OUT[i], v: e.lvl(e.port(d, "p" + (i + 1))) })),
  info: (d, e) => [power(e, d), AVIN[d.st.in], d.n.workState ?? "DSP on standby",
    `${cabled(d, range(NOUT, i => "p" + (i + 1)))}/${NOUT} pre-outs patched`, d.st.tt ? "Test tone active" : ""].filter(Boolean),
  art(d, e, c, w, h) {
    face(c, w, h);
    txt(c, "Maestro X7 + DSP", 38, 30, 21, "#f2f4f8", "left", "800");
    txt(c, "20.4.12 AV PROCESSOR", 38, 58, 11, "#8b919b");
    led(c, 232, 30, 5, e.pwr(d));
    const on = e.pwr(d);
    lcd(c, 267, 12, w - 290, 64, on ? [AVIN[d.st.in], d.st.mu ? "MUTE" : AVMODE[d.st.mode]] : ["", ""]);
    const m = on && d.n.outputs ? d.def.meters!(d, e) : [];
    const step = (w - 64) / SPLIT, row = (h - 96) / 2;
    OUT.forEach((name, i) => {
      const x = 32 + (i % SPLIT) * step, y = 86 + Math.floor(i / SPLIT) * row;
      ladder(c, x + 7, y, step - 16, row - 23, m[i]?.v ?? -90, -90, 16);
      txt(c, name, x + step / 2, y + row - 12, 9, "#c3cbd1", "center");
    });
  },
};

// ---- Dolby Atmos cinema processor ----
const DCP_IN = ["HDMI 1", "HDMI 2", "COAX"], DCP_PORT = ["h1", "h2", "coax"], DCP_CH = ["L", "R", "C", "LFE", "LSS", "RSS", "LRS", "RRS", "TFL", "TFR", "TRL", "TRR"];
const DCP_IP = "192.168.1.151";
export const DCP: DevDef = {
  id: "dcp", model: "Dolby CP950A", name: "Cinema Processor", U: 2.25, stage: 2, anim: true,
  ports: [I("h1", "HDMI IN 1", "hdmi", "hdmi", 8), I("h2", "HDMI IN 2", "hdmi", "hdmi", 8), I("coax", "COAX IN", "rca", "digital", 2), O("ho", "HDMI OUT", "hdmi", "hdmi", 8),
    ...range(12, i => O("o" + (i + 1), "OUT " + DCP_CH[i], "xlr", "line"))],
  ctls: [sel("in", "Input", DCP_IN, 0), knob("fader", "Fader", 0, 10, 7, "", { step: .1 }), tog("mu", "Mute", 0), sel("page", "Page", ["Home", "Inputs", "Meters", "Settings"], 0),
    btn("pg0", "Home"), btn("pg1", "Inputs"), btn("pg2", "Meters"), btn("pg3", "Settings")],
  init(d, e) {
    const c = e.ctx!, n = d.n, P = (i: string) => e.port(d, i), bus = G(c, 1, 8); n.sel = [];
    const add = (src: AudioNode) => { const g = G(c, 0); src.connect(g); g.connect(bus); n.sel.push(g); };
    add(P("h1").node); add(P("h2").node);
    { const m = c.createChannelMerger(8), s2 = c.createChannelSplitter(2); P("coax").node.connect(s2); s2.connect(m, 0, 0); s2.connect(m, 1, 1); add(m); }
    n.mg = G(c, 1, 8); bus.connect(n.mg); n.mg.connect(P("ho").node); const sp = c.createChannelSplitter(8); n.mg.connect(sp);
    for (let i = 0; i < 8; i++) { const g = G(c, 1, 1); sp.connect(g, i); g.connect(P("o" + (i + 1)).node); }
    // Atmos heights are derived from the surrounds in this simple renderer: front heights from the side surrounds, rear heights from the rears.
    [4, 5, 6, 7].forEach((src, j) => { const g = G(c, .6, 1); sp.connect(g, src); g.connect(P("o" + (9 + j)).node); });
  },
  apply(d, e) {
    if (!e.ctx || !d.n.mg) return; const s = d.st;
    d.n.sel.forEach((g: GainNode, k: number) => S(e, g.gain, k === s.in ? 1 : 0));
    S(e, d.n.mg.gain, s.mu || s.fader < .05 ? 0 : DB((s.fader - 7) * 5)); // 7.0 is reference, 0.1 = 0.5 dB
  },
  action(d, e, id) { if (id.startsWith("pg")) e.set(d, "page", +id.slice(2)); },
  video(d, e) { return d.st.in < 2 ? e.video(e.port(d, DCP_PORT[d.st.in])) : null; },
  meters: (d, e) => range(12, i => ({ n: DCP_CH[i], v: e.lvl(e.port(d, "o" + (i + 1))) })),
  info: (d, e) => { const p = e.port(d, DCP_PORT[d.st.in]); return [power(e, d), `Input ${DCP_IN[d.st.in]}: ` + (p.cables.length ? "source patched" : "NOTHING PATCHED"), d.st.mu ? "MUTED" : `Fader ${d.st.fader.toFixed(1)} (7.0 = reference)`, `${cabled(d, range(12, i => "o" + (i + 1)))}/12 outputs patched`]; },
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
      for (let i = 0; i < 12; i++) {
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
        bars(312, 19.5, 152, 192, 14, true);
      } else if (s.page === 1) {
        txt(c, "INPUT SELECT", 312, 75, 13, "#f2f4f8", "left", "700");
        DCP_IN.forEach((n, i) => { const ok = d.by.get(DCP_PORT[i])!.cables.length > 0, y = 108 + i * 28; if (i === s.in) R(310, y - 12, 240, 24, 3, "#1e3a74");
          txt(c, n, 322, y, 11, "#f2f4f8", "left", "700"); led(c, 470, y, 3, ok, "#52d86b"); txt(c, ok ? "CONNECTED" : "NO SIGNAL", 478, y, 7, ok ? "#52d86b" : "#8b919b", "left", "600"); });
        txt(c, "Turn the input knob to change source", 312, 190, 8, "#8b919b", "left", "500");
      } else if (s.page === 2) {
        txt(c, "OUTPUT LEVELS", 312, 72, 11, "#f2f4f8", "left", "700"); bars(312, 19.5, 85, 185, 14, true);
      } else {
        txt(c, "SETTINGS", 312, 72, 13, "#f2f4f8", "left", "700");
        [["FORMAT", "7.1 PCM INPUT"], ["FADER REFERENCE", "7.0"], ["SAMPLE RATE", e.ctx ? e.ctx.sampleRate / 1000 + " KHZ" : "—"], ["IP ADDRESS", DCP_IP], ["MODEL", "CP950A SIM"]].forEach(([a, b], i) => { txt(c, a, 312, 100 + i * 20, 8.5, "#8b919b", "left", "600"); txt(c, b, 545, 100 + i * 20, 9, "#f2f4f8", "right", "700"); });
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
