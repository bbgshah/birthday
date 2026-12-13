import type { DevDef } from "../types";
import { DB, G, rmsPk, sat } from "../util";
import { face, hbar, ladder, led, rr, txt } from "../gfx";
import { I, O, tog, knob, range, PRE, S, power, cabled } from "./shared";

// ---- Power amplifier ----
export const PA: DevDef = {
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
export const SPK: DevDef = {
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
export const NF = (id: string, lr: number): DevDef => ({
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
