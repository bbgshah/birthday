import test from "node:test";
import assert from "node:assert/strict";
import {reflectionExposure,reflectionCircuit,easeReflectionExposure} from "../src/rooms/mansion/reflection-exposure.ts";
test("daylight reflection gain stays calibrated, while night and breaker changes lower outdoor and indoor IBL",()=>{
 for(const zone of ["grounds","observatory","wellness","conservatory","L2","foyer","gallery"]){
  assert.equal(reflectionExposure(zone,1.12,false),1);
  assert.equal(reflectionExposure(zone,1.12,true),1);
  const dim=reflectionExposure(zone,.035,false),lit=reflectionExposure(zone,.035,true);
  assert.ok(dim>=.1&&dim<lit&&lit<1);
  assert.ok(reflectionExposure(zone,.5,false)>dim);
 }
 assert.ok(reflectionExposure("grounds",.035,true)<reflectionExposure("L2",.035,true));
 assert.ok(reflectionExposure("observatory",.035,true)>reflectionExposure("grounds",.035,true));
});
test("reflection supply follows the same ground-floor room, suite and annex breakers",()=>{
 for(const [zone,x,z,expected] of [
  ["foyer",8,-5,"kitchen"],["foyer",8,5,"westGames"],["foyer",8,15,"westLounge"],
  ["foyer",28,-5,"bath"],["foyer",28,5,"eastGames"],["foyer",28,15,"eastLounge"],
  ["foyer",18,10,"foyer"],["observatory",-3,-22,"observatory"],["wellness",43,-17,"wellness"],
  ["L3",28,-5,"L3"],["elevator",18,-4,"lift"],["grounds",8,-20,"grounds"]]){
   assert.equal(reflectionCircuit(zone,x,z),expected);
 }
});
test("reflection exposure transitions smoothly without extra allocation and settles after recovery or long sleep",()=>{
 let level=1;
 for(let i=0;i<60;i++){const next=easeReflectionExposure(level,.25,1/60);assert.ok(next<=level&&next>=.25);level=next;}
 assert.ok(level-.25<.006);
 assert.equal(easeReflectionExposure(level,.14,3),.14);
 assert.equal(easeReflectionExposure(1,.14,NaN),.14);
});
