// The baked image probes are daylight captures. Retain reflected energy
// from lit interiors after dusk, but do not let bright daytime windows
// and sky dominate mirrors, metals or water under a dark night sky.
type ReflectionCircuit="foyer"|"westGames"|"eastGames"|"kitchen"|"bath"|"westLounge"|"eastLounge"|
  "gallery"|"L2"|"L3"|"L4"|"L5"|"grounds"|"spa"|"campus"|"conservatory"|"wellness"|"observatory"|"atelier"|"court"|"library"|"koi"|"chess"|"greenhouse"|"music"|"lift"|"screening"|"arcade"|"fitness"|"art"|"workshop"|"terrace"|"quiet"|"chef";
export function reflectionCircuit(zone:string|null,x:number,z:number):ReflectionCircuit {
  if(zone==="chef")return "chef";
  if(zone==="art"||zone==="workshop")return zone;
  if(zone==="fitness")return "fitness";
  if(zone==="arcade")return "arcade";
  if(zone==="screening")return "screening";
  if(zone==="foyer"){
    if(z<20&&(x<10.8||x>25.2)){
      const row=z< -3?0:z<11.7?1:2;
      const west=["kitchen","westGames","westLounge"] as const,east=["bath","eastGames","eastLounge"] as const;
      return (x<10.8?west:east)[row];
    }
    return "foyer";
  }
  if(zone==="spa")return "spa";
  if(zone==="campus")return "campus";
  if(zone==="quiet")return "quiet";
  if(zone==="terrace")return "terrace";
  if(zone==="elevator")return "lift";
  if(zone==="gallery"||zone==="L2"||zone==="L3"||zone==="L4"||zone==="L5"||
    zone==="conservatory"||zone==="wellness"||zone==="observatory"||zone==="atelier"||zone==="court"||zone==="library"||zone==="koi"||zone==="chess"||zone==="greenhouse"||zone==="music")return zone;
  return "grounds";
}
export function reflectionExposure(zone:string|null,dayStrength:number,powered:boolean){
  if(zone==="art"||zone==="chef")return powered?1:.16;
  if(zone==="screening")return powered?1:.16;
  if(zone==="music")return powered?1:.16;
  const t=Math.max(0,Math.min(1,((Number.isFinite(dayStrength)?dayStrength:1)-.05)/.85));
  const day=t*t*(3-2*t);
  let night=powered ? .68 : .25;
  if(zone==="grounds"||!zone)night=powered ? .33 : .14;
  else if(zone==="spa")night=powered ? .60 : .14;
  else if(zone==="campus"||zone==="terrace"||zone==="quiet")night=powered ? .45 : .15;
  else if(zone==="observatory")night=powered ? .46 : .15;
  else if(zone==="conservatory")night=powered ? .58 : .18;
  else if(zone==="wellness")night=powered ? .70 : .22;
  else if(zone==="atelier")night=powered ? .65 : .20;
  else if(zone==="workshop"||zone==="library"||zone==="chess"||zone==="arcade"||zone==="fitness")night=powered ? .66 : .19;
  else if(zone==="greenhouse")night=powered ? .57 : .18;
  else if(zone==="koi")night=powered ? .44 : .15;
  else if(zone==="court")night=powered ? .40 : .15;
  else if(zone==="gallery")night=powered ? .48 : .18;
  return night+(1-night)*day;
}
export function easeReflectionExposure(current:number,target:number,elapsed:number){
  if(!Number.isFinite(current)||!Number.isFinite(elapsed)||elapsed>2)return target;
  const next=current+(target-current)*(1-Math.exp(-5*Math.max(0,Math.min(.25,elapsed))));
  return Math.abs(next-target)<.004?target:next;
}

/** Captures are calibrated for illuminated underground fixtures, not the
 * civil clock. Keep a small residual when a branch is dark and let studio
 * ceiling and console wash follow their independent breaker feeds. */
export function interiorReflectionExposure(owner:"cinema"|"studio"|"electrical"|"lift"|"lift-cabin",primary:boolean|number,secondary=primary){
 const p=Math.max(0,Math.min(1,Number(primary))),s=Math.max(0,Math.min(1,Number(secondary)));
 if(owner==="studio")return .20+.58*p+.22*s;
 return owner==="cinema" ? .18+.82*p : .20+.80*p;
}
