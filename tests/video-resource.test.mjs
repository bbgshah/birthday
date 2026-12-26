import test from "node:test";
import assert from "node:assert/strict";
import {ScreenBitmapGate,boundedScreenBitmap} from "../src/rooms/mansion/screen-bitmap.ts";
import {createCanvasPool} from "../src/rooms/device-canvas-pool.ts";
import {createVideoFrameObserver} from "../src/rooms/auditorium/studio/frame-observer.ts";
import {paintVideo} from "../src/rooms/auditorium/studio/video.ts";
const turn=()=>new Promise(resolve=>setImmediate(resolve));

test("hung bitmap export retains one physical slot across source changes",async()=>{
 const gate=new ScreenBitmapGate();
 let complete,closed=0,launched=0;
 await assert.rejects(gate.export(()=>{launched++;return new Promise(resolve=>complete=resolve)},5),/timed out/);
 assert.equal(gate.pending,true);
 await assert.rejects(gate.export(()=>{launched++;return Promise.resolve({close(){}})}),/unavailable/);
 assert.equal(launched,1);
 complete({close(){closed++}});await turn();
 assert.equal(closed,1);assert.equal(gate.pending,false);
 const current={close(){closed++}};
 assert.equal(await gate.export(()=>Promise.resolve(current)),current);
 assert.equal(closed,1);
 current.close();
});

test("canceling bitmap export releases any late bitmap without a second drawing job",async()=>{
 const abort=new AbortController(),gate=new ScreenBitmapGate();
 let complete,closed=0;
 const pending=gate.export(()=>new Promise(resolve=>complete=resolve),1000,abort.signal);
 await turn();abort.abort();
 await assert.rejects(pending,/canceled/);
 assert.equal(gate.pending,true);
 complete({close:()=>closed++});await turn();
 assert.equal(closed,1);assert.equal(gate.pending,false);
 const already=new AbortController();already.abort();
 let finish,late=0;
 const physical=new Promise(resolve=>finish=resolve);
 await assert.rejects(boundedScreenBitmap(physical,1000,already.signal),/canceled/);
 finish({close:()=>late++});await turn();assert.equal(late,1);
});

test("video frame callbacks are cancellable, stale callbacks do not replace active ones",()=>{
 let next=0;const callbacks=new Map(),canceled=[];
 const observer=createVideoFrameObserver({
  requestVideoFrameCallback:callback=>{callbacks.set(++next,callback);return next},
  cancelVideoFrameCallback:id=>canceled.push(id),
 });
 observer.setActive(true);observer.setActive(true);assert.equal(next,1);
 callbacks.get(1)(0,{presentedFrames:42});assert.equal(observer.frame,42);assert.equal(next,2);
 observer.setActive(false);assert.deepEqual(canceled,[2]);assert.equal(observer.frame,-1);
 observer.setActive(true);assert.equal(next,3);
 callbacks.get(2)(0,{presentedFrames:43});assert.equal(observer.frame,-1);assert.equal(next,3);
 callbacks.get(3)(0,{presentedFrames:44});assert.equal(observer.frame,44);assert.equal(next,4);
 observer.reset();assert.deepEqual(canceled,[2,4]);assert.equal(next,5);
});

test("temporary device canvas pool bounds allocation and reuses exact sizes without sharing busy surfaces",()=>{
 let made=0;
 const pool=createCanvasPool(()=>{made++;return {width:1,height:1}},100_000,2);
 let first;
 pool.withCanvas(100,100,canvas=>{
   first=canvas;
   pool.withCanvas(100,100,other=>{
     assert.notEqual(canvas,other);
     assert.equal(pool.withCanvas(100,100,()=>true),undefined);
   });
 });
 assert.equal(made,2);
 assert.equal(pool.stats.bytes,80000);
 pool.withCanvas(100,100,canvas=>assert.equal(canvas,first));
 assert.equal(made,2);
 assert.equal(pool.withCanvas(1000,1000,()=>true),undefined);
 pool.withCanvas(150,100,()=>true);
 assert.ok(pool.stats.bytes<=100000);
 pool.trim();assert.deepEqual(pool.stats,{entries:0,bytes:0,busy:0});
});

test("invalid or underrunning decoder frames do not clear the previous image",()=>{
 const calls=[];
 const ctx={setTransform(){},fillRect(){calls.push("clear")},drawImage(){calls.push("draw");throw Error("frame expired")}};
 const v={el:{width:16,height:9,readyState:1},w:16,h:9,fit:0,br:1,ct:1,sat:1,osd:[]};
 assert.equal(paintVideo(ctx,16,9,v),false);assert.deepEqual(calls,[]);
 v.el.readyState=2;
 assert.equal(paintVideo(ctx,16,9,v),false);assert.deepEqual(calls,["draw"]);
 assert.equal(ctx.globalCompositeOperation,"source-over");
 assert.equal(ctx.filter,"none");
});
