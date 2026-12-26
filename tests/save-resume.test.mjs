import test from "node:test";
import assert from "node:assert/strict";
import {decodeResume,resolveSavedPosition,estateStandingClear,FOYER_RESUME,LEGACY_LANDING_RESUME,RESUME_MARGIN,RESUME_FLOOR_TOLERANCE} from "../src/rooms/resume-position.ts";
import {GROUNDS,UPPER,estateFloor,within} from "../src/rooms/mansion/layout.ts";
import {CAMPUS_GROUNDS,CAMPUS_GATE,campusGateWallBlocks} from "../src/rooms/mansion/campus-layout.ts";
import {BASEMENT_Y,LIFT,cinemaLocal,cinemaWorld} from "../src/rooms/mansion/basement.ts";
import {AUDITORIUM,AUDITORIUM_DOOR,SEATS,DECK_Y,floorAt,isBlocked} from "../src/rooms/auditorium/layout.ts";
import {ORIGINAL_ROOM,ORIGINAL_LANDING,legacyWalkable} from "../src/rooms/mansion/legacy-room/layout.ts";
import {createCollisionGrid} from "../src/rooms/collision-grid.ts";
const save=(x,z,floor=0,extra={})=>({version:5,x,z,floor,yaw:0,...extra});
// Exact native gate bounds and kitchen island collision from buildKitchen.
// No browser is needed to test the shared walking predicate.
const gate=campusGateWallBlocks().map(b=>({...b,bottom:0,top:2.8}));
const island={x1:7.5-1.45/2,x2:7.5+1.45/2,z1:-7.48-2.33/2,z2:-7.48+2.33/2,bottom:0,top:1};
const makeGeometry=(blocks=[...gate,island],legacyOk=true)=>{
 const grid=createCollisionGrid(blocks);
 return {
  estate(p){const floor=estateFloor(p.x,p.z,p.floor);return Math.abs(floor-p.floor)<=RESUME_FLOOR_TOLERANCE&&estateStandingClear(p.x,p.z,floor,RESUME_MARGIN,()=>grid.candidates(p.x,p.z,RESUME_MARGIN))?floor:null;},
  cinema(p){const q=cinemaLocal({x:p.x,y:p.floor,z:p.z}),floor=BASEMENT_Y+floorAt(q.x,q.z,q.y);return !isBlocked(q.x,q.z,RESUME_MARGIN)&&Math.abs(floor-p.floor)<=RESUME_FLOOR_TOLERANCE?floor:null;},
  lift(p){return within(LIFT,p.x,p.z,RESUME_MARGIN)?0:null;},
  async legacy(p,interior){if(!interior)return within(ORIGINAL_LANDING,p.x,p.z,RESUME_MARGIN);return legacyOk&&legacyWalkable(p.x,p.z,RESUME_MARGIN,[{x1:20,x2:21,z1:-14,z2:-13}]);}
 };
};
const sameGround=(actual,x,z,floor=0)=>{assert.equal(actual.zone,"estate");assert.equal(actual.recovered,false);assert.equal(actual.x,x);assert.equal(actual.z,z);assert.equal(actual.floor,floor);};
const fallback=actual=>{assert.equal(actual.zone,"estate");assert.equal(actual.recovered,true);assert.equal(actual.x,FOYER_RESUME.x);assert.equal(actual.z,FOYER_RESUME.z);assert.equal(actual.floor,0);assert.equal(actual.wing,false);};
test("finite out-of-estate saves and the perimeter margin recover; legitimate campus, grounds and gate remain exact",async()=>{
 const geometry=makeGeometry();
 for(const [x,z] of [[1e9,0],[-22,5],[58,0],[18,79],[18,-39],[GROUNDS.x1+.1,0],[18,CAMPUS_GROUNDS.z2-.1]])
  fallback(await resolveSavedPosition(save(x,z),geometry));
 for(const [x,z] of [[18,25],[18,42],[18,60.5],[55.5,67],[18,77.1],[-20.4,70]])
  sameGround(await resolveSavedPosition(save(x,z),geometry),x,z);
 fallback(await resolveSavedPosition(save(CAMPUS_GATE.x+CAMPUS_GATE.width/2+1,CAMPUS_GATE.z),geometry));
 fallback(await resolveSavedPosition(save(CAMPUS_GATE.x+CAMPUS_GATE.width/2-.1,CAMPUS_GATE.z),geometry));
});
test("standing in solid furnishings is not a valid saved position; same native predicate preserves clear aisles",async()=>{
 const geometry=makeGeometry();
 fallback(await resolveSavedPosition(save(7.5,-7.48),geometry));
 sameGround(await resolveSavedPosition(save(8.65,-7.48),geometry),8.65,-7.48);
 // If the established foyer anchor is itself obstructed, search only .9m
 // within the same foyer and verify every candidate before placement.
 const blocked={x1:17.84,x2:18.16,z1:18.09,z2:18.41,bottom:0,top:.9};
 const moved=await resolveSavedPosition(save(400,8),makeGeometry([blocked]));
 assert.ok(moved.recovered&&Math.hypot(moved.x-18,moved.z-18.25)<=.9+1e-8);
 assert.equal(await resolveSavedPosition(save(400,8),makeGeometry([{x1:15,x2:21,z1:15,z2:21,bottom:0,top:2}])),null);
});
test("upper gallery and legitimate floor poses remain exact; stale floor at grounds is rejected",async()=>{
 const geometry=makeGeometry();
 sameGround(await resolveSavedPosition(save(18,-1.75,UPPER),geometry),18,-1.75,UPPER);
 sameGround(await resolveSavedPosition(save(8.6,-2.15,UPPER),geometry),8.6,-2.15,UPPER);
 fallback(await resolveSavedPosition(save(18,60,UPPER),geometry));
 fallback(await resolveSavedPosition(save(18,25,2),geometry));
});
test("native cinema floor and seat-block collision survive migration; service-gallery and lower-than-shaft saves cannot bypass doors",async()=>{
 const geometry=makeGeometry();
 const local={x:AUDITORIUM_DOOR.x-.45,y:0,z:AUDITORIUM_DOOR.z},valid=cinemaWorld(local);
 // Use the native entrance aisle fixture; if a particular hall point is
 // behind a current collider the fixture must detect it, not bypass it.
 const restored=await resolveSavedPosition(save(valid.x,valid.z,valid.y),geometry);
 assert.equal(restored.zone,"cinema");assert.equal(restored.x,valid.x);assert.equal(restored.z,valid.z);
 const seat=SEATS[0],blocked=cinemaWorld({x:seat.x,z:seat.z,y:DECK_Y});
 fallback(await resolveSavedPosition(save(blocked.x,blocked.z,blocked.y),geometry));
 const outside=cinemaWorld({x:AUDITORIUM.x,z:AUDITORIUM.z1-3,y:0});
 fallback(await resolveSavedPosition(save(outside.x,outside.z,outside.y),geometry));
 fallback(await resolveSavedPosition(save(valid.x,valid.z,BASEMENT_Y-50),geometry));
 // Exact old v2 coordinate conversion and old v3 translated layout.
 const oldX=18+AUDITORIUM_DOOR.z,oldZ=-33-AUDITORIUM_DOOR.x;
 const v2=decodeResume({version:2,x:oldX-local.z,z:oldZ+local.x,floor:valid.y,yaw:0});
 assert.ok(v2);assert.ok(Math.abs(v2.x-valid.x)<1e-8&&Math.abs(v2.z-valid.z)<1e-8);assert.ok(Math.abs(Math.abs(v2.yaw)-Math.PI)<1e-8);
 const v3=await resolveSavedPosition(save(valid.x+4.8,valid.z+3.5,valid.y,{version:3}),geometry);
 assert.equal(v3.zone,"cinema");assert.ok(Math.abs(v3.x-valid.x)<1e-8&&Math.abs(v3.z-valid.z)<1e-8);
});
test("old cabin saves recover at actual startup lift floor, exact allowed cabin point retained",async()=>{
 const geometry=makeGeometry(),x=LIFT.center,z=(LIFT.z1+LIFT.z2)/2;
 for(const floor of [0,UPPER,BASEMENT_Y]){
  const p=await resolveSavedPosition(save(x,z,floor),geometry);
  assert.equal(p.zone,"lift");assert.equal(p.floor,0);assert.equal(p.x,x);assert.equal(p.z,z);
 }
 fallback(await resolveSavedPosition(save(LIFT.x1+.05,z,0),geometry));
});
test("authorized legacy load/collision is awaited; failed/blocked room resolves to native landing not camera in furniture",async()=>{
 const x=ORIGINAL_ROOM.x1+1,z=ORIGINAL_ROOM.z1+1,geometry=makeGeometry();
 const valid=await resolveSavedPosition(save(x,z,0,{wing:true}),geometry);
 assert.equal(valid.zone,"legacy");assert.equal(valid.x,x);assert.equal(valid.z,z);assert.equal(valid.wing,true);
 const old=await resolveSavedPosition(save(x,z,0,{version:4}),geometry);assert.equal(old.zone,"legacy");
 const landing=await resolveSavedPosition(save(x,z,0,{wing:true}),makeGeometry(undefined,false));
 assert.equal(landing.zone,"legacy");assert.equal(landing.recovered,true);assert.equal(landing.x,LEGACY_LANDING_RESUME.x);assert.equal(landing.z,LEGACY_LANDING_RESUME.z);
 const obstructed=await resolveSavedPosition(save(20.5,-13.5,0,{wing:true}),geometry);
 assert.equal(obstructed.zone,"legacy");assert.equal(obstructed.recovered,true);
 let completed=false;const deferred={...geometry,async legacy(p,inside){if(inside)await Promise.resolve();completed=true;return geometry.legacy(p,inside);}};
 const restored=await resolveSavedPosition(save(x,z,0,{wing:true}),deferred);assert.equal(restored.zone,"legacy");assert.equal(completed,true);
});
test("malformed, future-version and nonfinite input are rejected; compatible old ground save and yaw normalization retained",async()=>{
 const geometry=makeGeometry();
 for(const r of [null,{},save(null,10),save(4,""),save(Infinity,0),save(4,2,NaN),save(4,2,0,{version:999}),save(4,2,0,{version:0})])
  fallback(await resolveSavedPosition(r,geometry));
 const old=await resolveSavedPosition({version:1,x:"18",z:"25",yaw:99},geometry);
 sameGround(old,18,25);assert.ok(Number.isFinite(old.yaw)&&Math.abs(old.yaw)<=Math.PI);
 const yaw=await resolveSavedPosition(save(18,25,0,{yaw:Infinity}),geometry);assert.equal(yaw.yaw,0);
});
