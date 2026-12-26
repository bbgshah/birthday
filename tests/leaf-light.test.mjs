import test from "node:test";
import assert from "node:assert/strict";
import { leafDaylightStrength,leafTransmission,LEAF_BACKSCATTER } from "../src/rooms/mansion/leaf-light-model.ts";
test("thin leaves transmit more daylight toward a backlit viewer than a frontlit viewer",()=>{
 assert.equal(leafTransmission(1,1.12),0);
 assert.ok(leafTransmission(-1,1.12)>leafTransmission(0,1.12));
 assert.equal(leafTransmission(-1,1.12),LEAF_BACKSCATTER.back);
 assert.ok(leafTransmission(-.5,1.12)>leafTransmission(.5,1.12));
 assert.equal(leafDaylightStrength(.035),0);
 assert.ok(leafDaylightStrength(.526)<leafDaylightStrength(1.12));
 assert.equal(leafDaylightStrength(NaN),0);
 assert.ok(leafTransmission(-5,2)<=LEAF_BACKSCATTER.back);
});
