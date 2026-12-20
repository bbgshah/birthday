import type { Dev, Engine } from "./engine";
import type { Ctl } from "./types";
import { MIN_HALL_VOLUME } from "./spatial";
import { HALL_GROUPS } from "./devices/speakers";
import { face, hbar, knobArt, led, rr, txt } from "./gfx";

// The physical faceplates: every control is drawn on the machine and operated by tapping it.
interface Rect { c: Ctl; x: number; y: number; w: number; h: number }
type C = CanvasRenderingContext2D;
// Devices whose own art is a display: it keeps the left of the plate, controls sit in a column on the right.
const DISPLAY = ["pa", "avp", "vu", "cue", "fosi", "rta", "nfl", "nfr"], SIDE = .78;

const deviceDisplayWidth = (d: Dev) => d.def.id === "pa" ? .88 : d.def.id === "avp" ? .72 : SIDE;

const ctls = (d: Dev): Ctl[] => (d.def.stage ? [{ k: "toggle", id: "pwr", name: "POWER" } as Ctl, ...d.def.ctls] : d.def.ctls);
const head = (w: number, h: number) => (h > 400 ? { w: 0, h: 60 } : { w: Math.min(150, w * .24), h: 0 });

// Dolby processor: hot spots in the 1280 x 265 artwork (fader knob, power strip, input knob, mute icon, four page buttons).
const DCP_SPOTS: [string, number, number, number, number][] = [["fader", 135, 90, 110, 95], ["pwr", 640, 20, 22, 225], ["in", 668, 100, 72, 65], ["mu", 308, 58, 38, 32],
  ["pg0", 557, 55, 31, 37], ["pg1", 557, 93, 31, 38], ["pg2", 557, 131, 31, 37], ["pg3", 557, 168, 31, 37]];

function layout(d: Dev, w: number, h: number): Rect[] {
  if (d.def.id === "dcp") {
    const sx = w / 1280, sy = h / 265;
    return DCP_SPOTS.map(([id, x, y, rw, rh]) => ({ c: id === "pwr" ? ({ k: "toggle", id: "pwr", name: "POWER" } as Ctl) : d.def.ctls.find(q => q.id === id)!, x: x * sx, y: y * sy, w: rw * sx, h: rh * sy }));
  }
  const list = ctls(d), out: Rect[] = [];
  if (d.def.id === "geq") return list.map((c, i) => {
    if (i < 5) return { c, x: 148 + i * 92, y: 0, w: 92, h: 36 };
    return { c, x: 36 + ((i - 5) % 31) * (w - 72) / 31, y: i < 36 ? 36 : 106, w: (w - 72) / 31, h: 70 };
  });
  if (d.def.id === "pa" || d.def.id === "avp") {
    const knobs = list.filter(c => !c.grp);
    const cols = 2, side = deviceDisplayWidth(d), rows = Math.ceil(knobs.length / cols);
    return knobs.map((c, i) => ({ c, x: w * side + i % cols * w * (1 - side) / cols,
      y: Math.floor(i / cols) * h / rows, w: w * (1 - side) / cols, h: h / rows }));
  }
  if (DISPLAY.includes(d.def.id)) return list.map((c, i) => ({ c, x: w * SIDE, y: i * h / list.length, w: w * (1 - SIDE), h: h / list.length }));
  if (d.def.id === "hall-volume") { // one row per group: mute button, then its trims
    const cw = (w - 60) / 11, rh = h / (HALL_GROUPS.length + 1);
    const at = (id: string, col: number, row: number) => ({ c: list.find(q => q.id === id)!, x: 30 + col * cw, y: row * rh, w: cw, h: rh });
    return [...HALL_GROUPS.flatMap((g, row) => [at(g.id, 0, row), ...g.ch.map((ch, i) => at(ch, i + 1, row))]), at("master", 0, HALL_GROUPS.length), at("room", 1, HALL_GROUPS.length)];
  }
  const o = head(w, h), W = w - o.w - 24, H = h - o.h;
  if (d.def.layout === "strips") { // one column per channel strip
    const groups = [...new Set(list.map(c => ("grp" in c ? c.grp : "") ?? ""))], cw = W / groups.length;
    groups.forEach((g, i) => { const col = list.filter(c => (c.grp ?? "") === g); col.forEach((c, j) => out.push({ c, x: o.w + i * cw, y: o.h + j * H / col.length, w: cw, h: H / col.length })); });
    return out;
  }
  const cols = Math.min(list.length, Math.max(1, Math.ceil(Math.sqrt(list.length * W / H * .7))));
  const rows = Math.ceil(list.length / cols);
  return list.map((c, i) => ({ c, x: o.w + (i % cols) * W / cols, y: o.h + Math.floor(i / cols) * H / rows, w: W / cols, h: H / rows }));
}

