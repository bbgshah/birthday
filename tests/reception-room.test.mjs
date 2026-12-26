import test from "node:test";import assert from "node:assert/strict";
import {RECEPTION,RECEPTION_ENTRY,RECEPTION_CAPTURE,RECEPTION_SEATS,RECEPTION_DESK,receptionWalls,receptionDetailBudget} from "../src/rooms/mansion/reception-layout.ts";
import {CAMPUS_PLOTS,campusPlotEntrance,campusPathAt,CAMPUS_GATE} from "../src/rooms/mansion/campus-layout.ts";
import {DEFAULT_SCHEDULE,normalizeReceptionSchedule,normalizeReceptionChecklist} from "../src/reception-planning-model.ts";
import {chooseEstateProbe} from "../src/rooms/mansion/reflection-probes.ts";
import {nextRoute} from "../src/house-map-model.ts";
test("Reception occupies exact reserved plot with southern campus doorway",()=>{
 assert.equal(RECEPTION.x1,CAMPUS_PLOTS.reception.x1);assert.equal(RECEPTION.z2,58.5);
 assert.equal(RECEPTION_ENTRY.z,RECEPTION.z2);assert.deepEqual(RECEPTION_ENTRY,campusPlotEntrance("reception",2.6));
 assert(campusPathAt(RECEPTION_ENTRY.x,RECEPTION_ENTRY.z+.3));
 const south=receptionWalls().filter(w=>w.axis==="x"&&w.at===RECEPTION.z2);
 assert.equal(south.length,2);assert.equal(south[0].to,RECEPTION_ENTRY.x-RECEPTION_ENTRY.width/2);assert.equal(south[1].from,RECEPTION_ENTRY.x+RECEPTION_ENTRY.width/2);
 assert(RECEPTION_CAPTURE[0]>RECEPTION.x1&&RECEPTION_CAPTURE[0]<RECEPTION.x2);
});
test("Guest seat exits stay inside plot and out of desk footprint; phone budgets are smaller",()=>{
 for(const s of RECEPTION_SEATS){assert(s.outX>RECEPTION.x1+.6&&s.outX<RECEPTION.x2-.6&&s.outZ>RECEPTION.z1+.6&&s.outZ<RECEPTION.z2-.6);assert(Math.abs(s.outX-RECEPTION_DESK.x)>RECEPTION_DESK.width/2+.28||Math.abs(s.outZ-RECEPTION_DESK.z)>RECEPTION_DESK.depth/2+.28);}
 assert(receptionDetailBudget(true).slats<receptionDetailBudget(false).slats);
 assert(receptionDetailBudget(true).signSize<receptionDetailBudget(false).signSize);
});
test("Personal checklist and shared schedule reject arbitrary data and allow finite choices only",()=>{
 assert.deepEqual(normalizeReceptionChecklist(["route","contact@example.com","route",null,"media"]),["route","media"]);
 assert.deepEqual(normalizeReceptionSchedule(null),DEFAULT_SCHEDULE);
 assert.deepEqual(normalizeReceptionSchedule({first:{activity:5,offset:45,guest:"private"},second:{activity:500,offset:-3},third:{activity:"private",offset:Infinity}}),{first:{activity:5,offset:45},second:DEFAULT_SCHEDULE.second,third:DEFAULT_SCHEDULE.third});
});
test("Reception reflections do not fall back to the mansion floor at its entry",()=>{
 const core={x1:4,x2:32,z1:-10,z2:20};assert.equal(chooseEstateProbe("campus",1.65,6.9,54,"reception",core,4.2),"reception");
 assert.equal(chooseEstateProbe("reception",1.65,6.9,58.7,"campus",core,4.2),"reception");assert.equal(chooseEstateProbe("reception",1.65,6.9,60,"campus",core,4.2),"campus");
});
test("House Map directs cross-campus travel through actual southern gate and reception entrance",()=>{
 const r={id:"reception",name:"Reception",kind:"outdoor",floor:"G",bounds:RECEPTION,entrance:RECEPTION_ENTRY};
 const g={id:"grounds",name:"Grounds",kind:"hub",floor:"G",bounds:{x1:-21,x2:57,z1:-38,z2:42}};
 const c={id:"campus",name:"Campus",kind:"hub",floor:"G",bounds:{x1:-21,x2:57,z1:42,z2:78},entrance:CAMPUS_GATE};
 const f={id:"foyer",name:"Foyer",kind:"hub",floor:"G",bounds:{x1:4,x2:32,z1:-10,z2:20}};
 const p={lift:{x:18,z:0},front:{x:18,z:20},veranda:{x:14,z:-10},west:{x:4,z:5.5},east:{x:32,z:5.5},legacyDoor:{x:18,z:-10.28},campusGate:CAMPUS_GATE};
 const rooms=[r,g,c,f];
 assert.equal(nextRoute({zone:"grounds",floor:0,x:18,z:35},r,rooms,p).waypoint.id,"campus-gate");
 assert.equal(nextRoute({zone:"campus",floor:0,x:6.9,z:60.3},r,rooms,p).waypoint.id,"entry");
 assert.equal(nextRoute({zone:"reception",floor:0,x:6.9,z:54},f,rooms,p).waypoint.id,"exit-annex");
 assert.equal(nextRoute({zone:"campus",floor:0,x:6.9,z:60},f,rooms,p).waypoint.id,"campus-gate");
});
test("Shared schedule subscribers see local and remote updates immediately and stop on unsubscribe",async()=>{
 const oldWin=globalThis.window;globalThis.window={};
 try{
  const {getReceptionSchedule,setReceptionSlot,subscribeReceptionSchedule,installReceptionSchedule,RECEPTION_SCHEDULE_KEY}=await import("../src/reception-schedule.ts");
  installReceptionSchedule();let calls=0;
  const unsubscribe=subscribeReceptionSchedule(()=>calls++);
  setReceptionSlot("first",{activity:3,offset:15});assert.equal(calls,1);
  const remote={first:{activity:6,offset:60},second:{activity:2,offset:30},third:{activity:4,offset:45}};
  window.SyncShared[RECEPTION_SCHEDULE_KEY].set(remote);
  assert.equal(calls,2);assert.deepEqual(getReceptionSchedule(),remote);
  window.SyncShared[RECEPTION_SCHEDULE_KEY].set(remote);assert.equal(calls,2);
  unsubscribe();setReceptionSlot("first",{activity:5});assert.equal(calls,2);
 }finally{if(oldWin===undefined)delete globalThis.window;else globalThis.window=oldWin;}
});
