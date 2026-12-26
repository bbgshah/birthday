import test from "node:test";
import assert from "node:assert/strict";
import {wetSurfaceResponse,easeWetness} from "../src/rooms/mansion/wet-model.ts";
test("wet exterior stone and aggregate darken and retain authored dry roughness",()=>{
 for(const [kind,roughness] of [["stone",.4],["aggregate",.91]]){
  assert.deepEqual(wetSurfaceResponse(kind,roughness,0),{shade:1,roughness});
  const wet=wetSurfaceResponse(kind,roughness,1);
  assert.ok(wet.shade>.5&&wet.shade<.7&&wet.roughness<roughness);
  const intermediate=wetSurfaceResponse(kind,roughness,.5);
  assert.ok(intermediate.roughness>wet.roughness&&intermediate.shade>wet.shade);
 }
});
test("paving accumulates water and dries more slowly than rain stops",()=>{
 let value=0;
 for(let i=0;i<240;i++)value=easeWetness(value,true,1/60);
 assert.equal(value,1);
 for(let i=0;i<60;i++)value=easeWetness(value,false,1/60);
 assert.ok(value>.4&&value<.5);
 for(let i=0;i<500;i++)value=easeWetness(value,false,1/60);
 assert.equal(value,0);
});
