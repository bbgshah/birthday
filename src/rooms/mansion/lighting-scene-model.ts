// Shared cinema preset targets, expressed as linear emitted/baked energy.
// Physical breaker state and upstream supply are intentionally independent.
export const LIGHTING_DIMMERS=["auditorium","hallPendant","studioCeiling","studioStrip"] as const;
export type LightingDimmer=typeof LIGHTING_DIMMERS[number];
export type LightingVector=[number,number,number,number];
export const LIGHTING_SCENES={
 entry:{label:"Entry",levels:[.92,.76,.76,.90],duration:1400},
 preShow:{label:"Pre-show",levels:[.38,.22,.48,.76],duration:3600},
 film:{label:"Film",levels:[.070,0,.12,.52],duration:4600},
 intermission:{label:"Intermission",levels:[.60,.34,.62,.86],duration:2500},
 exit:{label:"Exit",levels:[1,1,.88,1],duration:2400},
 studioWork:{label:"Studio work",levels:[.21,.06,1,1],duration:1400},
} as const satisfies Record<string,{label:string;levels:readonly [number,number,number,number];duration:number}>;
export type LightingSceneId=keyof typeof LIGHTING_SCENES;
export type LightingSceneLabel=LightingSceneId|"custom";
export type LightingRequest=[string,LightingSceneId|"manual"];
/** Flat wire arrays are atomic in party revisions; a sparse nested patch
 * cannot combine the start of one fade with the target of another. */
export type LightingPhase=[string,LightingSceneLabel,...LightingVector,...LightingVector,number,number];
const unit=(v:unknown):v is number=>typeof v==="number"&&Number.isFinite(v)&&v>=0&&v<=1;
const token=(v:unknown):v is string=>typeof v==="string"&&v.length>0&&v.length<=80&&/^[\w-]+$/.test(v);
export function isLightingScene(v:unknown):v is LightingSceneId{return typeof v==="string"&&Object.hasOwn(LIGHTING_SCENES,v);}
export function validLightingRequest(v:unknown):v is LightingRequest{
 return Array.isArray(v)&&v.length===2&&token(v[0])&&(v[1]==="manual"||isLightingScene(v[1]));
}
export function validLightingPhase(v:unknown):v is LightingPhase{
 if(!(Array.isArray(v)&&v.length===12&&token(v[0])&&(v[1]==="custom"||isLightingScene(v[1]))&&v.slice(2,10).every(unit)))return false;
 const [elapsed,duration]=v.slice(10);return typeof elapsed==="number"&&Number.isFinite(elapsed)&&elapsed>=0&&typeof duration==="number"&&Number.isFinite(duration)&&duration>=0&&duration<=8000&&elapsed<=duration;
}
export const sameLightingWire=(a:readonly unknown[],b:readonly unknown[])=>a.length===b.length&&a.every((v,i)=>v===b[i]);
/** The host alone authors phase. Guests can request a named scene and
 * independently toggle real breakers; never submit a private phase. */
export function lightingSceneGuestPatch(delta:Record<string,unknown>){
 const result={...delta};delete result.lightingPhase;
 if(result.lightingRequest!==undefined&&(!validLightingRequest(result.lightingRequest)||result.lightingRequest[1]==="manual"))delete result.lightingRequest;
 return result;
}
const ease=(t:number)=>t*t*(3-2*t);
const initial=():LightingVector=>[1,1,1,1];
export class LightingSceneModel{
 private request:LightingRequest=["initial","manual"];
 private label:LightingSceneLabel="custom";
 private from=initial();private to=initial();private values=initial();
 private elapsed=0;private duration=0;private last=NaN;
 get active(){return this.label;}
 get fading(){return this.elapsed<this.duration;}
 factor(key:LightingDimmer,reduced=false){const i=LIGHTING_DIMMERS.indexOf(key);return (reduced?this.to:this.values)[i];}
 target(key:LightingDimmer){return this.to[LIGHTING_DIMMERS.indexOf(key)];}
 requestWire():LightingRequest{return [...this.request];}
 phaseWire():LightingPhase{return [this.request[0],this.label,...this.from,...this.to,this.elapsed,this.duration];}
 private recompute(){
  const t=this.duration?ease(Math.min(1,this.elapsed/this.duration)):1;
  for(let i=0;i<4;i++)this.values[i]=this.from[i]+(this.to[i]-this.from[i])*t;
 }
 advance(now:number){
  if(!Number.isFinite(now))return false;
  const dt=Number.isFinite(this.last)?Math.max(0,now-this.last):0;this.last=Number.isFinite(this.last)?Math.max(now,this.last):now;
  if(!this.fading||dt===0)return false;
  this.elapsed=Math.min(this.duration,this.elapsed+dt);this.recompute();return true;
 }
 begin(request:LightingRequest,now:number){
  if(!validLightingRequest(request)||!isLightingScene(request[1]))return false;
  this.advance(now);const preset=LIGHTING_SCENES[request[1]];
  this.request=[...request];this.label=request[1];
  for(let i=0;i<4;i++){this.from[i]=this.values[i];this.to[i]=preset.levels[i];}
  this.elapsed=0;this.duration=preset.duration;this.last=now;this.recompute();return true;
 }
 /** Manual breaker actions override only their linked dimmer(s), exactly
  * and instantly. Other branches continue the currently requested fade. */
 manual(key:LightingDimmer,now:number){
  this.advance(now);const i=LIGHTING_DIMMERS.indexOf(key);
  if(i<0)return false;
  let changed=this.from[i]!==1||this.to[i]!==1||this.values[i]!==1;
  this.from[i]=this.to[i]=this.values[i]=1;
  if(key==="auditorium"){
   changed=changed||this.from[1]!==1||this.to[1]!==1||this.values[1]!==1;
   this.from[1]=this.to[1]=this.values[1]=1;
  }
  if(this.label!=="custom"){changed=true;this.label="custom";}
  return changed;
 }
 sync(request:LightingRequest,phase:LightingPhase,now:number){
  if(!validLightingRequest(request)||!validLightingPhase(phase)||phase[0]!==request[0]||phase[1]!=="custom"&&phase[1]!==request[1])return false;
  this.advance(now);
  const sameToken=this.request[0]===request[0],same=sameToken&&this.label===phase[1]&&this.duration===phase[11]&&
   this.from.every((v,i)=>v===phase[i+2])&&this.to.every((v,i)=>v===phase[i+6]);
  if(same){
   // Jitter or delayed authoritative progress must never rewind a smooth
   // local fade. A settled host phase always settles the follower.
   if(phase[10]<=this.elapsed||phase[10]<phase[11]&&phase[10]-this.elapsed<85)return false;
   this.elapsed=phase[10];this.last=now;this.recompute();return true;
  }
  const elapsed=sameToken&&phase[1]==="custom"&&this.duration===phase[11]?Math.max(this.elapsed,phase[10]):phase[10];
  this.request=[...request];this.label=phase[1];
  for(let i=0;i<4;i++){this.from[i]=phase[i+2] as number;this.to[i]=phase[i+6] as number;}
  this.elapsed=elapsed;this.duration=phase[11];this.last=now;this.recompute();return true;
 }
}
