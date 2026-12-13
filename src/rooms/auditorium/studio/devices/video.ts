import type { DevDef, VDesc } from "../types";
import { G } from "../util";
import { lcd, led, txt } from "../gfx";
import { drawPattern, paintVideo } from "../video";
import { I, O, sel, knob, range, S, power, plain } from "./shared";

// ---- Video ----
const PAT = ["Colour bars", "Grid", "Grey ramp", "White", "Focus", "Moving ball"];
const vdesc = (el: CanvasImageSource, name: string, res: string, render?: () => void): VDesc => ({ el, w: 1920, h: 1080, render, name, res, fit: 0, br: 1, ct: 1, sat: 1, osd: [] });
export const TPG: DevDef = {
  id: "tpg", model: "TPG-1", name: "Video Pattern Generator", U: 1, stage: 1, ports: [O("o", "HDMI OUT", "hdmi", "hdmi", 8)], ctls: [sel("pat", "Pattern", PAT, 0), sel("res", "Format", ["1080p60", "2160p30"], 0)],
  init(d) { const cv = document.createElement("canvas"); cv.width = 960; cv.height = 540; d.n.cv = cv; },
  video: d => vdesc(d.n.cv, "TPG-1 " + PAT[d.st.pat], ["1080p60", "2160p30"][d.st.res], () => drawPattern(d.n.cv.getContext("2d"), 960, 540, d.st.pat, performance.now() / 1000)),
  info: (d, e) => [power(e, d), "Pattern: " + PAT[d.st.pat], d.by.get("o")!.cables.length ? "HDMI patched" : "HDMI not patched"],
  art: (d, e, c, w, h) => plain(d, e, c, w, h),
};
export const VMX: DevDef = {
  id: "vmx", model: "VMX-42", name: "HDMI Matrix 4×2", U: 1, stage: 1,
  ports: [...range(4, i => I("i" + (i + 1), "HDMI IN " + (i + 1), "hdmi", "hdmi", 8)), O("oa", "HDMI OUT A", "hdmi", "hdmi", 8), O("ob", "HDMI OUT B", "hdmi", "hdmi", 8)],
  ctls: [sel("a", "Output A", ["IN 1", "IN 2", "IN 3", "IN 4"], 0), sel("b", "Output B", ["IN 1", "IN 2", "IN 3", "IN 4"], 0)],
  init(d, e) { const c = e.ctx!; d.n.g = ["oa", "ob"].map(o => range(4, i => { const g = G(c, 0); e.port(d, "i" + (i + 1)).node.connect(g); g.connect(e.port(d, o).node); return g; })); },
  apply(d, e) { if (e.ctx) d.n.g.forEach((row: GainNode[], o: number) => row.forEach((g, i) => S(e, g.gain, i === d.st[o ? "b" : "a"] ? 1 : 0))); },
  video: (d, e, p) => e.video(e.port(d, "i" + (d.st[p === "oa" ? "a" : "b"] + 1))),
  info: (d, e) => [power(e, d), `A ← IN ${d.st.a + 1}, B ← IN ${d.st.b + 1}`],
  art: (d, e, c, w, h) => plain(d, e, c, w, h),
};
export const VSC: DevDef = {
  id: "vsc", model: "VSC-1", name: "Video Scaler / Processor", U: 1, stage: 1, ports: [I("i", "HDMI IN", "hdmi", "hdmi", 8), O("o", "HDMI OUT", "hdmi", "hdmi", 8)],
  ctls: [sel("fit", "Aspect", ["Fit", "Fill", "Stretch", "Native"], 0), sel("rs", "Output", ["1080p", "1440p", "2160p"], 2), knob("br", "Bright", .5, 1.5, 1, "", { step: .05 }), knob("ct", "Contrast", .5, 1.5, 1, "", { step: .05 }), knob("sat", "Colour", 0, 2, 1, "", { step: .05 })],
  init(d, e) { e.port(d, "i").node.connect(e.port(d, "o").node); },
  video: (d, e) => { const v = e.video(e.port(d, "i")); return v && { ...v, fit: d.st.fit, br: v.br * d.st.br, ct: v.ct * d.st.ct, sat: v.sat * d.st.sat, res: ["1080p", "1440p", "2160p"][d.st.rs] }; },
  info: (d, e) => [power(e, d), "Aspect " + ["Fit", "Fill", "Stretch", "Native"][d.st.fit] + ": Fill crops, Stretch distorts, Fit letterboxes."],
  art: (d, e, c, w, h) => plain(d, e, c, w, h),
};
export const DPX: DevDef = {
  id: "dpx", model: "DPX-1", name: "Cinema Display Processor", U: 1, stage: 1,
  ports: [I("in", "HDMI IN", "hdmi", "hdmi", 8), O("out", "PROGRAM", "hdmi", "hdmi", 8)],
  init(d, e) { e.port(d, "in").node.connect(e.port(d, "out").node); },
  video: (_, e) => e.screen(),
  ctls: [knob("br", "Panel", .5, 1.5, 1, "", { step: .05 }), sel("lamp", "Light output", ["Eco", "Normal", "Boost"], 1)],
  info: (d, e) => [power(e, d), e.screen() ? "Picture is on the cinema screen." : "No picture: patch the video chain into HDMI IN (the screen shows its normal home UI until then)."],
  art: (d, e, c, w, h) => plain(d, e, c, w, h, () => { lcd(c, 270, 10, 230, h - 20, [e.screen() ? "SIGNAL " + e.screen()!.res : "NO SIGNAL", "→ CINEMA SCREEN"]); }),
};
export const MON: DevDef = {
  id: "mon", model: "MON-1", name: "Preview Monitor 24″", stage: 2, ports: [I("in", "HDMI IN", "hdmi", "hdmi", 8)], ctls: [knob("br", "Brightness", .5, 1.5, 1, "", { step: .05 })], anim: true,
  info: (d, e) => [power(e, d), e.video(e.port(d, "in")) ? "Showing the video patched into HDMI IN." : "No signal."],
  art(d, e, c, w, h) {
    c.fillStyle = "#050506"; c.fillRect(0, 0, w, h); const v = e.pwr(d) ? e.video(e.port(d, "in")) : null;
    if (v) { v.br *= d.st.br; paintVideo(c, w, h, v); } else { txt(c, e.pwr(d) ? "NO SIGNAL" : "", w / 2, h / 2, 30, "#46505c", "center", "700"); }
    led(c, w - 14, h - 8, 4, e.pwr(d), "#38e07b");
  },
};
