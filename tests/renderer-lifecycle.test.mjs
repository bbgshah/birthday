import test from "node:test";
import assert from "node:assert/strict";
import { createRendererRecovery } from "../src/rooms/renderer-recovery.ts";
import { createShaderWarmup } from "../src/rooms/shader-warmup.ts";
import { createViewportTransaction } from "../src/rooms/viewport-transaction.ts";
import { attachmentBytesPerPixel, attachmentScale, estimateAttachmentBytes, rendererMemoryEstimate } from "../src/rooms/render-budget.ts";
import { createFrameMeter, createRenderBacklog } from "../src/video-render.ts";
import { createResolution } from "../src/rooms/resolution.ts";
import { createGpuTiming } from "../src/rooms/gpu-timing.ts";
import { readyForSamplerUpdate } from "../src/rooms/texture-filtering.ts";

function fixture(overrides = {}, timeout = 100) {
  const abort = new AbortController();
  const events = [];
  const state = { now: 0, visible:true, native:true };
  const candidate = {};
  const recovery = createRendererRecovery({
    now:()=>state.now, signal:abort.signal, visible:()=>state.visible, isNative:()=>state.native,
    starting:()=>events.push("start"),
    retire:async()=>{events.push("retire");},
    open:async(force)=>{events.push(force?"webgl":"native");return candidate;},
    install:()=>events.push("install"),
    discard:()=>events.push("discard"),
    failed:()=>events.push("failed"),
    ...overrides,
  },timeout);
  return {abort,events,state,recovery,candidate};
}
test("renderer replacement retires the lost device first, coalesces concurrent requests and records latency",async()=>{
  const f=fixture();
  const first=f.recovery.request("device-lost");
  assert.ok(first);
  assert.equal(f.recovery.request("draw-failed"),undefined);
  f.state.now=93;
  await first;
  assert.deepEqual(f.events,["start","retire","native","install"]);
  assert.deepEqual(f.recovery.stats,{attempts:1,restored:1,lastLatencyMs:93,lastReason:"device-lost",recovering:false});
  assert.equal(f.recovery.request("queue-stalled"),undefined);
  f.state.now=4000;
  await f.recovery.request("queue-stalled");
  assert.deepEqual(f.events.slice(-4),["start","retire","webgl","install"]);
});
test("failed candidate is discarded and retry is backoff/visibility bounded",async()=>{
  const f=fixture({install:()=>{throw Error("shader");}});
  await f.recovery.request("draw-failed");
  assert.deepEqual(f.events,["start","retire","native","discard","failed"]);
  assert.equal(f.recovery.stats.restored,0);
  f.state.now=14999; assert.equal(f.recovery.request("draw-failed"),undefined);
  f.state.now=15000; f.state.visible=false;assert.equal(f.recovery.request("device-lost"),undefined);
  f.state.visible=true;
  await f.recovery.request("device-lost");
  assert.deepEqual(f.events.slice(-5),["start","retire","webgl","discard","failed"]);
});
test("aborting replacement disposes late device instead of installing it",async()=>{
  let finish,open;
  const started=new Promise(resolve=>open=resolve);
  const f=fixture({open:()=>{open();return new Promise(resolve=>finish=resolve);}});
  const request=f.recovery.request("device-lost");
  await started;
  f.abort.abort();
  await request;
  finish({});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(f.events,["start","retire","discard"]);
  assert.equal(f.recovery.stats.restored,0);
  assert.equal(f.recovery.request("device-lost"),undefined);
});
test("late startup after timeout is discarded without blocking a future fallback",async()=>{
  let finish;
  const f=fixture({open:()=>new Promise(resolve=>finish=resolve)},5);
  await f.recovery.request("device-lost");
  assert.deepEqual(f.events,["start","retire","failed"]);
  finish({});
  await new Promise(resolve=>setImmediate(resolve));
  assert.deepEqual(f.events,["start","retire","failed","discard"]);
});
test("startup compilation is bounded and never duplicated or left with an unhandled rejected promise",async()=>{
  const warm=createShaderWarmup(5),owner={},abort=new AbortController();
  let fail,calls=0;
  const first=warm(owner,()=>{calls++;return new Promise((_,reject)=>fail=reject)},abort.signal);
  const second=warm(owner,()=>{calls++;return Promise.resolve()},abort.signal);
  assert.equal(first,second);
  assert.equal(await first,"deferred");
  fail(Error("late shader"));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls,1);
  assert.equal(await warm({},()=>Promise.reject(Error("compile")),abort.signal),"failed");
});
test("keyboard and orientation resize bursts settle once, while continuously changing viewport has bounded wait",()=>{
  const resize=createViewportTransaction();
  resize.report(400,850,2,0);assert.deepEqual(resize.take(0,true),{width:400,height:850,dpr:2});
  resize.report(400,830,2,10);resize.report(400,800,2,40);resize.report(400,760,2,60);
  assert.equal(resize.take(149),undefined);
  assert.deepEqual(resize.take(150),{width:400,height:760,dpr:2});
  for(let i=0;i<5;i++)resize.report(850,390+i,3,200+i*60);
  assert.equal(resize.take(449),undefined);
  assert.deepEqual(resize.take(450),{width:850,height:394,dpr:3});
  resize.report(850,394,3,451);assert.equal(resize.pending,false);
  resize.report(850,394,2,452);assert.equal(resize.pending,true);
  resize.report(850,394,3,453);assert.equal(resize.pending,false);
});
test("mobile attachment budget includes sample count, postFX and native texture dimension",()=>{
  const base={mobile:true,hdr:false,effects:false,advanced:false,samples:1};
  const costly={...base,hdr:true,effects:true,samples:4};
  assert.ok(attachmentBytesPerPixel(costly)>attachmentBytesPerPixel(base));
  const full=attachmentScale(844,390,3,base);
  const protectedScale=attachmentScale(844,390,3,costly);
  assert.ok(protectedScale<full);
  assert.ok(estimateAttachmentBytes(844,390,protectedScale,costly)<=88*1024*1024);
  assert.equal(attachmentScale(6000,300,2,base,1024),1024/6000);
  assert.deepEqual(rendererMemoryEstimate({texturesSize:20,attributesSize:8,indexAttributesSize:4,total:32,textures:2,renderTargets:NaN},64),
    {textureBytes:20,geometryBytes:12,trackedBytes:32,estimatedAttachmentBytes:64,textures:2,renderTargets:0});
});
test("retired render queues never accept new submissions or mutate a live replacement",async()=>{
  const fences=[];
  const old=createRenderBacklog({onSubmittedWorkDone:()=>new Promise(resolve=>fences.push(resolve))},2);
  old.submitted(0);old.submitted(16);assert.equal(old.ready,false);
  old.retire();fences[1]();await Promise.resolve();old.submitted(32);
  assert.equal(old.pending,0);assert.equal(old.ready,false);assert.equal(createRenderBacklog().ready,true);
});
test("frame timings expose CPU and submission separately from queue delay",()=>{
  const meter=createFrameMeter();
  meter.record(0);
  for(let i=1;i<=50;i++){
    meter.observePhases(4,7);
    meter.observeQueue(55);
    meter.record(i*16);
  }
  assert.equal(meter.stats.simulationMs,4);
  assert.equal(meter.stats.submissionMs,7);
  assert.equal(meter.stats.queueMs,55);
});
test("resolution preserves lower quality on recovery and only reduces on sustained queue pressure",()=>{
  const settings={q:"ultra",res:"auto",drs:1};
  const r=createResolution(settings,true);
  const initial=r.ratio(390,844,3);
  r.afterRecovery(1000);
  assert.ok(r.ratio(390,844,3)<initial);
  const desktop=createResolution(settings,false),full=desktop.ratio(1600,900,1);
  desktop.observeQueue(300,3,100,60);
  desktop.observeQueue(0,0,200,60);
  desktop.observeQueue(300,3,400,60);
  desktop.observeQueue(300,3,649,60);
  assert.equal(desktop.ratio(1600,900,1),full);
  desktop.observeQueue(300,3,650,60);
  assert.ok(desktop.ratio(1600,900,1)<full);
});
test("sampler updates only decoded positive-size images and complete same-size cube faces",()=>{
  assert.equal(readyForSamplerUpdate({width:0,height:12,complete:true}),false);
  assert.equal(readyForSamplerUpdate({width:10,height:10,naturalWidth:0,naturalHeight:0,complete:true}),false);
  assert.equal(readyForSamplerUpdate({width:10,height:10}),true);
  const faces=Array.from({length:6},()=>({width:8,height:8}));
  assert.equal(readyForSamplerUpdate(faces),true);
  faces[4].width=4;assert.equal(readyForSamplerUpdate(faces),false);
});

test("GPU timing is opt-in, single-flight, and ignores callback from a retired backend",async()=>{
 const flags=[];
 let complete,draws=0,reads=0;
 const timing=createGpuTiming({available:()=>true,tracking:v=>flags.push(v),
   resolve:()=>{reads++;return new Promise(resolve=>complete=resolve)}});
 const draw=()=>{draws++};
 timing.draw(0,false,draw);
 timing.draw(1,true,draw);
 timing.draw(2000,true,draw);
 assert.equal(reads,1);assert.equal(draws,3);
 assert.deepEqual(flags,[true,false]);
 complete(5.23);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(timing.gpuFrameMs,5.2);
 timing.draw(2001,true,draw);assert.equal(reads,2);
 timing.retire();complete(9.9);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(timing.gpuFrameMs,null);
 timing.draw(4500,true,draw);assert.equal(reads,2);
});
