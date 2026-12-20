import type { DevDef } from "../types";
import { DB, F, G } from "../util";
import { face, led, txt } from "../gfx";
import { I, O, tog, knob, S, power, cabled, BANDS, bandLabel } from "./shared";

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
