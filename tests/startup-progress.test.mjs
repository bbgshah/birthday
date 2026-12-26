import test from "node:test";
import assert from "node:assert/strict";
import {startupWatch,STARTUP_STAGES} from "../src/startup-progress.ts";
test("legitimate sequential startup progress resets stall budget, never absolute cap",()=>{
 const w=startupWatch(0,45,150);
 assert.equal(w.expired(44),null);
 assert.ok(w.report("renderer",40));assert.equal(w.expired(84),null);
 assert.ok(w.report("geometry",80));assert.equal(w.expired(124),null);
 assert.ok(w.report("lighting",120));assert.equal(w.expired(149),null);
 assert.equal(w.expired(150),"total");
 assert.ok(STARTUP_STAGES.includes("ready"));
});
test("duplicate or backwards progress cannot keep a stalled startup alive",()=>{
 const w=startupWatch(0,45,150);w.report("geometry",20);
 assert.equal(w.report("geometry",60),false);assert.equal(w.report("renderer",61),false);
 assert.equal(w.expired(64),null);assert.equal(w.expired(65),"stalled");
});
