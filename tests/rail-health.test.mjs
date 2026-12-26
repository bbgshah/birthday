import test from "node:test";
import assert from "node:assert/strict";
import {rails,coords,meters,dots,objectEnd,railTargets,railSpeeds,railState,railClock,railReduced,frameSize,initializeRailFrame} from "../src/rooms/auditorium/studio/objects.ts";
import {railReadout,railHealth,railLink,signedMillimetres} from "../src/rooms/auditorium/studio/rail-health.ts";
const diag={mode:"worklet",contextState:"running",sampleAgeMs:12};
test("Diagnostic tail retains the exact old coordinate/peak/object offsets and all fixed/rail identities",()=>{
 assert.equal(meters,126);assert.equal(dots,168);assert.equal(objectEnd,360);assert.equal(railTargets,360);assert.equal(frameSize,447);
 assert.equal(rails.filter(r=>r.travel).length,33);
 const f=new Float32Array(frameSize);initializeRailFrame(f);
 assert.deepEqual(f.slice(0,meters),coords());
 for(let i=0;i<42;i++){const r=railReadout(f,i);assert.ok(r);assert.ok(r.error<.0001);assert.equal(r.speed,0);}
 assert.equal(railHealth(f,diag).link,"STALE");assert.equal(railHealth(f,diag).moving,undefined);
 f[railState]=1;assert.equal(railHealth(f,diag).link,"LIVE");assert.equal(railHealth(f,diag).moving,0);
});
test("Signed model setpoint and observed error stay bounded; endpoints and invalid samples are explicit",()=>{
 const f=new Float32Array(frameSize);initializeRailFrame(f);f[railState]=1;
 const i=rails.findIndex(r=>r.travel>0),r=rails[i],k=i*3+(r.axis==="z"?2:0);
 f[railTargets+i]=r.base+r.travel;f[k]=r.base-r.travel;f[railSpeeds+i]=.2;
 const d=railReadout(f,i);assert.ok(d.atStop&&d.commandLimited);assert.ok(Math.abs(d.error-2*r.travel)<.00001);
 assert.equal(Math.round(d.commandOffset*1000),Math.round(r.travel*1000));assert.equal(signedMillimetres(0),"+0");
 const health=railHealth(f,diag);assert.equal(health.worst.index,i);assert.equal(health.moving,1);assert.equal(health.limited,1);
 f[railTargets+i]=r.base+r.travel+2;assert.equal(railReadout(f,i),undefined);assert.equal(railHealth(f,diag).valid,32);
 f[railTargets+i]=NaN;assert.equal(railReadout(f,i),undefined);
});
test("Audio-clock link status distinguishes active, sleeping, stale, suspended and explicit fallback",()=>{
 const f=new Float32Array(frameSize);initializeRailFrame(f);f[railState]=1;
 assert.equal(railLink(f,diag),"LIVE");assert.equal(railLink(f,{...diag,sampleAgeMs:2500}),"STALE");
 assert.equal(railHealth(f,{...diag,sampleAgeMs:2500}).worst,undefined);
 f[railState]=2;assert.equal(railLink(f,diag),"IDLE HOLD");
 assert.equal(railLink(f,{...diag,sampleAgeMs:2500}),"STALE");
 assert.equal(railLink(f,{...diag,contextState:"suspended"}),"SUSPENDED");
 assert.equal(railLink(f,{...diag,contextState:"closed"}),"OFFLINE");
 assert.equal(railLink(f,{...diag,mode:"stereo fallback"}),"FALLBACK");
 assert.equal(railLink(f,{...diag,mode:"loading"}),"LOADING");
 assert.equal(railLink(f,{...diag,mode:"idle"}),"IDLE");
});
test("Real worklet publishes actual commanded rail offsets and observed displacement speeds, bounded normal/reduced motion",async()=>{
 let Renderer;globalThis.sampleRate=48000;
 globalThis.AudioWorkletProcessor=class{constructor(){this.port={postMessage:(f)=>{this.previous=this.record;this.record=Float32Array.from(f);this.publishes=(this.publishes??0)+1;}};}};
 globalThis.registerProcessor=(_,r)=>{Renderer=r;};
 try{
  await import("../src/rooms/auditorium/studio/object-worklet.ts");
  for(const phone of [false,true]){
   const r=new Renderer({processorOptions:{phone}});
   const target=rails.findIndex(q=>q.travel>0),base=rails[target],k=target*3+(base.axis==="z"?2:0);
   const before=r.frame[k];
   const object={x:base.home.x,y:base.home.y,z:base.home.z,size:0,stream:new Float32Array(48000).fill(.1)};
   object[base.axis]+=base.travel*4;
   r.port.onmessage({data:object});
   r.port.onmessage({data:{enabled:true,soft:false}});
   const zero=[new Float32Array(128),new Float32Array(128)],out=Array.from({length:3},()=>Array.from({length:14},()=>new Float32Array(128)));
   for(let n=0;n<16;n++)r.process([zero],out);
   assert.ok(r.record[railTargets+target]>before+.001);assert.ok(r.record[k]>before);
   assert.ok(Math.abs(r.record[railSpeeds+target]-(r.record[k]-r.previous[k])*r.hz)<.00001);
   for(let j=0;j<400;j++){r.tick();for(let i=0;i<42;i++){const a=railReadout(r.record,i);assert.ok(a);assert.ok(Math.abs(a.speed)<=1.151);}}
   // Reset momentum, exercise reduced rate from stationary.
   r.velocity.fill(0);r.port.onmessage({data:{enabled:true,soft:true}});
   for(let j=0;j<100;j++){r.tick();for(let i=0;i<42;i++)assert.ok(Math.abs(r.record[railSpeeds+i])<=.221);}
   assert.equal(r.record[railReduced],1);assert.equal(r.record[railState],1);
  }
 }finally{delete globalThis.sampleRate;delete globalThis.AudioWorkletProcessor;delete globalThis.registerProcessor;}
});
test("Worklet sleeping publishes held model speed zero and bounded 1 Hz heartbeat rather than stale fake peaks",async()=>{
 // Worklet module was loaded by the prior test; capture a new constructor
 // without transmuting its real math by importing an isolated URL.
 let Renderer;globalThis.sampleRate=48000;
 globalThis.AudioWorkletProcessor=class{constructor(){this.port={postMessage:f=>{this.record=Float32Array.from(f);this.publishes=(this.publishes??0)+1;}};}};
 globalThis.registerProcessor=(_,r)=>{Renderer=r;};
 try{
  await import("../src/rooms/auditorium/studio/object-worklet.ts?sleep-test");
  const r=new Renderer({processorOptions:{phone:true}}),silence=[new Float32Array(128),new Float32Array(128)],out=Array.from({length:3},()=>Array.from({length:14},()=>new Float32Array(128)));
  r.silent=480000;r.frame[meters]=.8;r.frame[railSpeeds+5]=.5;
  r.process([silence],out);assert.equal(r.record[railState],2);assert.equal(r.record[railSpeeds+5],0);assert.equal(r.record[meters],0);
  assert.equal(r.publishes,1);
  for(let n=0;n<374;n++)r.process([silence],out);assert.equal(r.publishes,1);
  r.process([silence],out);assert.equal(r.publishes,2);assert.ok(r.record[railClock]>1);
 }finally{delete globalThis.sampleRate;delete globalThis.AudioWorkletProcessor;delete globalThis.registerProcessor;}
});
