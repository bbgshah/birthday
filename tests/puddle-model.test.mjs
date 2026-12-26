import test from "node:test";
import assert from "node:assert/strict";
import {puddleDepth,puddleField,pooledWeight} from "../src/rooms/mansion/puddle-model.ts";
test("pooled rain is sparse, grows with wetness, avoids vertical faces and restores dry",()=>{
 const n=128,p=puddleField(n);assert.deepEqual(p,puddleField(n));
 let early=0,late=0,covered=0;
 for(let i=0;i<p.length;i+=4){
  const depth=p[i]/255;
  assert.equal(pooledWeight(depth,0,1),0);assert.equal(pooledWeight(depth,1,0),0);
  early+=pooledWeight(depth,.55,1);late+=pooledWeight(depth,1,1);
  if(pooledWeight(depth,1,1)>.8)covered++;
 }
 assert.ok(late>early*2&&early>0);
 assert.ok(covered/(n*n)>.08&&covered/(n*n)<.65);
 for(const t of [0,.15,.51,.8,1]){
  assert.ok(Math.abs(puddleDepth(0,t)-puddleDepth(1,t))<1e-12);
  assert.ok(Math.abs(puddleDepth(t,0)-puddleDepth(t,1))<1e-12);
 }
});
