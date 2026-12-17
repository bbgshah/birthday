import type { DevDef } from "../types";
import { MIN_HALL_VOLUME } from "../spatial";
import { DB, G, sat } from "../util";
import { face, hbar, ladder, led, rr, txt } from "../gfx";
import { I, O, tog, knob, range, OUT, PRE, NOUT, S, power, cabled } from "./shared";

// ---- Power amplifier ----
export const PA: DevDef = {
  id: "pa", model: "QSC CX-Q 12K12", name: "19-channel Power Amplifier", U: 6, stage: 3, anim: true,
  ports: [...range(NOUT, i => I("i" + (i + 1), "INPUT " + (i + 1), "xlr", "line")), ...range(NOUT, i => O("o" + (i + 1), "SPEAKER " + (i + 1), "spk", "speaker"))],
  ctls: [...range(NOUT, i => knob("g" + (i + 1), "Gain " + (i + 1), -40, 0, 0, "dB", { step: .5, grp: "Input attenuators" })), ...range(NOUT, i => tog("m" + (i + 1), "Mute " + (i + 1), 0, "Channel mutes"))],
  init(d, e) {
    const c = e.ctx!; d.n.g = range(NOUT, i => { const g = G(c, 1.6), s = sat(c); e.port(d, "i" + (i + 1)).node.connect(g); g.connect(s.i); s.o.connect(e.port(d, "o" + (i + 1)).node); return g; });
  },
  apply(d, e) {
    if (!e.ctx) return; const n = d.n, p = e.pwr(d);
    if (p && !n.ready && !n.tm) n.tm = window.setTimeout(() => { n.ready = true; n.tm = 0; e.refresh(); }, 2500);
    if (!p) { n.ready = false; clearTimeout(n.tm); n.tm = 0; }
    n.g.forEach((g: GainNode, i: number) => S(e, g.gain, d.st["m" + (i + 1)] ? 0 : 1.6 * DB(d.st["g" + (i + 1)])));
  },
  ready: d => !!d.n.ready,
  meters: (d, e) => range(NOUT, i => ({ n: "CH" + (i + 1), v: e.lvl(e.port(d, "o" + (i + 1))) })),
  info: (d, e) => [power(e, d), e.pwr(d) && !d.n.ready ? "PROTECT relay: outputs live in a few seconds" : e.pwr(d) ? "Outputs live" : "", `${cabled(d, range(NOUT, i => "i" + (i + 1)))}/${NOUT} inputs and ${cabled(d, range(NOUT, i => "o" + (i + 1)))}/${NOUT} speaker outputs patched`,
    "Wire amplifier channel n to the speaker panel terminal of the speaker you want it to drive."].filter(Boolean),
  art(d, e, c, w, h) {
    face(c, w, h); txt(c, "QSC CX-Q 12K12", 38, 36, 17, "#f2f4f8", "left", "800"); txt(c, "19-CHANNEL POWER AMPLIFIER", 38, 66, 11, "#8b919b", "left", "500"); led(c, 171, 36, 5, e.pwr(d));
    led(c, 40, 100, 6, e.pwr(d) && !d.n.ready, "#eeaf31"); txt(c, "PROTECT", 56, 100, 10, "#9aa0aa"); led(c, 40, 124, 6, e.pwr(d) && !!d.n.ready, "#38e07b"); txt(c, "READY", 56, 124, 10, "#9aa0aa");
    const m = e.pwr(d) && d.n.g ? (d.def.meters!(d, e) as { v: number }[]) : [];
    range(NOUT, i => { const step = (w - 200) / NOUT, x = 190 + i * step, v = m[i]?.v ?? -90; ladder(c, x, 20, step * .45, h - 64, v, e.ctx ? e.pk(e.port(d, "o" + (i + 1))) : -90, 18); led(c, x + 7, h - 32, 5, v > -3, "#ff4d4d"); txt(c, String(i + 1), x + 7, h - 12, 10, "#9aa0aa", "center"); });
  },
};
export const SPK: DevDef = {
  id: "spk", model: "Neutrik NLT4MP", name: "Speaker Distribution Panel", U: 3, stage: 0, anim: true,
  ports: range(NOUT, i => I("s" + (i + 1), "→ " + PRE[i] + " SPEAKER", "spk", "speaker")), ctls: [],
  init(d, e) { range(NOUT, i => e.port(d, "s" + (i + 1)).node.connect(e.sp.hall[i])); },
  meters: (d, e) => range(NOUT, i => ({ n: PRE[i], v: e.lvl(e.port(d, "s" + (i + 1))) })),
  info: (d) => [`${cabled(d, range(NOUT, i => "s" + (i + 1)))}/${NOUT} speaker lines connected`, "Each terminal is wired to the speaker named on it. Cross two cables and the sound comes from the wrong place."],
  art(d, e, c, w, h) {
    face(c, w, h); txt(c, "Neutrik NLT4MP", 38, 26, 15, "#f2f4f8", "left", "800"); txt(c, "SPEAKER LINE PANEL", 38, 52, 10, "#8b919b", "left", "500");
    const m = e.ctx ? (d.def.meters!(d, e) as { v: number }[]) : [];
    PRE.forEach((s, i) => { const step = (w - 210) / NOUT, x = 200 + i * step; txt(c, s, x + step / 2, 26, 9, "#cfd3da", "center", "700"); hbar(c, x, 46, step - 4, 8, m[i]?.v ?? -90, -50); led(c, x + step / 2, 80, 5, (m[i]?.v ?? -90) > -50, "#38e07b"); });
  },
};
// Trims are laid out by group, each with its own mute button.
export const HALL_GROUPS = [
  { id: "gl", name: "LEFT", ch: ["FL", "LW", "SL", "BL"] },
  { id: "gc", name: "CENTRE", ch: ["C"] },
  { id: "gr", name: "RIGHT", ch: ["FR", "RW", "SR", "BR"] },
  { id: "gh", name: "HEIGHTS", ch: ["TFL", "TFR", "TSL", "TSR", "TRL", "TRR"] },
  { id: "gs", name: "LFE", ch: ["LFE", "LFE2", "LFE3", "LFE4"] },
];
export const hallTrim = (st: Record<string, any>, channel: string) =>
  HALL_GROUPS.some(g => st[g.id] === 1 && g.ch.includes(channel)) ? MIN_HALL_VOLUME : st[channel];
