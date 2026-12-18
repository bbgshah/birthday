import type { Dev, Engine } from "./engine";

export type Conn = "xlr" | "trs" | "combo" | "rca" | "toslink" | "hdmi" | "spk" | "pcm";
export type Sig = "line" | "mic" | "phono" | "digital" | "hdmi" | "speaker";
export interface PortDef { id: string; name: string; dir: "in" | "out"; conn: Conn; sig: Sig; ch?: number }

export type Ctl =
  | { k: "toggle"; id: string; name: string; def?: number; grp?: string }
  | { k: "knob"; id: string; name: string; min: number; max: number; def: number; unit?: string; step?: number; grp?: string; v?: boolean; log?: boolean }
  | { k: "select"; id: string; name: string; opts: string[]; def?: number; grp?: string }
  | { k: "button"; id: string; name: string; grp?: string };

// A video signal travelling over HDMI. `render` refreshes `el` just before it is painted.
export interface VDesc {
  el: CanvasImageSource; w: number; h: number; render?: () => void;
  name: string; res: string; rasterHeight?: number; fit: number; br: number; ct: number; sat: number; osd: string[];
}
interface Meter { n: string; v: number; gr?: boolean }

export interface DevDef {
  id: string; model: string; name: string;
  U?: number;                       // rack units (rack devices)
  stage: 0 | 1 | 2 | 3;             // mains stage on the power sequencer; 0 = no power switch
  ports: PortDef[]; ctls: Ctl[];
  layout?: "strips" | "faders";
  anim?: boolean;                   // front panel animates (meters)
  init?(d: Dev, e: Engine): void;   // build WebAudio nodes (ports already have `node`)
  apply?(d: Dev, e: Engine, id?: string): void;
  action?(d: Dev, e: Engine, id: string): void;
  video?(d: Dev, e: Engine, port: string): VDesc | null;
  meters?(d: Dev, e: Engine): Meter[];
  info?(d: Dev, e: Engine): string[];
  art?(d: Dev, e: Engine, c: CanvasRenderingContext2D, w: number, h: number, rack?: boolean): void;
  ready?(d: Dev, e: Engine): boolean;
}
