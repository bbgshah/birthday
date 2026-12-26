import test from "node:test";
import assert from "node:assert/strict";
import {linearEmitterSamples,spotAngularFalloff,fixtureFalloff,ownedBounceEnergy} from "../src/rooms/mansion/fixture-energy.ts";
test("linear aperture integration preserves luminous weight and actual optical length",()=>{
 for(const length of [.605,.745,2]){
  const samples=linearEmitterSamples(length);
  assert.equal(samples.length,3);
  assert.ok(Math.abs(samples.reduce((s,p)=>s+p.weight,0)-1)<1e-12);
  assert.equal(samples[0].offset,-samples[2].offset);
  assert.ok(samples.every(p=>Math.abs(p.offset)<length/2&&p.weight>0));
  assert.ok(Math.abs(samples.reduce((s,p)=>s+p.weight*p.offset,0))<1e-12);
  // Integrates the second spatial moment of a continuous line.
  assert.ok(Math.abs(samples.reduce((s,p)=>s+p.weight*p.offset**2,0)-length**2/12)<1e-12);
 }
 assert.deepEqual(linearEmitterSamples(0),[{offset:0,weight:1}]);
});
test("spot profile is bounded, smooth at both edges and matches the original kernel",()=>{
 for(let i=-10;i<=110;i++){
  const x=i/100,c=Math.max(0,Math.min(1,(x-.4)/(.9-.4)));
  assert.equal(spotAngularFalloff(x,.4,.9),c*c*(3-2*c));
 }
 assert.equal(spotAngularFalloff(.4,.4,.9),0);
 assert.equal(spotAngularFalloff(.9,.4,.9),1);
 assert.equal(fixtureFalloff(5,5),0);
});

test("secondary diffuse bounce stays inside the same circuit region",()=>{
 const energy=[3,7,6,4,0],owners=[1,1,2,0,2];
 assert.equal(ownedBounceEnergy(energy,owners,0,1),5);
 assert.equal(ownedBounceEnergy(energy,owners,1,0),3);
 assert.equal(ownedBounceEnergy(energy,owners,1,2),0);
 assert.equal(ownedBounceEnergy(energy,owners,2,3),0);
 assert.equal(ownedBounceEnergy(energy,owners,3,3),0);
 assert.equal(ownedBounceEnergy(energy,owners,2,4),0);
});