const frac = (c: Ctl & { k: "knob" }, v: number) => (c.log ? Math.log(v / c.min) / Math.log(c.max / c.min) : (v - c.min) / (c.max - c.min));

function control(c: C, d: Dev, r: Rect) {
  const k = r.c, v = d.st[k.id], cx = r.x + r.w / 2, size = Math.max(7, Math.min(13, r.h * .2, r.w * .17)), R = Math.max(5, Math.min(r.w * .3, r.h * .24, 22));
  const cy = r.y + r.h * .4;
  const group = d.def.id === "hall-volume" && HALL_GROUPS.find(g => g.id === k.id);
  if (group) {
    const side = Math.min(r.w, r.h) * .58;
    rr(c, cx - side / 2, r.y + 5, side, side, 3); c.fillStyle = v === 1 ? "#6b5200" : "#ffd21f"; c.fill();
    if (v === 1) txt(c, "MUTED", cx, r.y + 5 + side / 2, 8, "#ffe680", "center", "700");
    txt(c, group.name, cx, r.y + r.h * .86, 10, "#ffd21f", "center", "700");
    return;
  }
  if (k.k === "knob" && k.v) {
    const top = r.y + 3, len = r.h * .68;
    c.fillStyle = "#07080a"; c.fillRect(cx - 2, top, 4, len);
    c.fillStyle = "#d6dae2"; c.fillRect(cx - R, top + (1 - frac(k, v)) * (len - 6), R * 2, 6);
  } else if (k.k === "knob") knobArt(c, cx, cy, R, frac(k, v));
  else if (k.k === "toggle") { rr(c, cx - R, cy - R * .7, R * 2, R * 1.4, 3); c.fillStyle = v === 1 ? "#eeaf31" : "#3a3e46"; c.fill(); }
  else if (k.k === "select") { rr(c, r.x + 3, cy - size, r.w - 6, size * 2, 3); c.fillStyle = "#06100b"; c.fill(); txt(c, (k.opts[v] ?? "").slice(0, Math.floor(r.w / size * 1.6)), cx, cy, size, "#8dffb8", "center", "500"); }
  else { rr(c, cx - R, cy - R * .6, R * 2, R * 1.2, 4); c.fillStyle = "#4a4f59"; c.fill(); }
  if (d.def.id === "hall-volume") {
    txt(c, k.name, cx, r.y + r.h * .73, size, "#aeb4be", "center", "600");
    txt(c, v === MIN_HALL_VOLUME ? (k.id === "room" ? "OFF" : "MUTE") : `${v > 0 ? "+" : ""}${v} dB`, cx, r.y + r.h * .9, size * .85, "#8dffb8", "center", "500");
    return;
  }
  const num = k.k === "knob" ? " " + Math.round(v * 100) / 100 : "";
  txt(c, (k.name + num).slice(0, Math.floor(r.w / size * 1.7)), cx, r.y + r.h - size * .7, size, "#aeb4be", "center", "600");
}

