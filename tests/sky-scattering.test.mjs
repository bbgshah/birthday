import test from "node:test";
import assert from "node:assert/strict";
import {aerosolPhase,rayleighPhase,cirrusAt,cirrusField} from "../src/rooms/mansion/sky-scattering.ts";
test("atmospheric phase lobes are bounded, directional and finite at the solar disc",()=>{
 assert.ok(Math.abs(aerosolPhase(1)-1)<1e-12);
 assert.ok(aerosolPhase(Math.cos(Math.PI/6))>aerosolPhase(.5));
 assert.ok(aerosolPhase(.5)>aerosolPhase(0)&&aerosolPhase(0)>aerosolPhase(-1));
 assert.equal(rayleighPhase(-1),rayleighPhase(1));
 assert.equal(rayleighPhase(0),.5);
});
test("cirrus filaments are seamless, deterministic, anisotropic and sparse",()=>{
 for(const t of [-.2,0,.13,.51,.91,1.3]){
  assert.ok(Math.abs(cirrusAt(0,t)-cirrusAt(1,t))<1e-12);
  assert.ok(Math.abs(cirrusAt(t,0)-cirrusAt(t,1))<1e-12);
 }
 const n=128,p=cirrusField(n);assert.deepEqual(p,cirrusField(n));
 let dx=0,dy=0,bright=0;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const at=(x,y)=>p[((x+n)%n)+n*((y+n)%n)];
  dx+=Math.abs(at(x,y)-at(x+1,y));dy+=Math.abs(at(x,y)-at(x,y+1));
  if(at(x,y)>100)bright++;
 }
 assert.ok(dy>dx*1.45,{dx,dy});
 assert.ok(bright>n*n*.015&&bright<n*n*.45,{bright});
});
