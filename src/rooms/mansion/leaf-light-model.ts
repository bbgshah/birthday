// A thin-leaf transmission approximation: the strongest green-gold
// scatter appears when the sun is behind the visible leaf. The normal
// direct and indirect lighting remains supplied by the ordinary PBR.
export const LEAF_BACKSCATTER={back:.22,grazing:.055,tint:[1.05,1.20,.62]} as const;
const clamp=(x:number)=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
export function leafDaylightStrength(strength:number){
  const t=clamp((strength-.08)/.64);
  return clamp(strength/1.12)*t*t*(3-2*t);
}
export function leafTransmission(dot:number,strength:number){
  const d=Math.max(-1,Math.min(1,Number.isFinite(dot)?dot:0)),back=Math.max(0,-d);
  return leafDaylightStrength(strength)*(LEAF_BACKSCATTER.back*back*back+LEAF_BACKSCATTER.grazing*(1-Math.abs(d)));
}
