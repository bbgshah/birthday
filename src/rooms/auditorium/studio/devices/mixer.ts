import type { Ctl, DevDef } from "../types";
import { DB, F, G, rmsPk } from "../util";
import { knobArt, ladder, led, rr, txt } from "../gfx";
import { I, O, tog, sel, knob, range, S, power, cabled } from "./shared";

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
