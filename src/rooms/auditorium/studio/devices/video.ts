import type { DevDef, VDesc } from "../types";
import { G } from "../util";
import { lcd, led, txt } from "../gfx";
import { drawPattern, paintVideo } from "../video";
import { I, O, sel, knob, range, S, power, plain } from "./shared";

// ---- Video ----
const PAT = ["Colour bars", "Grid", "Grey ramp", "White", "Focus", "Moving ball"];
const vdesc = (el: CanvasImageSource, name: string, res: string, render?: () => void): VDesc => ({ el, w: 1920, h: 1080, render, name, res, fit: 0, br: 1, ct: 1, sat: 1, osd: [] });
export const TPG: DevDef = {
  id: "tpg", model: "Murideo SIX-G", name: "Video Pattern Generator", U: 1, stage: 1, ports: [O("o", "HDMI OUT", "hdmi", "hdmi", 8)], ctls: [sel("pat", "Pattern", PAT, 0), sel("res", "Format", ["540p", "1080p"], 0)],
  init(d) { d.n.cv = document.createElement("canvas"); },
  video: d => {
    const cv = d.n.cv as HTMLCanvasElement;
    const height = d.st.res === 1 ? 1080 : 540;
    if (cv.height !== height) { cv.width = height * 16 / 9; cv.height = height; }
    const key = `${d.st.res}:${d.st.pat}`;
    return vdesc(cv, "Murideo SIX-G " + PAT[d.st.pat], height + "p", () => {
      if (d.n.patternKey === key && d.st.pat !== 5) return;
      d.n.patternKey = key;
      drawPattern(cv.getContext("2d")!, cv.width, cv.height, d.st.pat, performance.now() / 1000);
    });
  },
  info: (d, e) => [power(e, d), "Pattern: " + PAT[d.st.pat], d.by.get("o")!.cables.length ? "HDMI patched" : "HDMI not patched"],
  art: (d, e, c, w, h) => plain(d, e, c, w, h),
};
export const VMX: DevDef = {
  id: "vmx", model: "AVPro AC-MX-42", name: "HDMI Matrix 4×2", U: 1, stage: 1,
  ports: [...range(4, i => I("i" + (i + 1), "HDMI IN " + (i + 1), "hdmi", "hdmi", 8)), O("oa", "HDMI OUT A", "hdmi", "hdmi", 8), O("ob", "HDMI OUT B", "hdmi", "hdmi", 8)],
  ctls: [sel("a", "Output A", ["IN 1", "IN 2", "IN 3", "IN 4"], 0), sel("b", "Output B", ["IN 1", "IN 2", "IN 3", "IN 4"], 0)],
  init(d, e) { const c = e.ctx!; d.n.g = ["oa", "ob"].map(o => range(4, i => { const g = G(c, 0); e.port(d, "i" + (i + 1)).node.connect(g); g.connect(e.port(d, o).node); return g; })); },
  apply(d, e) { if (e.ctx) d.n.g.forEach((row: GainNode[], o: number) => row.forEach((g, i) => S(e, g.gain, i === d.st[o ? "b" : "a"] ? 1 : 0))); },
  video: (d, e, p) => e.video(e.port(d, "i" + (d.st[p === "oa" ? "a" : "b"] + 1))),
  info: (d, e) => [power(e, d), `A ← IN ${d.st.a + 1}, B ← IN ${d.st.b + 1}`],
  art: (d, e, c, w, h) => plain(d, e, c, w, h),
};
export const VSC: DevDef = {
  id: "vsc", model: "AJA FS4", name: "Video Scaler / Processor", U: 1, stage: 1, ports: [I("i", "HDMI IN", "hdmi", "hdmi", 8), O("o", "HDMI OUT", "hdmi", "hdmi", 8)],
  ctls: [sel("fit", "Aspect", ["Fit", "Fill", "Stretch", "Native"], 0), sel("rs", "Output resolution", ["240p", "360p", "Native"], 2), knob("br", "Bright", .5, 1.5, 1, "", { step: .05 }), knob("ct", "Contrast", .5, 1.5, 1, "", { step: .05 }), knob("sat", "Colour", 0, 2, 1, "", { step: .05 })],
  init(d, e) { e.port(d, "i").node.connect(e.port(d, "o").node); },
  video: (d, e) => { const v = e.video(e.port(d, "i")); return v && { ...v, fit: d.st.fit, br: v.br * d.st.br, ct: v.ct * d.st.ct, sat: v.sat * d.st.sat, rasterHeight: [240, 360, undefined][d.st.rs], res: ["240p", "360p", v.res][d.st.rs] }; },
  info: (d, e) => [power(e, d), "Aspect " + ["Fit", "Fill", "Stretch", "Native"][d.st.fit] + ": Fill crops, Stretch distorts, Fit letterboxes."],
  art: (d, e, c, w, h) => plain(d, e, c, w, h),
};
export const DPX: DevDef = {
  id: "dpx", model: "Lumagen Radiance Pro", name: "Cinema Display Processor", U: 1, stage: 1,
  ports: [I("in", "HDMI IN", "hdmi", "hdmi", 8), O("out", "PROGRAM", "hdmi", "hdmi", 8)],
  init(d, e) { e.port(d, "in").node.connect(e.port(d, "out").node); },
  video: (_, e) => e.screen(),
  ctls: [knob("br", "Panel", .5, 1.5, 1, "", { step: .05 }), sel("lamp", "Light output", ["Eco", "Normal", "Boost"], 1)],
  info: (d, e) => [power(e, d), e.screen() ? "Picture is on the cinema screen." : "No picture: patch the video chain into HDMI IN (the screen shows its normal home UI until then)."],
  art: (d, e, c, w, h) => plain(d, e, c, w, h, () => { lcd(c, 270, 10, 230, h - 20, [e.screen() ? "SIGNAL " + e.screen()!.res : "NO SIGNAL", "→ CINEMA SCREEN"]); }),
};
export const MON: DevDef = {
  id: "mon", model: "Blackmagic SmartView 4K", name: "Preview Monitor", stage: 2, ports: [I("in", "HDMI IN", "hdmi", "hdmi", 8)], ctls: [knob("br", "Brightness", .5, 1.5, 1, "", { step: .05 })], anim: true,
  info: (d, e) => [power(e, d), e.video(e.port(d, "in")) ? "Showing the video patched into HDMI IN." : "No signal."],
  art(d, e, c, w, h) {
    c.fillStyle = "#050506"; c.fillRect(0, 0, w, h); const v = e.pwr(d) ? e.video(e.port(d, "in")) : null;
    if (v) { paintVideo(c, w, h, { ...v, br: v.br * d.st.br }); } else { txt(c, e.pwr(d) ? "NO SIGNAL" : "", w / 2, h / 2, 30, "#46505c", "center", "700"); }
    led(c, w - 14, h - 8, 4, e.pwr(d), "#38e07b");
  },
};
