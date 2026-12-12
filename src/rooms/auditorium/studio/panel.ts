import type { Dev, Engine, Port } from "./engine";
import { face, led, rr, txt } from "./gfx";

// Shared faceplate / rear-panel drawing used by the 3D racks and the overlay preview.
export const PXU = 59, PW = 640;   // canvas px per rack unit and per 19" width
const FRONT: Record<string, [number, number]> = { mx: [1520, 640], tt: [400, 320], mon: [640, 360], nfl: [260, 380], nfr: [260, 380], mic: [200, 200] };
const REAR: Record<string, [number, number]> = { mx: [1360, 240], tt: [360, 150], mon: [320, 130], nfl: [200, 110], nfr: [200, 110], mic: [120, 80] };
export const frontSize = (d: Dev) => { const s = FRONT[d.def.id]; return s ? { w: s[0], h: s[1] } : { w: PW, h: (d.def.U ?? 1) * PXU }; };
export const rearSize = (d: Dev) => { const s = REAR[d.def.id]; return s ? { w: s[0], h: s[1] } : frontSize(d); };

export function cableColor(p: Port) {
  const c = p.def.conn;
  return c === "xlr" || c === "combo" || c === "trs" ? "#d7ae45" : c === "rca" ? (p.def.sig === "digital" ? "#ff8a3d" : "#e9e9ee") : c === "toslink" ? "#ff4040" : c === "hdmi" ? "#4c8dff" : "#e5484d";
}
export const cableRadius = (p: Port) => (p.def.conn === "spk" ? .011 : p.def.conn === "hdmi" ? .008 : .006);

export interface Spot { x: number; y: number; r: number; cw: number; ch: number }
// Connector positions on a rear panel (canvas px). Inputs left, outputs right.
export function layoutRear(d: Dev): Map<string, Spot> {
  if (d.n._rl) return d.n._rl;
  const { w, h } = rearSize(d), m = new Map<string, Spot>(), ins = d.ports.filter(p => p.def.dir === "in"), outs = d.ports.filter(p => p.def.dir === "out");
  const mains = d.def.stage > 0 && !FRONT[d.def.id], usable = w - 44 - (mains ? 130 : 0), rows = Math.max(1, Math.floor((h - 8) / 56)), chh = Math.min(56, h - 6);
  const ci = Math.ceil(ins.length / rows), co = Math.ceil(outs.length / rows), cols = ci + co + (ci && co ? 1 : 0), cw = Math.min(54, usable / Math.max(1, cols));
  const place = (list: Port[], c0: number) => list.forEach((p, i) => {
    const col = Math.floor(i / rows), row = i % rows;
    m.set(p.def.id, { x: 22 + (c0 + col) * cw + cw / 2, y: 4 + row * chh + chh * .42, r: Math.min(cw, chh) * .27, cw, ch: chh });
  });
  place(ins, 0); place(outs, ci + (ci && co ? 1 : 0));
  d.n._rl = m; return m;
}

function connector(c: CanvasRenderingContext2D, p: Port, s: Spot, col: string | null) {
  const { x, y, r } = s, k = p.def.conn;
  c.lineWidth = 2; c.strokeStyle = "#0a0b0d";
  if (k === "hdmi") { c.beginPath(); c.moveTo(x - r * 1.2, y - r * .6); c.lineTo(x + r * 1.2, y - r * .6); c.lineTo(x + r * 1.0, y + r * .6); c.lineTo(x - r * 1.0, y + r * .6); c.closePath(); c.fillStyle = col ?? "#0e0f12"; c.fill(); c.stroke(); return; }
  if (k === "toslink") { c.fillStyle = col ?? "#0e0f12"; c.fillRect(x - r * .8, y - r * .8, r * 1.6, r * 1.6); c.strokeRect(x - r * .8, y - r * .8, r * 1.6, r * 1.6); if (!col) { c.fillStyle = "#ff3b3b"; c.fillRect(x - r * .25, y - r * .25, r * .5, r * .5); } return; }
  if (k === "spk") { for (const [dx, fc] of [[-r * .55, "#d33"], [r * .55, "#111"]] as const) { c.beginPath(); c.arc(x + dx, y, r * .5, 0, 7); c.fillStyle = col ?? fc; c.fill(); c.stroke(); } return; }
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = col ?? (k === "rca" ? "#c9ced6" : "#2a2d33"); c.fill(); c.stroke();
  if (!col) {
    c.fillStyle = "#08090b";
    if (k === "rca") { c.beginPath(); c.arc(x, y, r * .45, 0, 7); c.fill(); c.beginPath(); c.arc(x, y, r * .18, 0, 7); c.fillStyle = "#c9ced6"; c.fill(); }
    else { for (const [dx, dy] of [[-.35, -.25], [.35, -.25], [0, .4]]) { c.beginPath(); c.arc(x + dx * r, y + dy * r, r * .14, 0, 7); c.fill(); } if (k === "combo") { c.beginPath(); c.arc(x, y - r * .05, r * .2, 0, 7); c.fill(); } }
  }
}

export function drawRear(d: Dev, e: Engine, c: CanvasRenderingContext2D, w: number, h: number) {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#2a2d33"); g.addColorStop(1, "#1a1c20"); c.fillStyle = g; c.fillRect(0, 0, w, h);
  c.fillStyle = "#101114"; c.fillRect(0, 0, 18, h); c.fillRect(w - 18, 0, 18, h);
  const spots = layoutRear(d), lab = Math.max(7, Math.min(10, h / 9));
  for (const p of d.ports) {
    const s = spots.get(p.def.id)!, cb = p.cables[0];
    connector(c, p, s, cb ? (cb.mode === "ok" ? cableColor(p) : "#ff5a5a") : null);
    const nm = p.def.name.replace(/^(HDMI |XLR |RCA |PRE |7\.1 |STEREO |ANALOG |SPEAKER |→ )/, "").replace(" IN", "").replace(" OUT", "");
    txt(c, nm.slice(0, 8), s.x, s.y + s.ch * .38, lab, p.def.dir === "in" ? "#8fd0ff" : "#ffcf8f", "center", "600");
  }
  if (d.def.stage > 0 && !FRONT[d.def.id]) {
    const x = w - 120, y = h / 2; c.fillStyle = "#0b0c0e"; rr(c, x - 24, y - 14, 48, 28, 4); c.fill(); c.fillStyle = "#c9ced6"; for (const dx of [-10, 10]) c.fillRect(x + dx - 2, y - 7, 4, 10); c.fillRect(x - 2, y + 2, 4, 6);
    c.strokeStyle = "#111"; c.lineWidth = 7; c.beginPath(); c.moveTo(x + 24, y); c.lineTo(w - 20, y); c.stroke();
    txt(c, "MAINS", x, y + 24 > h - 6 ? h - 6 : y + 24, 8, "#8b919b", "center"); txt(c, `STAGE ${d.def.stage}`, x, 10, 8, "#8b919b", "center");
  }
  txt(c, d.def.model, w / 2, h - 5, 8, "#4b5058", "center");
}

export function drawFront(d: Dev, e: Engine, c: CanvasRenderingContext2D, w: number, h: number) {
  if (d.def.art) { d.def.art(d, e, c, w, h); return; }
  face(c, w, h); txt(c, d.def.model, 38, h * .5, 24, "#f2f4f8", "left", "800"); led(c, 200, h * .5, 5, e.pwr(d));
}
