import test from "node:test";
import assert from "node:assert/strict";
import {RingGeometry} from "three";
import {createCollisionGrid} from "../src/rooms/collision-grid.ts";
import {
 CAMPUS_GROUNDS as B,CAMPUS_GATE as G,CAMPUS_PROMENADE as MAIN,CAMPUS_PLOTS,CAMPUS_CROSS_PATHS,CAMPUS_SIDE_PATHS,
 CAMPUS_CANOPY_POSTS,CAMPUS_CANOPY_LIGHTS,CAMPUS_CANOPY_SHELTERS,CAMPUS_CAPTURE,
 campusWithin,withinEstateCampus,campusGateAllowed,campusGateWallBlocks,campusDriveEdgeZ,campusPavingUV,campusLawnUV,
 campusPlotEntrance,campusLawnDetailAllowed,campusPathAt,
} from "../src/rooms/mansion/campus-layout.ts";
import {chooseEstateProbe,REFLECTION_ROOMS} from "../src/rooms/mansion/reflection-probes.ts";
import {reflectionCircuit} from "../src/rooms/mansion/reflection-exposure.ts";
import {outdoorFogZone} from "../src/rooms/mansion/atmosphere-model.ts";
import {rainSheltered} from "../src/rooms/mansion/rain-model.ts";
import {groundFootstep} from "../src/audio-model.ts";
import {roomLocationLabel} from "../src/phone-home-model.ts";

const original={x1:-21,x2:57,z1:-38,z2:42};
const overlap=(a,b)=>a.x1<b.x2&&a.x2>b.x1&&a.z1<b.z2&&a.z2>b.z1;

test("Separate original bounds and campus seam yield a real collision-safe gateway",()=>{
 assert.equal(B.z1,original.z2);assert.equal(B.z2,78);
 assert.equal(B.x1,original.x1);assert.equal(B.x2,original.x2);
 for(let z=41.4;z<=42.6;z+=.02)assert.ok(withinEstateCampus(original,G.x,z,.28),"no union margin gap");
 assert.equal(withinEstateCampus(original,G.x,78,.28),false);
 assert.equal(withinEstateCampus(original,57,60,.28),true); // dedicated east gate
 assert.equal(withinEstateCampus(original,57,56,.28),false);
 // Use the actual game's broad-phase grid and exact player margin
 // on the geometry-authored gate collision blocks.
 const blocks=campusGateWallBlocks().map(b=>({...b,bottom:0,top:1.8}));
 const grid=createCollisionGrid(blocks);
 const blocked=(x,z)=>grid.candidates(x,z,.28).some(b=>x>=b.x1-.28&&x<=b.x2+.28&&z>=b.z1-.28&&z<=b.z2+.28&&.34>=b.bottom&&.06<b.top);
 for(let x=-20;x<=56;x+=.1){
  assert.equal(blocked(x,G.z),!campusGateAllowed(x,.28),x);
 }
 for(let z=40.8;z<=44.5;z+=.04)assert.equal(blocked(G.x,z),false);
 for(const x of [-11,6,25,45])assert.ok(blocked(x,42),"remaining old south fence must stay solid");
});
test("Connector uses exact old faceted drive and original metric UV phase",()=>{
 const ring=new RingGeometry(8.8,13.1,72),pos=ring.attributes.position,uv=ring.attributes.uv;
 let checked=0;
 for(let i=0;i<pos.count;i++){
   const x=18+pos.getX(i),z=30-pos.getY(i),r=Math.hypot(x-18,z-30);
   if(Math.abs(r-13.1)>1e-4||Math.abs(x-18)>2.4||z<42)continue;
   const q=campusPavingUV(x,z);
   assert.ok(Math.abs(campusDriveEdgeZ(x)-z)<1e-5);
   assert.ok(Math.abs(q[0]-uv.getX(i)*26.2/1.2)<1e-5);
   assert.ok(Math.abs(q[1]-uv.getY(i)*26.2/1.2)<1e-5);checked++;
 }
 assert.ok(checked>=3);
 for(const x of [-23,18,59]){
  const uv=campusLawnUV(x,44,original);
  assert.deepEqual(uv,[(x-original.x1)/78,(42-44)/80]);
 }
 assert.ok(campusPathAt(18,42.15));assert.equal(groundFootstep(18,42.15),"gravel");
 assert.ok(campusPathAt(18,70));assert.equal(groundFootstep(-14,53),"grass");
});
test("All eight reserved campus plots remain disjoint and connect to the paving",()=>{
 const entries=Object.entries(CAMPUS_PLOTS);
 for(let i=0;i<entries.length;i++){
  const [id,b]=entries[i];
  assert.ok(campusWithin(b.x1,b.z1,2.9)&&campusWithin(b.x2,b.z2,2.9),id);
  for(let j=i+1;j<entries.length;j++)assert.equal(overlap(b,entries[j][1]),false,id);
  for(const path of [...CAMPUS_CROSS_PATHS,...CAMPUS_SIDE_PATHS])assert.equal(overlap(b,path),false,id);
  assert.ok(b.x2<MAIN.x1||b.x1>MAIN.x2,id);
  const e=campusPlotEntrance(id);
  assert.ok(e.x-e.width/2>b.x1&&e.x+e.width/2<b.x2);
  assert.ok(Math.abs(e.path.depth-.52)<1e-9);
  assert.ok(CAMPUS_CROSS_PATHS.some(c=>overlap({x1:e.path.x-e.width/2,x2:e.path.x+e.width/2,z1:e.path.z-e.path.depth/2,z2:e.path.z+e.path.depth/2},c)));
  assert.equal(campusLawnDetailAllowed(e.x,e.z+(e.sign===1?-1:1)),false,id);
 }
 assert.deepEqual(CAMPUS_PLOTS.arcade,{x1:22.2,x2:35.8,z1:46.5,z2:58.5});
 assert.equal(campusPlotEntrance("arcade").sign,1);
 assert.equal(campusPlotEntrance("fitness").sign,-1);
});
test("Canopy posts never obstruct center or cross walk, and finite light cones stay out of reserved plots",()=>{
 for(const p of CAMPUS_CANOPY_POSTS){
   assert.ok(Math.abs(p.x-MAIN.x)-.21-.28>=MAIN.width/2);
   assert.ok(!CAMPUS_CROSS_PATHS.some(b=>p.z+.21>b.z1&&p.z-.21<b.z2));
   for(const b of Object.values(CAMPUS_PLOTS))assert.ok(p.x-.21>b.x2||p.x+.21<b.x1||p.z-.21>b.z2||p.z+.21<b.z1);
 }
 for(const p of CAMPUS_CANOPY_LIGHTS){
  const x=Math.abs(p.x-18)+Math.tan(.72)*p.y;
  assert.ok(x<18-13.8,"direct downlight cone stays within inter-plot gap");
  assert.ok(p.z-p.range>42,"campus lights do not spill through old gate into original grounds");
 }
 assert.ok(rainSheltered(18,1.6,48,CAMPUS_CANOPY_SHELTERS));
 assert.equal(rainSheltered(18,1.6,60.5,CAMPUS_CANOPY_SHELTERS),false);
 assert.ok(outdoorFogZone("campus"));
 assert.equal(roomLocationLabel("campus"),"G · South leisure campus");
 assert.ok(REFLECTION_ROOMS.includes("campus"));
 assert.equal(chooseEstateProbe("garden",1.65,18,60.5,"campus",original,4.2),"campus");
 assert.equal(reflectionCircuit("campus",18,60.5),"campus");
 assert.ok(campusWithin(CAMPUS_CAPTURE[0],CAMPUS_CAPTURE[2]));
});
