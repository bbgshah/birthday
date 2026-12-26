import {sweepGround,type GroundPoint} from "./navigation-model.ts";

export type PhotoPoint=GroundPoint&{y:number};
export type PhotoCameraPose=PhotoPoint&{yaw:number;pitch:number;focal:number;exposure:number};
const clamp=(value:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,value));
const angle=(value:number)=>Math.atan2(Math.sin(value),Math.cos(value));
export const PHOTO_FOCALS=[24,35,50,70] as const;
export function photoVerticalFov(focal:number,aspect:number) {
  const filmHeight=35/Math.max(1,aspect);
  return 2*Math.atan(filmHeight/(2*clamp(focal,8,100)))*180/Math.PI;
}
export function photoFocalForFov(fov:number,aspect:number) {
  return clamp(35/Math.max(1,aspect)/(2*Math.tan(clamp(fov,1,165)*Math.PI/360)),8,100);
}

// This pose belongs only to the local photographic presentation. The
// caller supplies a read-only collision test at the player's physical floor.
export class PhotoPose {
  readonly origin:PhotoPoint;
  readonly value:PhotoCameraPose;
  private floor:number;
  private radius:number;
  constructor(anchor:PhotoPoint,yaw:number,pitch:number,focal:number,floor:number,radius=3.2){
    if(![anchor.x,anchor.y,anchor.z,yaw,pitch,focal,floor,radius].every(Number.isFinite)||radius<=0)throw Error("Invalid photo pose");
    this.floor=floor;this.radius=radius;
    this.origin={...anchor};
    this.value={...anchor,yaw:angle(yaw),pitch:clamp(pitch,-1.42,1.42),focal:clamp(focal,8,100),exposure:0};
  }
  aim(dx:number,dy:number) {
    if(!Number.isFinite(dx)||!Number.isFinite(dy))return;
    this.value.yaw=angle(this.value.yaw-dx*.0032);
    this.value.pitch=clamp(this.value.pitch-dy*.0032,-1.42,1.42);
  }
  setFocal(value:number){if(Number.isFinite(value))this.value.focal=clamp(value,8,100);}
  setExposure(value:number){if(Number.isFinite(value))this.value.exposure=clamp(value,-2,2);}
  move(forward:number,side:number,rise:number,dt:number,valid:(from:GroundPoint,to:GroundPoint)=>boolean){
    if(![forward,side,rise,dt].every(Number.isFinite)||dt<=0)return;
    const norm=Math.max(1,Math.hypot(forward,side,rise));
    const step=Math.min(dt,.06)*1.55/norm,p=this.value;
    const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw);
    const next={x:p.x+(-sin*forward+cos*side)*step,z:p.z+(-cos*forward-sin*side)*step};
    // Apply the existing swept horizontal collision rule, but do not call
    // player move/floorHeight (those mutate global room and lift state).
    const bounded=sweepGround(p,next,(x,z,from)=>
      Math.hypot(x-this.origin.x,z-this.origin.z)<=this.radius&&valid(from,{x,z}),.055);
    p.x=bounded.x;p.z=bounded.z;
    p.y=clamp(p.y+rise*step,this.floor+.65,this.floor+2.75);
  }
}
