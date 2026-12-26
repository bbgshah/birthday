import {tryMediaSeek} from "./drive-buffer.ts";
export const HOST_HEARTBEAT_TIMEOUT_MS=4500;
export function freshHostHeartbeat(sample:{at:number}|null,now:number){
 return !!sample&&Number.isFinite(sample.at)&&Number.isFinite(now)&&now>=sample.at&&now-sample.at<HOST_HEARTBEAT_TIMEOUT_MS;
}
type Media=Pick<HTMLMediaElement,"error"|"src"|"readyState"|"seeking"|"currentTime"|"duration"|"pause"|"load">;
// Retry only a selected streaming Drive source, never a local file, a
// different ID, a cached blob, or a permanent unsupported-decoder error.
// A restore target survives load() resetting currentTime to zero. The
// caller owns playback intent and must release the group readiness gate.
export function driveNetworkRecovery(){
 let key="",position:number|undefined,attempts=0,nextAt=0,stableSince=-1,lastLoad=-Infinity,failed=false;
 const delays=[750,2000,6000];
 function reset(next=""){key=next;position=undefined;attempts=0;nextAt=0;stableSince=-1;lastLoad=-Infinity;failed=false;}
 function tick(v:Media,id:string,desired:number,now:number,allowed:boolean){
  if(id!==key)reset(id);
  if(!Number.isFinite(now)||!Number.isFinite(desired))return false;
  const isStream=!!v.src&&!v.src.startsWith("blob:")&&!v.src.startsWith("data:");
  const hung=position!==undefined&&!v.error&&v.readyState<1&&now-lastLoad>=15000;
  if((v.error?.code===2||hung)&&isStream){
   stableSince=-1;
   if(position===undefined){position=Math.max(0,desired);nextAt=now+delays[Math.min(attempts,delays.length-1)];}
   if(allowed&&attempts<delays.length&&now>=nextAt){
    attempts++;nextAt=now+delays[Math.min(attempts,delays.length-1)];lastLoad=now;failed=false;
    try{v.pause();v.load();}catch{/* remain held; bounded retry on next tick */}
   }else if(attempts>=delays.length&&now>=nextAt)failed=true;
   return true;
  }
  if(position!==undefined){
   // A permanent decoder failure is not a network reload opportunity.
   if(v.error&&v.error.code!==2){position=undefined;return false;}
   if(!v.src||v.seeking||v.readyState<1)return true;
   if(Number.isFinite(v.duration)&&v.duration>0)position=Math.min(position,v.duration);
   if(Math.abs(v.currentTime-position)>.06){tryMediaSeek(v,position);return true;}
   if(v.readyState<2)return true;
   position=undefined;failed=false;stableSince=now;return false;
  }
  if(!v.error&&v.readyState>=2){if(stableSince<0)stableSince=now;if(now-stableSince>=10000)attempts=0;}
  else stableSince=-1;
  return false;
 }
 return {tick,reset,restart(now:number){attempts=0;nextAt=now;stableSince=-1;lastLoad=now-15000;failed=false;},active:()=>position!==undefined,position:()=>position,attempts:()=>attempts,exhausted:()=>position!==undefined&&failed};
}
// Gate a pending asynchronous play request to its current source/round.
// New holds, explicit pause, teardown and expiry invalidate old completion.
export function resumeGate(){
 let generation=0,pending:{token:number;at:number}|undefined;
 function invalidate(){generation++;pending=undefined;}
 function begin(now:number){if(pending)return;const token=++generation;pending={token,at:now};return token;}
 function finish(token:number){if(pending?.token!==token)return false;pending=undefined;return true;}
 return {invalidate,begin,finish,pending:()=>!!pending,expired:(now:number)=>!!pending&&now-pending.at>=5000};
}

// A permission gesture must never become a shared Play command. Probe
// only the current media muted, with a bounded lifetime and fixed time.
type ProbeJob={video:HTMLVideoElement;position:number;muted:boolean;source:string;timer:ReturnType<typeof setTimeout>|undefined;stopping:boolean};
export function permissionProbe(){
 let active:ProbeJob|undefined;
 function stop(){
  const job=active;if(!job||job.stopping)return;job.stopping=true;clearTimeout(job.timer);
  const v=job.video;
  if(v.src===job.source){
   try{v.pause();}catch{}
   if(Math.abs(v.currentTime-job.position)>.01)tryMediaSeek(v,job.position);
  }
  try{v.muted=job.muted;}catch{}
  active=undefined;
 }
 function start(v:HTMLVideoElement,rejected:()=>void){
  if(active)return false;
  const job:ProbeJob=active={video:v,position:v.currentTime,muted:v.muted,source:v.src,timer:undefined,stopping:false};
  try{
   v.muted=true;
   job.timer=setTimeout(()=>{if(active===job){stop();rejected();}},1500);
   void Promise.resolve(v.play()).then(()=>{if(active===job)stop();},()=>{if(active===job){stop();rejected();}});
  }catch{stop();rejected();}
  return true;
 }
 return {start,stop,active:()=>!!active,position:()=>active?.position};
}
