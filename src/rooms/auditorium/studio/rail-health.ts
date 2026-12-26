import {rails,railTargets,railSpeeds,railState,railReduced} from "./objects.ts";
import {CHANNELS} from "./channels.ts";
type Diagnostics={mode:"idle"|"loading"|"worklet"|"stereo fallback";contextState:string;sampleAgeMs:number|null};
export type RailLink="IDLE"|"LOADING"|"LIVE"|"IDLE HOLD"|"STALE"|"SUSPENDED"|"OFFLINE"|"FALLBACK";
const fresh=2200;
export function railLink(frame:Float32Array,diagnostics:Diagnostics):RailLink{
 if(diagnostics.mode==="idle")return "IDLE";
 if(diagnostics.contextState==="closed")return "OFFLINE";
 if(diagnostics.mode==="loading")return "LOADING";
 if(diagnostics.mode==="stereo fallback")return "FALLBACK";
 if(diagnostics.contextState==="absent")return "OFFLINE";
 if(diagnostics.contextState!=="running")return "SUSPENDED";
 if((frame[railState]!==1&&frame[railState]!==2)||diagnostics.sampleAgeMs===null||!Number.isFinite(diagnostics.sampleAgeMs)||diagnostics.sampleAgeMs>fresh)return "STALE";
 if(frame[railState]===2)return "IDLE HOLD";
 return "LIVE";
}
export function railReadout(frame:Float32Array,index:number){
 const rail=rails[index];if(!rail)return;
 const axisIndex=index*3+(rail.axis==="z"?2:0),observed=frame[axisIndex],command=frame[railTargets+index],speed=frame[railSpeeds+index];
 const min=rail.base-rail.travel,max=rail.base+rail.travel,eps=.0001;
 if(![observed,command,speed].every(Number.isFinite)||observed<min-eps||observed>max+eps||command<min-eps||command>max+eps)return;
 return {index,name:CHANNELS[index],axis:rail.axis,travel:rail.travel,observed,command,
  observedOffset:observed-rail.base,commandOffset:command-rail.base,error:Math.abs(command-observed),
  speed,atStop:rail.travel>0&&(observed<=min+.002||observed>=max-.002),
  commandLimited:rail.travel>0&&(command<=min+.002||command>=max-.002)};
}
const drives=rails.filter(r=>r.travel>0).length;
export function railHealth(frame:Float32Array,diagnostics:Diagnostics){
 const link=railLink(frame,diagnostics);let moving=0,valid=0,limited=0,worst=undefined as ReturnType<typeof railReadout>;
 for(let i=0;i<rails.length;i++){
  if(!rails[i].travel)continue;
  const r=railReadout(frame,i);if(!r)continue;
  valid++;if(Math.abs(r.speed)>.015)moving++;if(r.commandLimited)limited++;
  if(!worst||r.error>worst.error)worst=r;
 }
 // Do not call cached/stale position a live observation. Idle/fallback
 // positions are the explicit native model state, never hardware telemetry.
 const known=link==="LIVE"||link==="IDLE HOLD"||link==="FALLBACK";
 return {link,valid,drives,moving:known?moving:undefined,limited:known?limited:undefined,worst:known?worst:undefined,reduced:frame[railReduced]===1};
}
export type RailHealth=ReturnType<typeof railHealth>;
declare global {interface Window {mansionRailHealth?:()=>RailHealth}}
export function signedMillimetres(v:number){return (v>=0?"+":"")+Math.round(v*1000);}
