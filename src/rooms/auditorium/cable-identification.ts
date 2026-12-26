import {Vector3} from "three";

// Seven visually distinct sleeve colors with an ordered two-band ID. The
// same pair is placed near both cable terminations; channel index stays
// authoritative and no signal routing depends on the sleeve.
const palette=[0xe4be50,0x53afd2,0xec784b,0x7bc18e,0xc49be0,0xd7dce1,0xc86f84] as const;
export function cableSleeveColors(channel:number){
 if(!Number.isInteger(channel)||channel<0||channel>=42)throw Error("Invalid auditorium channel");
 return [palette[Math.floor(channel/7)],palette[channel%7]] as const;
}
/** Sample a small metric distance from either end of a flexible cable,
 * independent of its segmentation, length or motion. */
export function cableSleevePose(points:readonly Vector3[],distance:number,reverse:boolean,position:Vector3,tangent:Vector3){
 const end=points.length-1;
 let remaining=Math.max(0,distance);
 for(let k=0;k<end;k++){
  const a=points[reverse?end-k:k],b=points[reverse?end-k-1:k+1];
  tangent.subVectors(b,a);const length=tangent.length();
  if(length<=1e-7)continue;
  tangent.divideScalar(length);
  if(remaining<=length||k===end-1){
   position.copy(a).addScaledVector(tangent,Math.min(remaining,length));
   return true;
  }
  remaining-=length;
 }
 return false;
}
