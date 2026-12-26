// Diffuse sky transmitted by the existing panes, not a second sun or a
// fabricated caustic. All dimensions match current room/curtain geometry.
import {WELLNESS} from "./wellness-layout.ts";
import {SPA,SPA_SAUNA} from "./spa-layout.ts";
import {SUITES,UPPER} from "./layout.ts";
export const SUITE_SKY_ROOMS=SUITES;
export const SUITE_SKY_IDS=SUITE_SKY_ROOMS.map(r=>r.id);
export const SUITE_SKY_FLOOR=UPPER;
const CLAMP=(x:number,a=0,b=1)=>Math.max(a,Math.min(b,Number.isFinite(x)?x:0));
function smooth(a:number,b:number,x:number){const t=CLAMP((x-a)/(b-a));return t*t*(3-2*t);}
export function spanWeight(x:number,lo:number,hi:number){
 return smooth(lo-.04,lo+.12,x)*(1-smooth(hi-.12,hi+.04,x));
}
export type SkyPoint={x:number;y:number;z:number};
export function suiteWindowWeights(p:SkyPoint){
 const level=smooth(SUITE_SKY_FLOOR-.08,SUITE_SKY_FLOOR-.02,p.y)*(1-smooth(8.64,8.79,p.y));
 return SUITE_SKY_ROOMS.map(b=>spanWeight(p.x,b.x1,b.x2)*spanWeight(p.z,b.z1,b.z2)*level);
}
// The gathered curtain retains a covered strip. Closed textile passes a
// little scattered daylight, but opaque underlying walls don't gain it.
export const CLOSED_CURTAIN_TRANSMISSION=.075;
export function curtainSkyTransmission(clearFraction:number){
 return CLOSED_CURTAIN_TRANSMISSION+(1-CLOSED_CURTAIN_TRANSMISSION)*CLAMP(clearFraction);
}
export const SUITE_SKY_GAIN=.30;
export const SUITE_SKY_RESIDUAL=.045;
export const SUITE_SKY_MAX=.48;
export const FRONT_BORROWED_SKY=.55;
type WallSky={west:number;east:number;north:number;south:number};
export function sampleSuiteSky(p:SkyPoint,w:WallSky,side:number[],back:number[]){
 const weights=suiteWindowWeights(p),mask=weights.reduce((a,b)=>a+b,0);
 const sideValue=weights[0]*side[0]*w.west+weights[1]*side[1]*w.east+weights[2]*side[2]*w.west+weights[3]*side[3]*w.east;
 const backValue=(weights[0]*back[0]+weights[1]*back[1])*w.north+
  FRONT_BORROWED_SKY*(weights[2]*back[2]+weights[3]*back[3])*w.south;
 return {mask,fill:Math.min(mask*SUITE_SKY_MAX,mask*SUITE_SKY_RESIDUAL+SUITE_SKY_GAIN*(sideValue+backValue))};
}
export const WELLNESS_SKYLIGHT={x:WELLNESS.x,y:WELLNESS.height+.04,z:WELLNESS.z,halfWidth:1.80,
 halfDepth:(WELLNESS.z2-WELLNESS.z1-.10)/2,transmission:.82} as const;
export const SPA_PRIVACY_APERTURE={x:SPA.x,y:(.72+3.10)/2,z:SPA.z2,halfWidth:(SPA.x2-SPA.x1-.20)/2,
 halfHeight:(3.10-.72)/2,transmission:.34} as const;
export const SPA_LOUNGE_Z=SPA_SAUNA.z2;
export const SKY_RECT_GAIN=.92;
export const SPA_RECT_GAIN=.65;
export function volumeWeight(p:SkyPoint,b:{x1:number;x2:number;z1:number;z2:number;height:number}){
 const edge=Math.min(p.x-b.x1,b.x2-p.x,p.y+.28,b.height+.14-p.y,p.z-b.z1,b.z2-p.z);
 return smooth(-.16,.18,edge);
}
// Bounded angular-width product approximates a finite rectangular area.
// Relative vector points toward the visible centre of the aperture, not
// infinitely repeated wall normals. The .24 centre pull softens grazing
// illumination while a near-plane clamp avoids singularity.
export function rectangularSky(distance:number,u:number,v:number,halfU:number,halfV:number,
 facing:(vector:readonly [number,number,number])=>number,transmission:number){
 const d=Math.max(.12,distance),cu=CLAMP(u,-halfU,halfU),cv=CLAMP(v,-halfV,halfV);
 const du=u-cu,dv=v-cv,r2=d*d+du*du+dv*dv;
 const angular=halfU*halfV/Math.sqrt((halfU*halfU+r2)*(halfV*halfV+r2));
 const a=-du-.24*cu,b=-dv-.24*cv,l=Math.hypot(a,d,b);
 return CLAMP(transmission)*angular*d/Math.sqrt(r2)*(.14+.86*CLAMP(facing([a/l,d/l,b/l])));
}
export function wellnessSkylightFill(p:SkyPoint,n:SkyPoint){
 const w=WELLNESS_SKYLIGHT,m=volumeWeight(p,WELLNESS);
 const light=rectangularSky(w.y-p.y,p.x-w.x,p.z-w.z,w.halfWidth,w.halfDepth,
  ([x,y,z])=>n.x*x+n.y*y+n.z*z,w.transmission);
 return m*Math.min(.76,.09+.10*Math.max(0,n.y)+SKY_RECT_GAIN*light);
}
export function spaPrivacyFill(p:SkyPoint,n:SkyPoint){
 const a=SPA_PRIVACY_APERTURE,mask=volumeWeight(p,SPA)*smooth(SPA_LOUNGE_Z+.04,SPA_LOUNGE_Z+.25,p.z);
 const light=rectangularSky(a.z-p.z,p.x-a.x,p.y-a.y,a.halfWidth,a.halfHeight,
  ([x,z,y])=>n.x*x+n.y*y+n.z*z,a.transmission);
 return mask*(.025+SPA_RECT_GAIN*light);
}
