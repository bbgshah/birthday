import type { Conn } from "./types.ts";

export type CableMode = "ok" | "level" | "none";

const analog = (signal: string) => signal === "line" || signal === "mic" || signal === "phono";

// A combo socket takes XLR or TRS plugs; every other connector only fits its own kind.
export const plugFits = (a: Conn, b: Conn) =>
  a === b || (a === "combo" && (b === "xlr" || b === "trs")) || (b === "combo" && (a === "xlr" || a === "trs"));

// Matching signals pass cleanly, two analog levels pass at the wrong level, anything else carries nothing.
export const cableMode = (out: string, input: string): CableMode =>
  out === input ? "ok" : analog(out) && analog(input) ? "level" : "none";

// Network snapshots are whole cable lists, not a sequence of plug actions.
// Validate every edge against the static port definitions before touching
// live connections. Fan-out is legal, incompatible *signal* types on a
// mechanically valid plug remain intentional "no audio" cables, but one
// input cannot have two owners and a reversed/aliased endpoint is invalid.
type SnapshotPort={key:string;def:Pick<import("./types.ts").PortDef,"dir"|"conn"|"sig"|"ch">};
export function planPatchSnapshot<P extends SnapshotPort>(values:readonly unknown[],ports:ReadonlyMap<string,P>){
 const next=new Map<string,[P,P]>(),inputs=new Set<string>();
 for(const value of values){
  if(typeof value!=="string")return;
  const parts=value.split(">");
  if(parts.length!==2)return;
  const [output,input]=parts,a=ports.get(output),b=ports.get(input);
  if(!a||!b||a.key!==output||b.key!==input||a.def.dir!=="out"||b.def.dir!=="in"||
    output.split(".")[0]===input.split(".")[0]||inputs.has(input)||
    !plugFits(a.def.conn,b.def.conn)||a.def.conn==="pcm"&&a.def.ch!==b.def.ch)return;
  inputs.add(input);next.set(value,[a,b]);
 }
 return next;
}
