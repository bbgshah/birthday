import test from "node:test";
import assert from "node:assert/strict";
import {createArcadeGame} from "../src/rooms/mansion/arcade-games.ts";
import {ARCADE,ARCADE_CABINETS,ARCADE_ENTRY,ARCADE_PATH,ARCADE_CAPTURE,ARCADE_LIGHTS,arcadeWalls} from "../src/rooms/mansion/arcade-layout.ts";
import {annexAtPoint,annexLightFade,annexSupplyBounds} from "../src/rooms/mansion/annex-lighting.ts";
import {chooseEstateProbe,REFLECTION_ROOMS} from "../src/rooms/mansion/reflection-probes.ts";
import {CAMPUS_PLOTS,campusPlotEntrance,campusPathAt} from "../src/rooms/mansion/campus-layout.ts";
import {CORE_BOUNDS} from "../src/rooms/mansion/core-bounds.ts";
import {lawnDetailAllowed} from "../src/rooms/mansion/ground-surface.ts";
const advance=(game,seconds)=>{const n=Math.ceil(seconds/.01);for(let i=0;i<n;i++)game.tick(seconds/n);};
const until=(g,phase)=>{for(let i=0;i<2000;i++){if(g.view().phase===phase)return;g.tick(.01);}assert.fail("phase "+phase+" not reached");};
test("Pulse Line completes all five skill stages and preserves session best",()=>{
 const g=createArcadeGame("pulse",()=>.1);assert.equal(g.press(2),false);assert.ok(g.press(4));
 for(let i=0;i<5;i++){
  assert.equal(g.view().round,i+1);
  for(let n=0;n<200&&g.view().meter>.50;n++)g.tick(.003);
  assert.ok(g.view().meter<.52);assert.ok(g.press(1));assert.equal(g.press(1),false);
  until(g,i===4?"done":"play");
 }
 assert.ok(g.view().score>=480);assert.equal(g.view().best,g.view().score);
 const best=g.view().best;assert.ok(g.press(4));assert.equal(g.view().score,0);assert.equal(g.view().best,best);
});
test("Pattern Vault presents numbered cues, tracks exact growing sequence and rejects early/mismatched input",()=>{
 let i=0;const g=createArcadeGame("memory",()=>[.02,.35,.60,.90,.26][i++]);
 g.press(4);
 const expected=[0,1,2,3,1];
 for(let round=1;round<=5;round++){
  assert.equal(g.view().phase,"show");
  assert.equal(g.view().cue,0);assert.equal(g.press(0),false);assert.equal(g.press(4),false);
  until(g,"play");assert.equal(g.view().cue,-1);
  for(const b of expected.slice(0,round))assert.ok(g.press(b));
  until(g,round===5?"done":"show");
 }
 assert.equal(g.view().score,450);assert.equal(g.view().best,450);
 const bad=createArcadeGame("memory",()=>.01);bad.press(4);until(bad,"play");bad.press(3);assert.equal(bad.view().phase,"done");assert.equal(bad.view().score,0);
});
test("Signal Rush early press, actual cue, wrong button, expiry and bounded score",()=>{
 const g=createArcadeGame("reaction",()=>.51);g.press(4);assert.equal(g.view().phase,"wait");g.press(1);assert.equal(g.view().score,0);
 until(g,"wait");until(g,"play");assert.equal(g.view().cue,2);advance(g,.18);g.press(2);assert.ok(g.view().score>=80);
 let total=g.view().score;until(g,"wait");until(g,"play");g.press(3);assert.equal(g.view().score,total);
 until(g,"wait");until(g,"play");advance(g,1.6);assert.equal(g.view().score,total);assert.equal(g.view().phase,"feedback");
 until(g,"wait");until(g,"play");g.press(2);until(g,"done");assert.ok(g.view().score<=200);
});
test("Local power/departure stop clears live challenge, invalid inputs and time cannot mutate",()=>{
 const g=createArcadeGame("reaction",()=>NaN);g.press(4);
 const before=g.view();for(const dt of [-1,NaN,Infinity,0])g.tick(dt);for(const b of [-1,NaN,Infinity,3.5,5])assert.equal(g.press(b),false);
 assert.deepEqual(g.view(),before);g.stop();assert.equal(g.view().phase,"idle");assert.equal(g.view().cue,-1);
});
test("Assigned campus plot, entrance path, fixture and room capture geometry are consistent",()=>{
 assert.deepEqual([ARCADE.x1,ARCADE.x2,ARCADE.z1,ARCADE.z2],[22.2,35.8,46.5,58.5]);
 assert.deepEqual(ARCADE_ENTRY,campusPlotEntrance("arcade"));assert.deepEqual(ARCADE_PATH,campusPlotEntrance("arcade").path);assert.ok(campusPathAt(29,58.75));
 assert.equal(ARCADE_PATH.x,ARCADE_ENTRY.x);assert.equal(ARCADE_PATH.width,ARCADE_ENTRY.width);
 assert.ok(ARCADE_PATH.z-ARCADE_PATH.depth/2<=58.5&&ARCADE_PATH.z+ARCADE_PATH.depth/2>=59);
 assert.ok(arcadeWalls().filter(w=>w.at===ARCADE.z2).every(w=>w.to<=27.7||w.from>=30.3));
 assert.equal(ARCADE_CABINETS.length,3);
 for(const c of ARCADE_CABINETS)assert.ok(c.x-1>ARCADE.x1&&c.x+1<ARCADE.x2&&c.z-.7>ARCADE.z1&&c.z+3.2<ARCADE.z2);
 assert.ok(ARCADE_LIGHTS.every(l=>l.y<ARCADE.height&&l.x>ARCADE.x1&&l.x<ARCADE.x2));
 assert.equal(annexAtPoint(...ARCADE_CAPTURE),"arcade");assert.equal(annexLightFade("arcade",29,1,60.5),0);
 const b=annexSupplyBounds("arcade");assert.ok(b.x1<ARCADE.x1&&b.z2>ARCADE.z2);
 assert.ok(REFLECTION_ROOMS.includes("arcade"));
 assert.equal(chooseEstateProbe("garden",1.65,29,54.2,"arcade",CORE_BOUNDS,4.2),"arcade");
 assert.equal(chooseEstateProbe("arcade",1.65,29,58.65,"campus",CORE_BOUNDS,4.2),"arcade");
 assert.equal(lawnDetailAllowed(29,54.2,{x1:-21,x2:57,z1:-35,z2:78},CORE_BOUNDS),false);
});
