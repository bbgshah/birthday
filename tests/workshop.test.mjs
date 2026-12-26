import test from "node:test";
import assert from "node:assert/strict";
import {WORKSHOP_DEFAULT,validWorkshopState,nextWorkshopState,logicOutput,gearAngleStep,gearPair,exhibitSpeed} from "../src/rooms/mansion/workshop-model.ts";
import {WORKSHOP,WORKSHOP_ENTRY,WORKSHOP_CAPTURE,WORKSHOP_PATH,WORKSHOP_STATIONS,WORKSHOP_LIGHTS,workshopWalls} from "../src/rooms/mansion/workshop-layout.ts";
import {CAMPUS_PLOTS,campusPlotEntrance,campusPathAt,campusLawnDetailAllowed} from "../src/rooms/mansion/campus-layout.ts";
import {annexAtPoint,annexSupplyBounds,annexLightFade} from "../src/rooms/mansion/annex-lighting.ts";
import {chooseEstateProbe,REFLECTION_ROOMS} from "../src/rooms/mansion/reflection-probes.ts";
import {CORE_BOUNDS} from "../src/rooms/mansion/core-bounds.ts";
test("Boolean exhibit has exact truth tables for every input and gate",()=>{
 const inputs=[[false,false],[false,true],[true,false],[true,true]];
 assert.deepEqual(inputs.map(([a,b])=>logicOutput(a,b,"AND")),[false,false,false,true]);
 assert.deepEqual(inputs.map(([a,b])=>logicOutput(a,b,"OR")),[false,true,true,true]);
 assert.deepEqual(inputs.map(([a,b])=>logicOutput(a,b,"XOR")),[false,true,true,false]);
});
test("Shared exhibit controls validate snapshots without mutating prior state",()=>{
 const a={...WORKSHOP_DEFAULT};let s=a;
 for(const control of ["run","a","b","speed","mode"])s=nextWorkshopState(s,control);
 assert.deepEqual(a,WORKSHOP_DEFAULT);assert.deepEqual(s,{running:true,speed:2,a:true,b:true,mode:"OR"});
 assert.ok(validWorkshopState(s));s=nextWorkshopState(nextWorkshopState(s,"mode"),"speed");assert.equal(s.mode,"XOR");assert.equal(s.speed,0);
 for(const v of [null,{}, {...s,mode:"bad"},{...s,running:1},{...s,speed:3},{...s,speed:NaN},{...s,a:"true"},{...s,b:1}])assert.equal(validWorkshopState(v),false);
});
test("Visual gear model pauses without power, clamps time and counterrotates with bounded phase",()=>{
 let s=nextWorkshopState(WORKSHOP_DEFAULT,"run");
 assert.equal(gearAngleStep(2,.5,s,false),2);
 assert.equal(gearAngleStep(2,.5,WORKSHOP_DEFAULT,true),2);
 assert.equal(gearAngleStep(2,NaN,s,true),2);
 for(let speed=0;speed<3;speed++){
  s={...s,speed};assert.ok(Math.abs(gearAngleStep(0,1,s,true)-.1*exhibitSpeed[speed])<1e-8);
  let phase=0;
  for(let i=0;i<1000;i++)phase=gearAngleStep(phase,.1,s,true);
  assert.ok(phase>=0&&phase<4*Math.PI);
  const [a,b]=gearPair(phase);assert.equal(a,phase);assert.ok(Math.abs(b+a*.5-Math.PI/24)<1e-8);
 }
});
test("Workshop uses assigned independent north entrance, fixture coverage and campus capture hysteresis",()=>{
 assert.deepEqual([WORKSHOP.x1,WORKSHOP.x2,WORKSHOP.z1,WORKSHOP.z2],[22.2,35.8,62.5,74.5]);
 assert.deepEqual(WORKSHOP_ENTRY,campusPlotEntrance("workshop"));assert.equal(WORKSHOP_ENTRY.sign,-1);
 assert.ok(campusPathAt(WORKSHOP_PATH.x,WORKSHOP_PATH.z)&&WORKSHOP_PATH.z-WORKSHOP_PATH.depth/2<=62&&WORKSHOP_PATH.z+WORKSHOP_PATH.depth/2>=62.5);
 assert.ok(workshopWalls().filter(w=>w.at===WORKSHOP.z1).every(w=>w.to<=27.7||w.from>=30.3));
 assert.equal(WORKSHOP_STATIONS.length,2);
 assert.ok(WORKSHOP_LIGHTS.every(p=>p.y<WORKSHOP.height&&p.x>WORKSHOP.x1&&p.x<WORKSHOP.x2&&p.z>WORKSHOP.z1&&p.z<WORKSHOP.z2));
 assert.equal(annexAtPoint(...WORKSHOP_CAPTURE),"workshop");assert.equal(annexLightFade("workshop",29,1,61),0);
 assert.ok(annexSupplyBounds("arcade").z2<annexSupplyBounds("workshop").z1);
 assert.ok(REFLECTION_ROOMS.includes("workshop"));
 assert.equal(chooseEstateProbe("campus",1.65,29,67,"workshop",CORE_BOUNDS,4.2),"workshop");
 assert.equal(chooseEstateProbe("workshop",1.65,29,62.36,"campus",CORE_BOUNDS,4.2),"workshop");
 assert.equal(campusLawnDetailAllowed(29,67),false);
});
