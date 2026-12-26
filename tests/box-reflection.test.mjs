import test from "node:test";
import assert from "node:assert/strict";
import {boxProjectedDirection,boxReflectionWeight,boxRayExit,compactStudioProjection,projectionEnabled} from "../src/rooms/mansion/box-reflection-model.ts";
const box={min:[-4,-.24,-4],max:[4,3.5,4],capture:[.5,1.6,-.3],strength:1};
test("reflections of a fixed proxy wall feature converge from different surface points",()=>{
 const feature=[0,3.5,1],left=[-2,0,-1],right=[2,0,2];
 const ray=p=>feature.map((x,i)=>x-p[i]);
 const a=boxProjectedDirection(left,ray(left),box),b=boxProjectedDirection(right,ray(right),box);
 assert.ok(Math.hypot(...a.map((x,i)=>x-b[i]))<.0002);
 const actual=feature.map((x,i)=>x-box.capture[i]),d=Math.hypot(...actual);
 assert.ok(Math.hypot(...a.map((x,i)=>x-actual[i]/d))<.0002);
 for(const ray of [[0,1,0],[1,0,0],[0,0,-1]])assert.ok(boxProjectedDirection([0,0,0],ray,box).every(Number.isFinite));
});
test("position and roughness fade smoothly back to direction-only outside the proxy",()=>{
 assert.equal(boxReflectionWeight([0,0,0],.24,box),1);
 assert.equal(boxReflectionWeight([0,0,0],.95,box),0);
 assert.equal(boxReflectionWeight([5,0,0],.24,box),0);
 const midway=boxReflectionWeight([4,0,0],.24,box);assert.ok(midway>0&&midway<1);
 assert.ok(boxReflectionWeight([0,0,0],.62,box)<1);
});

test("parallel and nearly parallel wall rays use the real far slab, not a false zero-distance hit",()=>{
 const p=[4,1,0],ray=[0,1,0];
 assert.equal(boxRayExit(p,ray,box),2.5);
 const actual=[4-box.capture[0],3.5-box.capture[1],0-box.capture[2]],d=Math.hypot(...actual);
 const projected=boxProjectedDirection(p,ray,box);
 assert.ok(Math.hypot(...projected.map((x,i)=>x-actual[i]/d))<.0002);
 // A small but physically nonzero X direction is not clamped into a
 // fictitious parallel ray, even when the point is very close to the wall.
 const near=boxRayExit([3.999999,1,0],[1e-6,1,0],box);
 assert.ok(Math.abs(near-1)<.001,near);
 assert.ok(Math.abs(boxRayExit([4,1,0],[1e-9,1,0],box)-2.5)<1e-7);
 assert.equal(boxRayExit([4.01,1,0],[0,1,0],box),null);
 assert.deepEqual(boxProjectedDirection([4.01,1,0],[0,1,0],box),[0,1,0]);
 assert.equal(boxRayExit([4.1,1,0],[1,0,0],box),null);
 assert.ok(Math.abs(boxRayExit([4.1,1,0],[-1,0,0],box)-8.1)<1e-9);
 assert.equal(boxRayExit([0,1,0],[0,0,0],box),null);
});
test("compact studio parallax is tightly limited to glossy surfaces and never enables mobile HD",()=>{
 assert.equal(compactStudioProjection("glass",.14,0),true);
 assert.equal(compactStudioProjection("glass",.70,0),false);
 assert.equal(compactStudioProjection("floor",.28,.05),true);
 assert.equal(compactStudioProjection("floor",.48,.05),false);
 assert.equal(compactStudioProjection("finish",.31,.72),true);
 assert.equal(compactStudioProjection("finish",.31,.0),false);
 assert.equal(compactStudioProjection("wall",.1,0),false);
 for(const mobile of [false,true]){
  assert.equal(projectionEnabled("studio","baked",mobile,true),true);
  assert.equal(projectionEnabled("studio","baked",mobile,false),false);
  assert.equal(projectionEnabled("studio","off",mobile,true),false);
  assert.equal(projectionEnabled("estate","baked",mobile,true),false);
  assert.equal(projectionEnabled("cinema","baked",mobile,true),false);
 }
 assert.equal(projectionEnabled("estate","high",false,false),true);
 assert.equal(projectionEnabled("cinema","high",true,true),false);
 assert.equal(projectionEnabled("studio","high",true,true),true);
});
