import test from "node:test";
import assert from "node:assert/strict";
import { estateFogRange,outdoorFogZone,easeFogExposure } from "../src/rooms/mansion/atmosphere-model.ts";
test("rain fog changes only open-weather areas and leaves nearby geometry clear",()=>{
  assert.deepEqual(estateFogRange(0,1),{near:36,far:135});
  assert.deepEqual(estateFogRange(1,0),{near:36,far:135});
  assert.deepEqual(estateFogRange(1,1),{near:10,far:65});
  assert.deepEqual(estateFogRange(.5,.5),{near:29.5,far:117.5});
  for(const zone of ["grounds","observatory"])assert.ok(outdoorFogZone(zone));
  for(const zone of ["conservatory","wellness","foyer","L1","L2","auditorium","archive",null])assert.equal(outdoorFogZone(zone),false);
  assert.deepEqual(estateFogRange(NaN,Infinity),{near:36,far:135});
});
test("doorway atmosphere blends smoothly and restores the exact original range",()=>{
  let x=0;
  for(let i=0;i<50;i++){const next=easeFogExposure(x,true,.05);assert.ok(next>=x&&next<=1);x=next;}
  assert.equal(x,1);
  assert.ok(easeFogExposure(1,false,.05)>.7);
  for(let i=0;i<50;i++)x=easeFogExposure(x,false,.05);
  assert.equal(x,0);
  assert.deepEqual(estateFogRange(1,x),{near:36,far:135});
});
