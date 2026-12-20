import { BANKS, BANK_WIDTH, HEIGHT, LAYOUT, LEFT_SIDE, LFE, REAR, RIGHT_SIDE, TOP, channelGroup } from "../channels";
import type { DevDef } from "../types";
import { DEFAULT_HALL_VOLUME, MIN_HALL_VOLUME } from "../spatial";
import { DB, G } from "../util";
import { face, hbar, ladder, led, rr, txt } from "../gfx";
import { I, O, tog, knob, range, OUT, NOUT, S, power, cabled } from "./shared";

// ---- Power amplifier ----
export const PA: DevDef = {
  id: "pa", model: `${NOUT}-channel Amp Rack`, name: `${NOUT}-channel Power Amplifier Bank`, U: 8, stage: 3, anim: true,
  ports: [...range(NOUT, i => I("i" + (i + 1), "IN " + OUT[i], "xlr", "line")), ...range(NOUT, i => O("o" + (i + 1), "OUT " + OUT[i], "spk", "speaker"))],
  ctls: [...range(NOUT, i => knob("g" + (i + 1), "Gain " + OUT[i], -40, 0, 0, "dB", { step: .5, grp: channelGroup(i) })), ...range(NOUT, i => tog("m" + (i + 1), "Mute " + OUT[i], 0, channelGroup(i)))],
  init(d, e) {
    const c = e.ctx!;
    d.n.g = range(NOUT, i => {
      const gain = G(c, 1, 1);
      e.port(d, "i" + (i + 1)).node.connect(gain);
      gain.connect(e.port(d, "o" + (i + 1)).node);
      return gain;
    });
  },
  apply(d, e) {
    if (!e.ctx) return; const n = d.n, p = e.pwr(d);
    if (p && !n.ready && !n.tm) n.tm = window.setTimeout(() => { n.ready = true; n.tm = 0; e.refresh(); }, 2500);
    if (!p) { n.ready = false; clearTimeout(n.tm); n.tm = 0; }
    n.g.forEach((g: GainNode, i: number) => S(e, g.gain, d.st["m" + (i + 1)] ? 0 : DB(d.st["g" + (i + 1)])));
  },
  ready: d => !!d.n.ready,
  meters: (d, e) => range(NOUT, i => ({ n: "CH" + (i + 1), v: e.lvl(e.port(d, "o" + (i + 1))) })),
  info: (d, e) => [power(e, d), e.pwr(d) && !d.n.ready ? "PROTECT relay: outputs live in a few seconds" : e.pwr(d) ? "Outputs live" : "", `${cabled(d, range(NOUT, i => "i" + (i + 1)))}/${NOUT} inputs and ${cabled(d, range(NOUT, i => "o" + (i + 1)))}/${NOUT} speaker outputs patched`,
    "Wire amplifier channel n to the speaker panel terminal of the speaker you want it to drive."].filter(Boolean),
  art(d, e, c, w, h) {
    face(c, w, h); txt(c, `${NOUT}-channel Amp Rack`, 38, 36, 17, "#f2f4f8", "left", "800"); txt(c, `${NOUT}-CHANNEL AMPLIFIER BANK`, 38, 66, 11, "#8b919b", "left", "500"); led(c, 171, 36, 5, e.pwr(d));
    led(c, 302, 36, 5, e.pwr(d) && !d.n.ready, "#eeaf31"); txt(c, "PROTECT", 316, 36, 10, "#9aa0aa"); led(c, 302, 58, 5, e.pwr(d) && !!d.n.ready, "#38e07b"); txt(c, "READY", 316, 58, 10, "#9aa0aa");
    const m = e.pwr(d) && d.n.g ? (d.def.meters!(d, e) as { v: number }[]) : [];
    const step = (w - 48) / BANK_WIDTH, row = (h - 92) / BANKS;
    OUT.forEach((name, i) => {
      const x = 26 + (i % BANK_WIDTH) * step, y = 86 + Math.floor(i / BANK_WIDTH) * row;
      ladder(c, x + step * .25, y, step * .5, row - 22, m[i]?.v ?? -90, e.ctx ? e.pk(e.port(d, "o" + (i + 1))) : -90, 10);
      txt(c, name, x + step / 2, y + row - 10, 9, "#9aa0aa", "center");
    });
  },
};
export const SPK: DevDef = {
  id: "spk", model: "Neutrik NLT4MP", name: "Speaker Distribution Panel", U: 6, stage: 0, anim: true,
  ports: range(NOUT, i => I("s" + (i + 1), "→ " + OUT[i] + " SPEAKER", "spk", "speaker")), ctls: [],
  init(d, e) { range(NOUT, i => e.port(d, "s" + (i + 1)).node.connect(e.sp.hall[i])); },
  meters: (d, e) => range(NOUT, i => ({ n: OUT[i], v: e.lvl(e.port(d, "s" + (i + 1))) })),
  info: (d) => [`${cabled(d, range(NOUT, i => "s" + (i + 1)))}/${NOUT} speaker lines connected`, "Each terminal is wired to the speaker named on it. Cross two cables and the sound comes from the wrong place."],
  art(d, e, c, w, h) {
    face(c, w, h); txt(c, "Neutrik NLT4MP", 38, 26, 15, "#f2f4f8", "left", "800"); txt(c, "SPEAKER LINE PANEL", 38, 52, 10, "#8b919b", "left", "500");
    const m = e.ctx ? (d.def.meters!(d, e) as { v: number }[]) : [];
    const step = (w - 48) / BANK_WIDTH, row = (h - 75) / BANKS;
    OUT.forEach((name, i) => {
      const x = 26 + (i % BANK_WIDTH) * step, y = 85 + Math.floor(i / BANK_WIDTH) * row;
      txt(c, name, x + step / 2, y, 9, "#cfd3da", "center", "700");
      hbar(c, x, y + 14, step - 4, 9, m[i]?.v ?? -90, -60);
      led(c, x + step / 2, y + 37, 3, (m[i]?.v ?? -90) > -60, "#38e07b");
    });
  },
};
// Trims are laid out by group, each with its own mute button.
export const HALL_GROUPS = [
  { id: "gf", name: "SCREEN", ch: OUT.slice(0, LEFT_SIDE) },
  { id: "gl", name: "LEFT SIDE", ch: OUT.slice(LEFT_SIDE, RIGHT_SIDE) },
  { id: "gr", name: "RIGHT SIDE", ch: OUT.slice(RIGHT_SIDE, REAR) },
  { id: "gb", name: "BACK SURR", ch: OUT.slice(REAR, LFE) },
  { id: "gs", name: "LFE", ch: OUT.slice(LFE, HEIGHT) },
  { id: "gzl", name: "HEIGHT L", ch: OUT.slice(HEIGHT, HEIGHT + 4) },
  { id: "gzr", name: "HEIGHT R", ch: OUT.slice(HEIGHT + 4, TOP) },
  { id: "gtl", name: "TOP L", ch: OUT.slice(TOP, TOP + 4) },
  { id: "gtr", name: "TOP R", ch: OUT.slice(TOP + 4) },
];
const muteByChannel = Object.fromEntries(HALL_GROUPS.flatMap(group =>
  group.ch.map(channel => [channel, group.id] as const)));
