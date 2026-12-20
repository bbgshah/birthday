import type { Conn } from "./types.ts";

export type CableMode = "ok" | "level" | "none";

const analog = (signal: string) => signal === "line" || signal === "mic" || signal === "phono";

// A combo socket takes XLR or TRS plugs; every other connector only fits its own kind.
export const plugFits = (a: Conn, b: Conn) =>
  a === b || (a === "combo" && (b === "xlr" || b === "trs")) || (b === "combo" && (a === "xlr" || a === "trs"));

// Matching signals pass cleanly, two analog levels pass at the wrong level, anything else carries nothing.
export const cableMode = (out: string, input: string): CableMode =>
  out === input ? "ok" : analog(out) && analog(input) ? "level" : "none";
