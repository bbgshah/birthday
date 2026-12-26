import {LIFT} from "./basement.ts";

type V3=[number,number,number];
export const LIFT_CABIN_HEIGHT=2.85;
export const LIFT_LEAF={half:LIFT.opening/2,overlap:.035,seam:.003};
export const LIFT_CABIN_CAPTURE:V3=[LIFT.center,1.55,(LIFT.z1+LIFT.z2)/2];
const min:V3=[LIFT.x1-.025,-.08,LIFT.z1-.025];
const max:V3=[LIFT.x2+.025,LIFT_CABIN_HEIGHT+.08,LIFT.z2+.025];
export const LIFT_CABIN_PROXY={min,max,capture:LIFT_CABIN_CAPTURE,strength:.96};
/** Same physical sash placement used by native elevator and offline clone. */
export function liftLeafPlacement(side:number,fraction:number){
 const {half,overlap,seam}=LIFT_LEAF;
 const edge=seam+(half-seam)*fraction;
 return {x:LIFT.center+side*(half+overlap+edge)/2,scaleX:(half+overlap-edge)/(half+overlap-seam),visible:fraction<1};
}
const openness=(front:number,rear:number)=>Number.isFinite(front)&&Number.isFinite(rear)?Math.max(0,Math.min(1,Math.max(front,rear))):1;
/** Hold the floor capture while an actual door is open. Small hysteresis
 * avoids switching repeatedly when a gate closes/reopens at a threshold. */
export function chooseLiftCabinCapture(previous:boolean,inside:boolean,front:number,rear:number){
 return inside&&openness(front,rear)<=(previous ? .32 : .14);
}
/** Fade the closed-box correction continuously before a wide doorway exposes
 * a different landing. The texture switches only at the hysteresis boundary. */
export function liftCabinProjectionWeight(front:number,rear:number){
 const t=Math.max(0,Math.min(1,(openness(front,rear)-.02)/.30));
 return 1-t*t*(3-2*t);
}
export function liftCabinProxyAt(offset:V3,strength=1){
 const add=(v:V3):V3=>[v[0]+offset[0],v[1]+offset[1],v[2]+offset[2]];
 return {min:add(min),max:add(max),capture:add(LIFT_CABIN_CAPTURE),strength:LIFT_CABIN_PROXY.strength*Math.max(0,Math.min(1,strength))};
}
/** Both desired rows plus displayed estate fallback fit the existing LRU. */
export function liftCabinHDProtection<T extends string>(displayed:T,destination:T,cabin:T):T[]{
 return [...new Set([displayed,destination,cabin])];
}
