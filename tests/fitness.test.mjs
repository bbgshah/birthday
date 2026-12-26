import test from "node:test";
import assert from "node:assert/strict";
import {createFitnessRhythm,BEAT_SECONDS,RHYTHM_BEATS,ROUND_SECONDS} from "../src/rooms/mansion/fitness-rhythm.ts";
import {FITNESS,FITNESS_ENTRY,FITNESS_CAPTURE,FITNESS_BIKES,FITNESS_TREADMILLS,FITNESS_LIGHTS,fitnessWalls} from "../src/rooms/mansion/fitness-layout.ts";
import {campusPlotEntrance,campusPathAt} from "../src/rooms/mansion/campus-layout.ts";
import {annexAtPoint,annexSupplyBounds,annexLightFade} from "../src/rooms/mansion/annex-lighting.ts";
import {chooseEstateProbe,REFLECTION_ROOMS} from "../src/rooms/mansion/reflection-probes.ts";
import {CORE_BOUNDS} from "../src/rooms/mansion/core-bounds.ts";
const advance=(g,time)=>{const n=Math.ceil(time/.01);for(let i=0;i<n;i++)g.step(time/n);};
test("A complete deterministic virtual round allows one score per beat",()=>{
 const g=createFitnessRhythm();assert.equal(g.tap(),false);g.start();assert.equal(g.tap(),false);
 advance(g,BEAT_SECONDS/2);
 for(let b=0;b<RHYTHM_BEATS;b++){assert.equal(g.tap(),true);assert.equal(g.tap(),false);if(b<RHYTHM_BEATS-1)advance(g,BEAT_SECONDS);}
 advance(g,BEAT_SECONDS);assert.equal(g.state().hits,RHYTHM_BEATS);assert.equal(g.state().complete,true);assert.equal(g.state().active,false);assert.equal(g.state().elapsed,ROUND_SECONDS);assert.equal(g.tap(),false);
});
test("Invalid time, oversized stalled frame and cancellation are bounded",()=>{
 const g=createFitnessRhythm();g.start();const initial=g.state();
 for(const dt of [NaN,Infinity,-2,0])g.step(dt);assert.deepEqual(g.state(),initial);
 g.step(500);assert.ok(g.state().elapsed<=.15);g.cancel();assert.equal(g.state().elapsed,0);assert.equal(g.state().hits,0);assert.equal(g.tap(),false);
});
test("Fitness occupies only reserved southwest plot and connects through a clear north doorway",()=>{
 assert.deepEqual([FITNESS.x1,FITNESS.x2,FITNESS.z1,FITNESS.z2],[-18,-4,62.5,74.5]);
 assert.deepEqual(FITNESS_ENTRY,campusPlotEntrance("fitness"));assert.equal(FITNESS_ENTRY.z,62.5);
 assert.equal(campusPathAt(FITNESS_ENTRY.x,62.25),true);
 assert.ok(fitnessWalls().filter(w=>w.axis==="x"&&w.at===FITNESS.z1).every(w=>w.to<=FITNESS_ENTRY.x-FITNESS_ENTRY.width/2||w.from>=FITNESS_ENTRY.x+FITNESS_ENTRY.width/2));
 for(const e of [...FITNESS_BIKES,...FITNESS_TREADMILLS])assert.ok(e.x-.6>FITNESS.x1&&e.x+.6<FITNESS.x2&&e.z-1.2>FITNESS.z1&&e.z+1.2<FITNESS.z2&&Math.abs(e.x-FITNESS_ENTRY.x)>3);
});
test("Baked fixture annex, local reflection selection and doorway hysteresis are coherent",()=>{
 assert.equal(annexAtPoint(...FITNESS_CAPTURE),"fitness");
 assert.equal(annexLightFade("fitness",-11,1,60.5),0);const supply=annexSupplyBounds("fitness");assert.ok(supply.z1<FITNESS.z1&&supply.z2>FITNESS.z2);
 assert.ok(FITNESS_LIGHTS.every(p=>p.y<FITNESS.height&&p.x>FITNESS.x1&&p.x<FITNESS.x2&&p.z>FITNESS.z1&&p.z<FITNESS.z2));
 assert.ok(REFLECTION_ROOMS.includes("fitness"));
 assert.equal(chooseEstateProbe("campus",1.65,...[FITNESS_CAPTURE[0],FITNESS_CAPTURE[2]],"fitness",CORE_BOUNDS,4.2),"fitness");
 assert.equal(chooseEstateProbe("fitness",1.65,FITNESS_ENTRY.x,62.25,"campus",CORE_BOUNDS,4.2),"fitness");
});
