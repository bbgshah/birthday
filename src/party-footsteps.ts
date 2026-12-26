import {quietDeckSurface} from "./rooms/mansion/quiet-garden-layout.ts";
import {groundFootstep,type FootstepMaterial} from "./audio-model.ts";
import {estateZone,within} from "./rooms/mansion/layout.ts";
import {BASEMENT_Y,cinemaLocal,LIFT} from "./rooms/mansion/basement.ts";
import {AUDITORIUM,TIER_Y} from "./rooms/auditorium/layout.ts";
import {archiveSurface,inLegacyRoom} from "./rooms/mansion/legacy-room/layout.ts";
type Point={x:number;y:number;z:number};
type Step={position:Point;gain:number;distance:number;material:FootstepMaterial};
export function remoteSurface(p:Point):FootstepMaterial{
  if(within(LIFT,p.x,p.z))return "steel";
  if(p.y<=BASEMENT_Y+TIER_Y+.3){
    const q=cinemaLocal(p);
    return within(AUDITORIUM,q.x,q.z,-.1)?"rug":"steel";
  }
  if(Math.abs(p.y)<.45&&archiveSurface(p.x,p.z))return inLegacyRoom(p.x,p.z)?"wood":"tile";
  const zone=estateZone(p.x,p.z,p.y);
  if(zone==="quiet")return quietDeckSurface(p.x,p.z);
  if(zone==="grounds"||zone==="campus")return groundFootstep(p.x,p.z);
  if(zone==="screening")return "rug";
  return ["gallery","foyer","conservatory","wellness","observatory","atelier","court","library","koi","chess","greenhouse","spa","fitness","arcade","reception","art","workshop","terrace","chef"].includes(zone??"")?"tile":"wood";
}
export class RemoteFootsteps {
  private last:Point|null=null;
  private travel=0;
  private cooldown=0;
  private side=1;
  private quiet=0;
  reset(){this.last=null;this.travel=0;this.cooldown=0;this.quiet=.55;}
  sample(p:Point,yaw:number,listener:Point,dt:number,walking:boolean):Step|null{
    if(!Number.isFinite(dt)||dt<=0||dt>.18){this.reset();return null;}
    const old=this.last;this.last={...p};
    if(this.quiet>0){this.quiet-=Math.min(.1,dt);return null;}
    if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||!Number.isFinite(p.z)||!Number.isFinite(yaw)||!Number.isFinite(listener.x)||!Number.isFinite(listener.y)||!Number.isFinite(listener.z)){this.reset();return null;}
    const dist=Math.hypot(p.x-listener.x,p.y+1.6-listener.y,p.z-listener.z);
    if(!walking||!old||dist>12||Math.abs(p.y+1.6-listener.y)>2.8){
      this.travel=0;this.cooldown=0;return null;
    }
    const horizontal=Math.hypot(p.x-old.x,p.z-old.z);
    const speed=horizontal/dt;
    if(!Number.isFinite(speed)||speed>6.5||Math.abs(p.y-old.y)>.55){this.reset();return null;}
    this.cooldown=Math.max(0,this.cooldown-dt);
    if(speed<.32){this.travel=0;return null;}
    this.travel+=horizontal;
    if(this.travel<.60||this.cooldown>0)return null;
    this.travel=Math.min(.30,this.travel-.60);this.cooldown=.22;this.side=-this.side;
    const position={x:p.x+Math.cos(yaw)*this.side*.17,y:p.y+.035,z:p.z-Math.sin(yaw)*this.side*.17};
    return {position,gain:Math.min(.76,.38+speed*.15)*(1-.50*Math.min(1,dist/12)),distance:dist,material:remoteSurface(p)};
  }
}
// A sudden network correction or a pose after silence must not synthesize a
// sprint. Rendering may still interpolate the avatar normally.
export function remotePoseJump(a:Point,b:Point){
 return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)>1.8;
}
export function pickRemoteSteps(steps:Step[],limit=2){return steps.sort((a,b)=>a.distance-b.distance).slice(0,Math.max(0,Math.min(2,limit)));}
