import test from "node:test";
import assert from "node:assert/strict";
import {ART,ART_ENTRY,ART_CAPTURE,ART_INSTALLATIONS,ART_BENCHES,ART_LIGHTS,artLoop,artBudget,artWalls,artDoorClear,artDoorX,artIsWithinObject} from "../src/rooms/mansion/art-layout.ts";
import {CAMPUS_PLOTS,CAMPUS_CROSS_PATHS} from "../src/rooms/mansion/campus-layout.ts";
import {annexAtPoint,annexSupplyBounds,annexLightFade} from "../src/rooms/mansion/annex-lighting.ts";
import {chooseEstateProbe} from "../src/rooms/mansion/reflection-probes.ts";
import {reflectionCircuit,reflectionExposure} from "../src/rooms/mansion/reflection-exposure.ts";
const overlap=(a,b)=>a.x1<b.x2&&a.x2>b.x1&&a.z1<b.z2&&a.z2>b.z1;
test("art gallery uses only its campus plot and flush north promenade",()=>{
 assert.deepEqual([ART.x1,ART.x2,ART.z1,ART.z2],[0,13.8,62.5,74.5]);
 assert.equal(ART_ENTRY.z,ART.z1);
 assert.ok(ART_ENTRY.path.z-ART_ENTRY.path.depth/2<=CAMPUS_CROSS_PATHS[1].z2);
 assert.ok(ART_ENTRY.path.z+ART_ENTRY.path.depth/2>=ART.z1);
 for(const [id,b] of Object.entries(CAMPUS_PLOTS))if(id!=="art")assert.equal(overlap(annexSupplyBounds("art"),b),false,id);
 // Both the 2.6 metre doorway and uninterrupted central aisle remain
 // clear for a .28m radius standing avatar.
 for(let z=62.2;z<74;z+=.09){
   assert.equal(artIsWithinObject(ART.x-.75,z),false);
   assert.equal(artIsWithinObject(ART.x+.75,z),false);
 }
 assert.ok(artWalls().filter(w=>w.bottom===0).every(w=>!(Math.abs(w.x-ART.x)<w.w/2&&Math.abs(w.z-ART_ENTRY.z)<w.d/2+.12)));
 assert.equal(artDoorClear(.97),false);
 assert.equal(artDoorClear(1),true);
 assert.ok(artDoorX(1)-ART_ENTRY.width/2>=ART_ENTRY.x+ART_ENTRY.width/2);
 for(const p of ART_BENCHES)assert.equal(artIsWithinObject(p.x+(p.x<ART.x?1.25:-1.25),p.z),false);
});
test("gallery directional fixtures and capture are independently owned",()=>{
 for(const p of ART_LIGHTS){
   assert.equal(annexAtPoint(p.x,p.y,p.z),"art");
   assert.equal(annexLightFade("art",p.tx,p.ty,p.tz),1);
 }
 const [x,y,z]=ART_CAPTURE;
 assert.equal(annexAtPoint(x,y,z),"art");assert.equal(artIsWithinObject(x,z),false);
 assert.equal(reflectionCircuit("art",x,z),"art");
 assert.equal(reflectionExposure("art",0,true),1);
 assert.equal(reflectionExposure("art",1,false),.16);
 const core={x1:4,x2:32,z1:-10,z2:20};
 assert.equal(chooseEstateProbe("campus",1.6,x,z,"art",core,4.2),"art");
 assert.equal(chooseEstateProbe("art",1.6,ART_ENTRY.x,ART_ENTRY.z-.15,"campus",core,4.2),"art");
 assert.equal(chooseEstateProbe("art",1.6,ART_ENTRY.x,60.5,"campus",core,4.2),"campus");
});
test("original bronze loops close, remain thick and fit the plinth envelope with mobile budget",()=>{
 const m=artBudget(true),d=artBudget(false);
 for(const q of [m,d]){
  const {positions:p,indices}=artLoop(q.loopSegments,q.loopSides);
  assert.equal(p.length/3,(q.loopSegments+1)*(q.loopSides+1));
  assert.ok(p.every(Number.isFinite));
  assert.ok(indices.every(i=>Number.isInteger(i)&&i>=0&&i<p.length/3));
  const row=(q.loopSides+1)*3;assert.deepEqual(p.slice(0,row),p.slice(-row));
  let radius=0;for(let i=0;i<p.length;i+=3)radius=Math.max(radius,Math.hypot(...p.slice(i,i+3)));
  assert.ok(radius<ART_INSTALLATIONS[0].radius);
  // Triangle normals point away from the swept tube at the seam.
  const a=p.slice(0,3),b=p.slice(indices[1]*3,indices[1]*3+3),c=p.slice(indices[2]*3,indices[2]*3+3);
  assert.ok((b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1])>0);
 }
 assert.ok(artLoop(m.loopSegments,m.loopSides).positions.length<artLoop(d.loopSegments,d.loopSides).positions.length/2);
 assert.ok(m.fins<d.fins&&m.relief<d.relief);
});
