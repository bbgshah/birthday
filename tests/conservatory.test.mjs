import test from "node:test";
import assert from "node:assert/strict";
import {CONSERVATORY,CONSERVATORY_ENTRY,CONSERVATORY_LIGHT_Z,conservatoryWalls} from "../src/rooms/mansion/conservatory-layout.ts";

test("west annex occupies unbuilt ground and has a single clear entrance",()=>{
  const b=CONSERVATORY,d=CONSERVATORY_ENTRY;
  assert.ok(b.x1>-21 && b.x2<4 && b.z1>-38 && b.z2<42);
  assert.equal(b.x2,d.x);
  assert.ok(b.ridge>b.height && b.height>2.8);
  const walls=conservatoryWalls();
  assert.equal(walls.length,5);
  const east=walls.filter(w=>w.axis==="z"&&w.at===b.x2);
  assert.equal(east.length,2);
  assert.equal(east[0].to,d.z-d.width/2);
  assert.equal(east[1].from,d.z+d.width/2);
  assert.ok(d.width-.56>=1.5);
  for(const z of CONSERVATORY_LIGHT_Z)assert.ok(z>b.z1&&z<b.z2);
});
