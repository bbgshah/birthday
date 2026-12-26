import test from "node:test";import assert from "node:assert/strict";
import {OBSERVATORY_TARGETS,PARKED_SCOPE,azimuthName,gameStarMap,registerGameStarTexture,skyAngles,skyMapPoint,skyTargetId,starDirection,telescopeDirection,telescopeTarget} from "../src/observatory-sky-model.ts";
import {skyField} from "../src/rooms/mansion/sky-scattering.ts";
import {celestialSample} from "../src/rooms/mansion/celestial.ts";
const near=(a,b,eps=1e-8)=>Math.abs(a-b)<eps;
test("star map inverses the exact live sky stereographic projection with north up",()=>{
 assert.deepEqual(starDirection(0,0),[0,1,0]);
 assert.deepEqual(starDirection(0,-3),[0,0,-1]);assert.equal(starDirection(0,3.1),null);assert.equal(starDirection(NaN,0),null);
 for(const [u,v] of [[1,2],[-1,-2],[0.2,-.6],[2.4,1.1]]){
  const d=starDirection(u,v);assert(near(Math.hypot(...d),1));const p=skyMapPoint(d);assert(near(p.x*3,u)&&near(p.y*3,v));
 }
 assert.equal(azimuthName(skyAngles([0,0,-1]).azimuth),"N");assert.equal(azimuthName(skyAngles([1,0,0]).azimuth),"E");
});
test("bounded map and target markers are actual bright procedural sky texture texels, not arbitrary coordinates",()=>{
 const field=skyField(256);assert(registerGameStarTexture(field,256));assert.equal(registerGameStarTexture(new Uint8Array(8),2),false);const map=gameStarMap();assert(map.points.length>80&&map.points.length<=256);
 const targets=Object.values(map.targets);assert.equal(targets.length,5);
 for(const star of [...map.points,...targets]){
  const x=Math.floor((((star.u%1)+1)%1)*256),y=Math.floor((((star.v%1)+1)%1)*256);
  assert(field[(y*256+x)*4+1]>=100);assert(near(star.intensity,field[(y*256+x)*4+1]/255));assert(skyAngles(star.direction).altitude>0);
 }
 assert.equal(azimuthName(skyAngles(map.targets.north.direction).azimuth),"N");
 assert.equal(azimuthName(skyAngles(map.targets.east.direction).azimuth),"E");
 assert(skyAngles(map.targets.zenith.direction).altitude>65);
});
test("Moon matches existing civil-clock sky and powered tracking parks when unavailable/off",()=>{
 const d=new Date(2026,11,26,22,0,0),moon=celestialSample(d),sample=telescopeTarget("moon",d);
 assert.deepEqual(sample.direction,moon.direction);assert.equal(sample.available,moon.moonVisible>.1);
 assert.deepEqual(telescopeDirection("moon",d,true,true),sample.available?moon.direction:PARKED_SCOPE);
 assert.deepEqual(telescopeDirection("south",d,false,true),PARKED_SCOPE);
 assert.deepEqual(telescopeDirection("south",d,true,false),PARKED_SCOPE);
 assert.deepEqual(telescopeDirection("south",d,true,true),gameStarMap().targets.south.direction);
 assert.deepEqual(telescopeTarget("north",d).direction,telescopeTarget("north",new Date(2026,11,27,12)).direction);
 assert.equal(OBSERVATORY_TARGETS.length,6);assert(skyTargetId("moon"));assert.equal(skyTargetId("unknown"),false);
});
