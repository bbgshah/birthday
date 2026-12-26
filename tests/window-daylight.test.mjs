import test from "node:test";
import assert from "node:assert/strict";
import {
 curtainSkyTransmission,suiteWindowWeights,sampleSuiteSky,SUITE_SKY_ROOMS,WELLNESS_SKYLIGHT,
 wellnessSkylightFill,spaPrivacyFill,SPA_PRIVACY_APERTURE,SPA_LOUNGE_Z,rectangularSky,volumeWeight,
} from "../src/rooms/mansion/window-daylight-model.ts";
import {WELLNESS} from "../src/rooms/mansion/wellness-layout.ts";
import {SPA} from "../src/rooms/mansion/spa-layout.ts";
const up={x:0,y:1,z:0},south={x:0,y:0,z:1};
test("synchronized curtain opening has monotonic diffuse transmission and remains room-owned",()=>{
 const closed=curtainSkyTransmission(0),open=curtainSkyTransmission(.87);
 assert.ok(closed<.1&&open>.85&&open<1);
 for(let f=0;f<1;f+=.01)assert.ok(curtainSkyTransmission(f+.01)>=curtainSkyTransmission(f));
 const walls={west:.9,east:.8,north:.4,south:.5},openAll=[open,open,open,open];
 for(const [i,r] of SUITE_SKY_ROOMS.entries()){
  const p={x:(r.x1+r.x2)/2,y:4.25,z:(r.z1+r.z2)/2};
  assert.deepEqual(suiteWindowWeights(p),Array.from({length:4},(_,j)=>i===j?1:0));
  const baseline=sampleSuiteSky(p,walls,openAll,openAll);
  let other=[...openAll];other[(i+1)%4]=closed;
  assert.deepEqual(sampleSuiteSky(p,walls,other,other),baseline);
  const shut=[...openAll];shut[i]=closed;
  assert.ok(sampleSuiteSky(p,walls,shut,shut).fill<baseline.fill*.45);
  assert.equal(sampleSuiteSky({...p,y:.1},walls,openAll,openAll).mask,0);
  assert.equal(sampleSuiteSky({...p,y:-14},walls,openAll,openAll).fill,0);
  assert.equal(sampleSuiteSky({...p,y:9},walls,openAll,openAll).fill,0);
 }
 assert.equal(suiteWindowWeights({x:18,y:5,z:9}).reduce((a,b)=>a+b,0),0);
});
test("wellness skylight uses real central aperture, soft bright area under glass and no exterior leak",()=>{
 assert.equal(WELLNESS_SKYLIGHT.halfWidth,1.80);assert.equal(WELLNESS_SKYLIGHT.y,WELLNESS.height+.04);
 const center={x:WELLNESS.x,y:.04,z:WELLNESS.z};
 const side={x:WELLNESS.x2-.5,y:.04,z:WELLNESS.z};
 assert.ok(wellnessSkylightFill(center,up)>wellnessSkylightFill(side,up)*1.25);
 assert.ok(wellnessSkylightFill(center,up)>wellnessSkylightFill(center,{x:0,y:-1,z:0})*1.5);
 assert.equal(wellnessSkylightFill({...center,x:WELLNESS.x2+1},up),0);
 assert.equal(wellnessSkylightFill({...center,y:-14},up),0);
 assert.equal(wellnessSkylightFill({...center,y:WELLNESS.height+1},up),0);
});
test("opaque spa only receives its real south privacy aperture in the lounge",()=>{
 assert.equal(SPA_PRIVACY_APERTURE.z,SPA.z2);
 const lounge={x:SPA.x,y:1.1,z:SPA.z2-.7},cabin={x:SPA.x,y:1.1,z:SPA_LOUNGE_Z-.5};
 assert.equal(volumeWeight(cabin,SPA),1);assert.equal(spaPrivacyFill(cabin,south),0);
 assert.ok(spaPrivacyFill(lounge,south)>.08);
 assert.ok(spaPrivacyFill(lounge,south)>spaPrivacyFill(lounge,{x:0,y:0,z:-1})*2);
 assert.equal(spaPrivacyFill({...lounge,z:SPA.z2+1},south),0);
 assert.equal(spaPrivacyFill({...lounge,y:-14},south),0);
 assert.equal(spaPrivacyFill({...lounge,y:5},south),0);
});
test("rectangular sky solid-angle approximation has finite bounded near field and soft distance falloff",()=>{
 let previous=Infinity;
 for(const d of [0,.01,.12,.25,.5,1,2,5,10,25]){
  const result=rectangularSky(d,0,0,1.8,7.4,([,y])=>y,.82);
  assert.ok(Number.isFinite(result)&&result>=0&&result<=.82);
  assert.ok(result<=previous+1e-9);previous=result;
 }
 const a=rectangularSky(2,0,0,1.8,7.4,([,y])=>y,.82);
 const b=rectangularSky(2,3,0,1.8,7.4,([,y])=>y,.82);
 assert.ok(a>b&&b>0);
});
