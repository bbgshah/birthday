import test from "node:test";
import assert from "node:assert/strict";
import {createPhoneRequestEpoch} from "../src/phone-request-epoch.ts";
test("a new request, stop/hide or reopen makes older async callbacks invalid",()=>{
 const gate=createPhoneRequestEpoch(),first=gate.next();
 assert.equal(gate.current(first),true);
 const second=gate.next();assert.equal(gate.current(first),false);assert.equal(gate.current(second),true);
 gate.invalidate();assert.equal(gate.current(second),false);
 const resumed=gate.next();assert.equal(gate.current(first),false);assert.equal(gate.current(second),false);assert.equal(gate.current(resumed),true);
});