export const hallTrim = (st: Record<string, number>, channel: string) =>
  st[muteByChannel[channel]] === 1 ? MIN_HALL_VOLUME : st[channel];
// Fixed speaker trims follow the hall positions even when the amplifier patch changes.
export const HALL_VOLUME: DevDef = {
  id: "hall-volume", model: "Hall Volume", name: LAYOUT + " Output Controller", U: 5, stage: 0, ports: [],
  ctls: [
    knob("master", "Master", MIN_HALL_VOLUME, 6, DEFAULT_HALL_VOLUME, "dB", { step: 1, grp: "Hall output" }),
    ...OUT.map((channel, i) => knob(channel, channel, MIN_HALL_VOLUME, 6, 0, "dB", { step: 1, grp: channelGroup(i) })),
    ...HALL_GROUPS.map(g => tog(g.id, "Mute " + g.name, 0, "Group mutes")),
    knob("room", "Room", MIN_HALL_VOLUME, 0, MIN_HALL_VOLUME, "dB", { step: 1, grp: "Hall output" }),
  ],
  apply(d, e) {
    e.sp.setHallLevels(d.st.master, OUT.map(channel => hallTrim(d.st, channel)));
    e.sp.setRoomLevel(d.st.room);
  },
  info: () => [`Hall master and ${NOUT} speaker trims. −60 dB mutes the output. Room adds a short ambience tail to the main speakers and stays off at −60 dB.`],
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
