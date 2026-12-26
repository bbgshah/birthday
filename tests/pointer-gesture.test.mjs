import test from "node:test";
import assert from "node:assert/strict";
import {createPointerGesture} from "../src/rooms/pointer-gesture.ts";
test("sub-threshold tap jitter cannot move a standing or seated player",()=>{
 const g=createPointerGesture();
 assert.equal(g.begin(12,50,80,0,true,true),true);
 g.move(12,56,86);assert.equal(g.drag(),null);
 assert.deepEqual(g.finish(12,56,86,180),{x:56,y:86,haptic:true});
 assert.equal(g.active(),false);
});
test("drag intent stays latched even when returning to origin, while unrelated fingers cannot steal it",()=>{
 const g=createPointerGesture();
 g.begin(1,0,0,10,true,false);
 assert.equal(g.begin(2,5,5,20,true,false),false);
 g.move(2,200,200);assert.equal(g.drag(),null);
 g.move(1,30,0);assert.equal(g.drag().x,30);
 g.move(1,0,0);assert.ok(g.drag());
 g.cancel(2);assert.equal(g.active(),true);
 assert.equal(g.finish(2,0,0,60),null);
 assert.equal(g.finish(1,0,0,100),null);assert.equal(g.active(),false);
});
test("cancelled, lost, long or invalid gestures never fire an accidental interaction",()=>{
 const g=createPointerGesture();
 g.begin(1,0,0,0,true,false);g.move(1,50,0);g.cancel(1);
 assert.equal(g.finish(1,0,0,100),null);
 assert.ok(g.begin(2,0,0,150,true,false));
 assert.equal(g.finish(2,0,0,160,true),null);
 g.begin(3,0,0,0,false,false);g.move(3,0,25);assert.equal(g.drag(),null);
 assert.equal(g.finish(3,0,0,100),null);
 g.begin(4,0,0,0,true,false);assert.equal(g.finish(4,0,0,420),null);
 g.begin(5,0,0,0,true,false);g.cancel();assert.equal(g.active(),false);
 assert.equal(g.begin(6,NaN,0,0,true,false),false);
});
