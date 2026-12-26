export type WetSurfaceKind="stone"|"aggregate"|"foliage"|"turf"|"bark"|"water"|"soil"|"mulch";
const profiles={
  stone:{darken:.36,roughness:.14},
  aggregate:{darken:.43,roughness:.28},
  foliage:{darken:.19,roughness:.36},
  turf:{darken:.26,roughness:.68},
  bark:{darken:.30,roughness:.66},
  water:{darken:.04,roughness:.25},
  soil:{darken:.53,roughness:.67},
  mulch:{darken:.42,roughness:.75},
} as const;
export function wetSurfaceKind(kind:unknown):kind is WetSurfaceKind{
  return typeof kind==="string"&&Object.hasOwn(profiles,kind);
}
export function wetSurfaceResponse(kind:WetSurfaceKind,dryRoughness:number,wetness:number){
  const t=Math.max(0,Math.min(1,Number.isFinite(wetness)?wetness:0)),p=profiles[kind];
  // Thin films smooth most solids. Rain impact instead roughens the
  // open water interface and increases its micro-wave normal amplitude.
  const target=kind==="water"?Math.max(dryRoughness,p.roughness):Math.min(dryRoughness,p.roughness);
  return {shade:1-p.darken*t,roughness:dryRoughness+(target-dryRoughness)*t};
}
export function rainNormalScale(wetness:number){
  return 1+.62*Math.max(0,Math.min(1,Number.isFinite(wetness)?wetness:0));
}
export function easeWetness(current:number,raining:boolean,dt:number){
  const target=Number(raining),speed=raining?1.7:.82;
  const next=current+(target-current)*(1-Math.exp(-Math.max(0,Math.min(.25,Number.isFinite(dt)?dt:0))*speed));
  return Math.abs(next-target)<.004?target:next;
}
