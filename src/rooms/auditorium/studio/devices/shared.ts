import type { Conn, Ctl, PortDef, Sig } from "../types";
import type { Dev, Engine } from "../engine";
import { face, knobArt, led, rr, txt } from "../gfx";

// Rack port, control, and faceplate helpers.
export const I = (id: string, name: string, conn: Conn, sig: Sig, ch?: number): PortDef => ({ id, name, dir: "in", conn, sig, ch });
export const O = (id: string, name: string, conn: Conn, sig: Sig, ch?: number): PortDef => ({ id, name, dir: "out", conn, sig, ch });
export const tog = (id: string, name: string, def = 0, grp?: string): Ctl => ({ k: "toggle", id, name, def, grp });
export const sel = (id: string, name: string, opts: string[], def = 0, grp?: string): Ctl => ({ k: "select", id, name, opts, def, grp });
export const btn = (id: string, name: string, grp?: string): Ctl => ({ k: "button", id, name, grp });
export const knob = (id: string, name: string, min: number, max: number, def: number, unit = "", x: { step?: number; grp?: string; v?: boolean; log?: boolean } = {}): Ctl =>
  ({ k: "knob", id, name, min, max, def, unit, ...x });
export const range = (n: number, f: (i: number) => any) => Array.from({ length: n }, (_, i) => f(i));

export const CH8 = ["FL", "FR", "C", "LFE", "SL", "SR", "BL", "BR"];
// 7.1 source channels, plus the extra outputs of the 9.4.6 layout.
export const HT = ["TFL", "TFR", "TRL", "TRR"];
export const OUT = [...CH8, ...HT, "LFE2", "LW", "RW", "TSL", "TSR", "LFE3", "LFE4"];   // appended so older channels keep their numbers
export const PRE = ["FL", "FR", "C", "SUB", "SL", "SR", "BL", "BR", ...HT, "SUB2", "LW", "RW", "TSL", "TSR", "SUB3", "SUB4"];
export const isSub = (i: number) => i === 3 || i === 12 || i >= 17;
export const NOUT = OUT.length;
export const S = (e: Engine, p: AudioParam, v: number) => p.setTargetAtTime(v, e.ctx!.currentTime, .02);
export const power = (e: Engine, d: Dev) => (d.def.stage ? (d.st.pwr !== 1 ? "STANDBY (switch off)" : e.mains[d.def.stage] ? "ON" : "no mains: power the sequencer") : "ON");
export const cabled = (d: Dev, ids: string[]) => ids.filter(i => d.by.get(i)!.cables.length).length;

// Generic front panel for devices without custom art.
export function plain(d: Dev, e: Engine, c: CanvasRenderingContext2D, w: number, h: number, extra?: () => void) {
  face(c, w, h);
  txt(c, d.def.model, 38, h * .38, Math.min(24, 265 / d.def.model.length, h * .34), "#f2f4f8", "left", "800");
  txt(c, d.def.name, 38, h * .72, Math.max(9, Math.min(12, h * .2)), "#8b919b", "left", "500");
  if (d.def.stage) led(c, 232, h * .38, 5, e.pwr(d), "#38e07b");
  if (extra) { extra(); return; }
  const cs = d.def.ctls.filter(x => !x.grp), cw = 64, cols = Math.floor((w - 290) / cw), rows = Math.max(1, Math.floor((h - 8) / 46));
  cs.slice(0, cols * rows).forEach((k, i) => {
    const x = 270 + (i % cols) * cw + cw / 2, y = 8 + Math.floor(i / cols) * 46, v = d.st[k.id];
    if (k.k === "knob") knobArt(c, x, y + 17, 13, (v - k.min) / (k.max - k.min));
    else if (k.k === "toggle") led(c, x, y + 17, 7, v === 1, "#eeaf31");
    else if (k.k === "select") { rr(c, x - 28, y + 6, 56, 22, 3); c.fillStyle = "#06100b"; c.fill(); txt(c, k.opts[v] ?? "", x, y + 17, 10, "#8dffb8", "center", "500"); }
    else { rr(c, x - 18, y + 8, 36, 18, 4); c.fillStyle = "#3a3e46"; c.fill(); }
    txt(c, k.name.slice(0, 11), x, y + 38, 9, "#9aa0aa", "center", "600");
  });
}

export const BANDS = [20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000];
export const bandLabel = (f: number) => (f >= 1000 ? f / 1000 + "k" : String(f));
