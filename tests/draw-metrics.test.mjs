import test from "node:test";import assert from "node:assert/strict";
import {createDrawMetrics} from "../src/rooms/draw-metrics.ts";
const fixture=()=>{
 const info={frame:1,render:{calls:0,frameCalls:0,drawCalls:0,triangles:0},autoReset:true};
 const meter=createDrawMetrics(info);
 function draw(drawCalls,triangles){
  info.render.calls++;info.render.frameCalls++;info.render.drawCalls+=drawCalls;info.render.triangles+=triangles;
 }
 function reset(){info.frame++;info.render.frameCalls=info.render.drawCalls=info.render.triangles=0;}
 return {info,meter,draw,reset};
};
test("Last submitted room counts survive RAF resets, unrelated warmup work and idle polling without modifying raw counters",()=>{
 const f=fixture();
 assert.deepEqual(f.meter.read(),{drawSerial:0,drawCalls:null,triangles:null,renderInvocations:null,drawMode:null});
 f.draw(3,45); // warmup in same RAF
 f.meter.draw(()=>{f.draw(10,900);f.draw(2,2);},()=>"contact");
 assert.deepEqual(f.meter.read(),{drawSerial:1,drawCalls:12,triangles:902,renderInvocations:2,drawMode:"contact"});
 assert.equal(f.info.render.drawCalls,15);assert.equal(f.info.autoReset,true);
 f.reset();f.draw(5,800);
 assert.equal(f.meter.read().drawCalls,12);
 assert.equal(f.meter.read().drawSerial,1);
 f.meter.draw(()=>f.draw(7,420),()=>"off");
 assert.deepEqual(f.meter.read(),{drawSerial:2,drawCalls:7,triangles:420,renderInvocations:1,drawMode:"off"});
});
test("Unavailable counts are null not false zero, but a frame with genuine line-only work may have zero triangles",()=>{
 const f=fixture();
 f.meter.draw(()=>f.draw(0,0),()=>"off");
 assert.equal(f.meter.read().drawSerial,1);assert.equal(f.meter.read().drawCalls,null);assert.equal(f.meter.read().triangles,null);
 f.meter.draw(()=>f.draw(1,0),()=>"off");
 assert.equal(f.meter.read().drawCalls,1);assert.equal(f.meter.read().triangles,0);
 f.meter.draw(()=>{f.reset();f.draw(4,12);},()=>"contact");
 assert.equal(f.meter.read().drawSerial,3);assert.equal(f.meter.read().drawCalls,null);assert.equal(f.meter.read().triangles,null);
 f.meter.draw(()=>{},()=>"off");
 assert.equal(f.meter.read().drawSerial,3);assert.equal(f.meter.read().renderInvocations,null);
});
test("Recovery/fail/retirement invalidates old samples; fresh renderer has its own serial and metrics",()=>{
 const f=fixture();
 f.meter.draw(()=>f.draw(8,30),()=>"off");
 assert.equal(f.meter.read(false).drawSerial,0);
 assert.equal(f.meter.read(false).drawCalls,null);
 assert.throws(()=>f.meter.draw(()=>{f.draw(1,10);throw Error("lost");},()=>"off"));
 assert.equal(f.meter.read().drawCalls,null);assert.equal(f.meter.read().drawSerial,0);
 f.meter.retire();f.meter.draw(()=>f.draw(3,5),()=>"off");
 assert.equal(f.meter.read().drawCalls,null);assert.equal(f.meter.read().drawSerial,0);
 assert.equal(fixture().meter.read().drawSerial,0);
});
