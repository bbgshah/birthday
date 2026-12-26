const clamp=(n:number)=>Math.max(0,Math.min(1,Number.isFinite(n)?n:0));
// Keep the original dry distance cue. Rain reduces contrast only across
// appreciable outdoor distances, not on hands, phones or nearby walls.
export function estateFogRange(rain:number,exposure:number,morning=0){
  const mist=Math.max(clamp(rain),clamp(morning))*clamp(exposure);
  return {near:36-26*mist,far:135-70*mist};
}
export function outdoorFogZone(zone:string|null){
  return zone==="grounds"||zone==="campus"||zone==="terrace"||zone==="observatory"||zone==="court"||zone==="koi";
}
export function easeFogExposure(current:number,outside:boolean,dt:number){
  const target=Number(outside);
  const next=clamp(current)+(target-clamp(current))*(1-Math.exp(-Math.min(.25,Math.max(0,Number.isFinite(dt)?dt:0))*3.4));
  return Math.abs(next-target)<.003?target:next;
}
