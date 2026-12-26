import test from "node:test";
import assert from "node:assert/strict";
import {boxProjectedDirection,boxReflectionWeight} from "../src/rooms/mansion/box-reflection-model.ts";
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
