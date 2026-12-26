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

test("shallow-water caustics follow a bounded periodic wave-curvature concentration",async()=>{
 const {waterCausticFocus,waterCausticPixels}=await import("../src/rooms/mansion/water-normals.ts");
 const data=waterCausticPixels(128),again=waterCausticPixels(128);
 assert.deepEqual(data,again);
 let max=0,min=255,sum=0;
 for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  const u=(x+.5)/128,v=(y+.5)/128,a=waterCausticFocus(u,v),i=4*(y*128+x);
  assert.ok(a>=0&&a<=1);
  assert.ok(Math.abs(a-waterCausticFocus(u+1,v-1))<1e-10);
  assert.equal(data[i+3],255);
  max=Math.max(max,data[i+1]);min=Math.min(min,data[i+1]);sum+=data[i+1];
 }
 assert.ok(max-min>15&&max<=224&&min>=202);
 assert.ok(sum/(128*128)>202&&sum/(128*128)<222);
});
