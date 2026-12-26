// Cosmetic fish trajectories stay inside the physical basin. Shared feeding
// state eases the orbit towards the dispenser rather than teleporting fish.
export type Pond={x:number;z:number;width:number;depth:number;feedDirection:number;water:number};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export function koiFeedingBlend(current:number,active:boolean,dt:number){
  const t=clamp(Number.isFinite(dt)?dt:0,0,.1);
  const next=clamp(current,0,1)+((active?1:0)-clamp(current,0,1))*(1-Math.exp(-1.2*t));
  return Math.abs(next-(active?1:0))<.001?Number(active):next;
}
export function koiPose(pond:Pond,index:number,seconds:number,feedBlend:number){
  const feed=clamp(feedBlend,0,1),t=Number.isFinite(seconds)?seconds:0;
  const phase=index*2.399963229728653+t*(index%2?-.48:.43)*(1+(index%3)*.09);
  const rx=(pond.width/2-.62)*( .72+.08*(index%3))*(1-.49*feed);
  const rz=(pond.depth/2-.58)*(.72+.08*((index+1)%3))*(1-.44*feed);
  const cx=pond.x+.3*Math.sin(index*3.14),cz=pond.z+pond.feedDirection*.46*feed;
  const sign=index%2?-1:1;
  return {
    x:cx+Math.cos(phase)*rx,z:cz+Math.sin(phase)*rz,
    y:pond.water-.15+.023*Math.sin(t*.83+index*1.7),
    yaw:Math.atan2(-Math.sin(phase)*rx*sign,Math.cos(phase)*rz*sign),
    tail:Math.sin(t*5.8+index*1.91)*(.25+.09*feed),
    scale:.84+.09*(index%4),
  };
}
