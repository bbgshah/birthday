import test from "node:test";
import assert from "node:assert/strict";
import {canopySample,leafSpray,barkMaps,treeDetailBudget} from "../src/rooms/mansion/tree-detail.ts";
test("canopy displacement is seamless with finite outward unit normals",()=>{
 for(let i=0;i<100;i++){
  const y=1-2*(i+.5)/100,a=i*2.39996,r=Math.sqrt(1-y*y),d=[Math.cos(a)*r,y,Math.sin(a)*r];
  const s=canopySample(d);
  assert.deepEqual(s,canopySample(d));
  assert.ok(Math.abs(Math.hypot(...s.normal)-1)<1e-9);
  assert.ok(Math.hypot(...s.position)>.77&&Math.hypot(...s.position)<1.24);
  assert.ok(d.reduce((v,x,j)=>v+x*s.normal[j],0)>.25);
 }
});
test("leaf sprays have bounded deterministic triangles and valid UVs",()=>{
 const d=treeDetailBudget(false),m=treeDetailBudget(true);
 assert.ok(m.leaves<d.leaves/2&&m.nearLeaves<d.nearLeaves/2&&m.tipLeaves===0&&m.nearCrown<d.nearCrown&&m.bark*2===d.bark);
 for(const count of [d.leaves,m.leaves,d.nearLeaves,m.nearLeaves,d.tipLeaves]){
  const a=leafSpray(count),b=leafSpray(count);
  assert.deepEqual(a,b);assert.equal(a.positions.length,count*7*3);
  assert.equal(a.indices.length,count*18);assert.equal(a.uv.length,count*14);
  assert.ok(a.indices.every(i=>i>=0&&i<count*7));assert.ok(a.positions.every(Number.isFinite));
  assert.ok(a.uv.every(v=>v>=0&&v<=1));
 }
});
test("bark crevices depress the same locations as dark fibers",()=>{
 const a=barkMaps(128),b=barkMaps(128);assert.deepEqual(a,b);
 let color=0,height=0,product=0,n=a.pixels.length/4;
 for(let i=0;i<a.pixels.length;i+=4){color+=a.pixels[i];height+=a.linear[i];product+=a.pixels[i]*a.linear[i];assert.equal(a.linear[i+3],255);}
 assert.ok(product/n-color/n*height/n>50);
});
