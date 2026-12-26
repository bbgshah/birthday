import test from "node:test";
import assert from "node:assert/strict";
import {shadowRefreshGate} from "../src/rooms/mansion/shadow-refresh.ts";
test("static sunlight shadows update only for a visible view or meaningful sun movement",()=>{
 const g=shadowRefreshGate();
 assert.equal(g.shouldRefresh(false,0,0,0),false);
 assert.equal(g.shouldRefresh(true,0,0,1),true);
 assert.equal(g.shouldRefresh(true,.001,0,20),false);
 assert.equal(g.shouldRefresh(true,.0045,0,30),true);
 assert.equal(g.shouldRefresh(false,1,0,100),false);
 assert.equal(g.shouldRefresh(true,1,0,101),true);
 g.reset();assert.equal(g.shouldRefresh(true,1,0,102),true);
});
test("curtain motion invalidates cached shadows but is throttled and retains final pose",()=>{
 const g=shadowRefreshGate();
 assert.equal(g.shouldRefresh(true,1,0,0),true);
 assert.equal(g.shouldRefresh(true,1,1,16),false);
 assert.equal(g.shouldRefresh(true,1,2,80),false);
 assert.equal(g.shouldRefresh(true,1,3,100),true);
 assert.equal(g.shouldRefresh(true,1,4,115),false);
 assert.equal(g.shouldRefresh(true,1,4,200),true);
 assert.equal(g.shouldRefresh(true,1,4,300),false);
});
