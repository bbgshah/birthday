import type { DevDef } from "../types";
import { DB, G } from "../util";
import { I, O, tog, knob, S, power, cabled, plain } from "./shared";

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
