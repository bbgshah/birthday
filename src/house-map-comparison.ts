import type {MapRoom} from "./house-map-model.ts";

export type MapComparison="normal"|"reference"|"expanded";
// A deliberately named schematic *reference*, not a claim about a historical
// commit or an exact old architectural drawing. Retain the original bedroom,
// main mansion/core grounds, upstairs suites and underground cinema wing.
const CORE_REFERENCE_IDS=new Set([
 "grounds","foyer","kitchen","bath","westGames","eastGames","westLounge","eastLounge",
 "gallery","balcony","L1","L1-balcony","archive","L2","L3","L4","L5",
 "auditorium","AUD-N","AUD-S","speaker-gallery"
]);
export function comparisonRole(room:MapRoom):"core"|"extension"{
 return CORE_REFERENCE_IDS.has(room.id)?"core":"extension";
}
export function comparisonRooms(rooms:MapRoom[],mode:MapComparison){
 return mode==="reference"?rooms.filter(r=>comparisonRole(r)==="core"):rooms;
}
export function comparisonSummary(rooms:readonly MapRoom[]){
 const mapped=rooms.filter(r=>!r.unmapped&&(!!r.bounds||!!r.entrance));
 const core=mapped.filter(r=>comparisonRole(r)==="core").length;
 return {core,extensions:mapped.length-core,unmapped:rooms.length-mapped.length};
}