// Fixed speaker trims follow the hall positions even when the amplifier patch changes.
export const HALL_VOLUME: DevDef = {
  id: "hall-volume", model: "Hall Volume", name: "9.4.6 Output Controller", U: 5, stage: 0, ports: [],
  ctls: [
    knob("master", "Master", MIN_HALL_VOLUME, 6, 0, "dB", { step: 1, grp: "Hall output" }),
    ...OUT.map(channel => knob(channel, channel, MIN_HALL_VOLUME, 6, 0, "dB", { step: 1, grp: "Speaker trims" })),
    ...HALL_GROUPS.map(g => tog(g.id, "Mute " + g.name, 0, "Group mutes")),
  ],
  apply(d, e) {
    e.sp.setHallLevels(d.st.master, OUT.map(channel => hallTrim(d.st, channel)));
  },
  info: () => ["Hall master and nineteen speaker trims. −60 dB mutes the output."],
};

// near-field monitors
export const NF = (id: string, lr: number): DevDef => ({
  id, model: "Genelec 8341A " + "LR"[lr], name: "Active near-field monitor " + "LR"[lr], stage: 2, ports: [I("in", "XLR IN", "xlr", "line")], ctls: [knob("lv", "Level", -40, 6, 0, "dB", { step: .5 })],
  init(d, e) { const c = e.ctx!, g = G(c, 1); d.n.g = g; e.port(d, "in").node.connect(g); g.connect(e.sink); },
  apply(d, e) { if (e.ctx) S(e, d.n.g.gain, e.pwr(d) ? 1.6 * DB(d.st.lv) : 0); },
  info: (d, e) => [power(e, d), d.by.get("in")!.cables.length ? "Console input connected" : "Patch a console output to this speaker."],
  art(d, e, c, w, h) {
    c.fillStyle = "#101114"; rr(c, 0, 0, w, h, 14); c.fill();
    // Coaxial waveguide and recessed woofer slots.
    const x = w/2, y = h*.49;
    const cone = c.createRadialGradient(x,y,16,x,y,112);
    cone.addColorStop(0,"#11151a"); cone.addColorStop(.72,"#424750"); cone.addColorStop(1,"#202328");
    c.fillStyle = cone; c.beginPath(); c.arc(x,y,112,0,Math.PI*2); c.fill();
    for (const offset of [-132,132]) {
      rr(c,36,y+offset-8,w-72,16,8); c.fillStyle="#040608"; c.fill();
    }
    for (const [r,color] of [[51,"#0a0e13"],[46,"#535762"],[34,"#20252b"],[16,"#989da4"]] as const) {
      c.beginPath(); c.arc(x,y,r,0,Math.PI*2); c.fillStyle=color; c.fill();
    }
    led(c, w - 22, h - 20, 6, e.pwr(d), "#38e07b"); txt(c, "Genelec 8341A " + "LR"[lr], 12, h - 20, 12, "#8b919b");
  },
});
