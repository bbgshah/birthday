import test from "node:test";
import assert from "node:assert/strict";
import {wetSurfaceResponse,wetSurfaceKind,rainNormalScale} from "../src/rooms/mansion/wet-model.ts";
test("rain darkens outdoor greenery but roughens exposed water instead of polishing it",()=>{
 for(const [kind,dry] of [["foliage",.94],["turf",.98],["bark",.98],["water",.14]]){
  assert.ok(wetSurfaceKind(kind));
  assert.deepEqual(wetSurfaceResponse(kind,dry,0),{shade:1,roughness:dry});
  const wet=wetSurfaceResponse(kind,dry,1);
  assert.ok(wet.shade<1);
  assert.ok(kind==="water"?wet.roughness>dry:wet.roughness<dry);
 }
 assert.equal(wetSurfaceKind("indoor"),false);
 assert.equal(wetSurfaceKind(null),false);
 assert.equal(rainNormalScale(0),1);
 assert.equal(rainNormalScale(1),1.62);
 assert.equal(rainNormalScale(NaN),1);
});
