import test from "node:test";
import assert from "node:assert/strict";
import {waterNormal,waterNormalPixels,waterNormalSize,rippleAdvance} from "../src/rooms/mansion/water-normals.ts";
test("periodic water height gradient gives unit-length outward normals with no seams",()=>{
 for(let i=0;i<100;i++){
  const u=i*.013,v=i*.035;
  const n=waterNormal(u,v),p=waterNormal(u+1,v-1);
  assert.ok(Math.abs(Math.hypot(...n)-1)<1e-12&&n[2]>.65);
  assert.ok(n.every((v,i)=>Math.abs(v-p[i])<1e-10));
 }
 const d=waterNormalPixels(64);assert.equal(d.length,64*64*4);
 assert.ok(d.every((v,i)=>i%4!==3||v===255));
 assert.deepEqual(d,waterNormalPixels(64));
 assert.equal(waterNormalSize(true)*2,waterNormalSize(false));
});
test("water phase is continuous when a pump is switched and bounded after sleep",()=>{
 const offset={x:.7,y:.99};rippleAdvance(offset,.05,true);
 const before={...offset};rippleAdvance(offset,0,false);assert.deepEqual(offset,before);
 rippleAdvance(offset,.05,false);assert.ok(Math.abs(offset.x-before.x)<.001);
 rippleAdvance(offset,100,true);assert.ok(offset.x>=0&&offset.x<1&&offset.y>=0&&offset.y<1);
});