export function drawPanel(d: Dev, e: Engine, c: C, w: number, h: number) {
  if (d.def.id === "geq") {
    d.def.art!(d, e, c, w, h);
    c.fillStyle = "#292d33"; c.fillRect(148, 2, w-172, 33);
    for (const r of layout(d,w,h).slice(0,5)) control(c,d,r);
    return;
  }
  if (d.def.id === "spk" || d.def.id === "clock") { d.def.art!(d,e,c,w,h); return; }
  if (d.def.id === "dcp") { d.def.art!(d, e, c, w, h); return; }
  if (DISPLAY.includes(d.def.id) && d.def.art) {
    face(c, w, h); c.save(); c.scale(deviceDisplayWidth(d), 1); d.def.art(d, e, c, w, h, true); c.restore();
  } else {
    face(c, w, h);
    const o = head(w, h), tall = h > 400;
    const accent: Record<string,string> = {
      mx: "#42d9fb", lim: "#f05767", ms: "#8de8c8", dac: "#41adff", sg: "#fbc14d",
      "hall-volume": "#7ee4c3", pow: "#e29442", ph: "#f2d59b", tpg: "#f4a654", vmx: "#8568f8", vsc: "#60abea", dpx: "#63d9be",
    };
    const color = accent[d.def.id] ?? "#a9cbe5";
    c.fillStyle = color;
    c.fillRect(25, 3, tall ? w - 50 : 3, tall ? 3 : h - 6);
    c.save();
    c.textAlign = "left"; c.textBaseline = "alphabetic";
    c.fillStyle = "#f2f4f8"; c.font = "800 " + (tall ? 21 : 14) + "px system-ui";
    c.fillText(d.def.model, 33, tall ? 33 : h*.23+4, tall ? 145 : 99);
    c.restore();
    if (d.def.id === "mx") {
      for (const r of layout(d,w,h)) {
        if (r.y !== 60) continue;
        c.fillStyle = "#11171e"; c.fillRect(r.x+2,r.y,r.w-4,h-62);
        c.fillStyle = color; c.fillRect(r.x+3,r.y,r.w-6,3);
      }
    }
    if (d.def.stage) led(c, tall ? 188 : o.w - 14, tall ? 30 : h * .2, 5, e.pwr(d));
    const note = d.def.info?.(d, e)[0] ?? "";
    txt(c, note.slice(0, tall ? 84 : 19), tall ? 209 : 30, tall ? 30 : h * .5, tall ? 16 : 9, "#8dffb8", "left", "500");
    if (e.ctx && d.def.meters) d.def.meters(d, e).slice(0, 19).forEach((m, i) => hbar(c, tall ? w - 420 + i * 21 : 30 + i * 9, tall ? 50 : h * .7, tall ? 18 : 7, tall ? 6 : h * .18, m.gr ? -60 - m.v : m.v));
  }
  for (const r of layout(d, w, h)) control(c, d, r);
}

// Operate whatever is at canvas point (x, y). Knobs step down on their left half and up on their right.
export function press(d: Dev, e: Engine, x: number, y: number, w: number, h: number): string | null {
  const r = layout(d, w, h).find(q => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h);
  if (!r) return null;
  const k = r.c, v = d.st[k.id];
  e.ensure();
  if (k.k === "toggle") e.set(d, k.id, v ? 0 : 1);
  else if (k.k === "button") e.act(d, k.id);
  else if (k.k === "select") e.set(d, k.id, (v + 1) % k.opts.length);
  else {
    let f = d.def.id === "geq" && k.v ? .5 - (y - r.y - 28) / 52.8 : k.v ? 1 - (y - r.y - 3) / (r.h * .68) : frac(k, v) + (x > r.x + r.w / 2 ? .05 : -.05);
    f = Math.max(0, Math.min(1, f));
    let n = k.log ? k.min * Math.pow(k.max / k.min, f) : k.min + f * (k.max - k.min);
    if (k.step) { n = Math.round(n / k.step) * k.step; if (!k.v && n === v) n = v + (x > r.x + r.w / 2 ? k.step : -k.step); }
    e.set(d, k.id, Math.max(k.min, Math.min(k.max, n)));
  }
  const now = d.st[k.id];
  return `${d.def.model} · ${k.name}${k.k === "select" ? ": " + k.opts[now] : k.k === "toggle" ? (now ? ": on" : ": off") : k.k === "knob" ? ": " + Math.round(now * 100) / 100 + (k.unit ?? "") : ""}`;
}
