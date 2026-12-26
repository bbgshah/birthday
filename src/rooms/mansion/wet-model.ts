export type WetSurfaceKind="stone"|"aggregate";
export function wetSurfaceResponse(kind:WetSurfaceKind,dryRoughness:number,wetness:number){
  const t=Math.max(0,Math.min(1,wetness));
  return {
    shade:1-(kind==="aggregate"?.43:.36)*t,
    roughness:dryRoughness+(Math.min(dryRoughness,kind==="aggregate"?.28:.14)-dryRoughness)*t,
  };
}
export function easeWetness(current:number,raining:boolean,dt:number){
  const target=Number(raining),speed=raining?1.7:.82;
  const next=current+(target-current)*(1-Math.exp(-Math.max(0,Math.min(.25,Number.isFinite(dt)?dt:0))*speed));
  return Math.abs(next-target)<.004?target:next;
}
