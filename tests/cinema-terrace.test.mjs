import test from "node:test";
import assert from "node:assert/strict";
import {CAMPUS_PLOTS,campusPathAt} from "../src/rooms/mansion/campus-layout.ts";
import {TERRACE,TERRACE_ENTRY,TERRACE_SEATS,TERRACE_SCREEN,TERRACE_LIGHTS,TERRACE_PLANTERS,TERRACE_CONSOLE,TERRACE_CAPTURE,terraceInside,terraceRouteClear,terraceBakeOccluders} from "../src/rooms/mansion/terrace-layout.ts";
import {screeningCanvasSize,screeningFileKind,screeningVideoAllowed} from "../src/rooms/mansion/screening-layout.ts";
test("terrace uses only its reserved campus plot and connects to promenade",()=>{
 assert.deepEqual(CAMPUS_PLOTS.terrace,{x1:TERRACE.x1,x2:TERRACE.x2,z1:TERRACE.z1,z2:TERRACE.z2});
 assert.equal(TERRACE_ENTRY.z,TERRACE.z2);assert.ok(campusPathAt(TERRACE_ENTRY.x,59.2));
 for(let z=47.85;z<=59.2;z+=.1)assert.ok(terraceRouteClear(TERRACE_ENTRY.x,z),`clear aisle at ${z}`);
 assert.ok(terraceInside({x:TERRACE.x,y:1.6,z:TERRACE.z}));
 assert.equal(terraceInside({x:18,y:1.6,z:TERRACE.z}),false);
});
test("each of eight physical loungers is reachable and has collision-free standing exit",()=>{
 assert.equal(TERRACE_SEATS.length,8);
 for(const p of TERRACE_SEATS){
  assert.equal(terraceRouteClear(p.x,p.z),false);
  assert.ok(terraceRouteClear(p.x,p.z-1.16));
 }
 assert.ok(TERRACE_PLANTERS.every(p=>!terraceRouteClear(p.x,p.z)));
 assert.equal(terraceRouteClear(TERRACE_CONSOLE.x,TERRACE_CONSOLE.z),false);
 assert.equal(terraceRouteClear(TERRACE_SCREEN.x,TERRACE_SCREEN.z),false);
});
test("outdoor screen is sixteen by nine, all baked fixtures fit the plot and screen blocks rays",()=>{
 assert.ok(Math.abs(TERRACE_SCREEN.width/TERRACE_SCREEN.height-16/9)<1e-8);
 assert.equal(TERRACE_LIGHTS.length,6);
 for(const p of TERRACE_LIGHTS)assert.ok(terraceInside(p));
 const [wall]=terraceBakeOccluders();assert.ok(wall.min[0]<TERRACE_SCREEN.x&&wall.max[0]>TERRACE_SCREEN.x);
 assert.ok(wall.max[1]>=TERRACE_SCREEN.bottom+TERRACE_SCREEN.height);
});
test("local media reuses existing bounded mobile and desktop decode budget",()=>{
 assert.deepEqual(screeningCanvasSize(true),{w:640,h:360,fps:15});
 assert.equal(screeningFileKind({type:"video/mp4",name:"my video.mp4",size:100000}),"video");
 assert.equal(screeningFileKind({type:"audio/mp3",name:"track.mp3",size:1000}),null);
 assert.equal(screeningVideoAllowed(3840,2160,true),false);
 assert.equal(screeningVideoAllowed(1920,1080,true),true);
});

import {chooseEstateProbe,REFLECTION_ROOMS,reflectionFixtureForRow} from "../src/rooms/mansion/reflection-probes.ts";
import {reflectionCircuit,reflectionExposure} from "../src/rooms/mansion/reflection-exposure.ts";
import {outdoorFogZone} from "../src/rooms/mansion/atmosphere-model.ts";
import {estateShadowFocus} from "../src/rooms/mansion/shadow-focus.ts";
import {CORE_BOUNDS} from "../src/rooms/mansion/core-bounds.ts";
test("terrace selects its own unboxed outdoor capture and independently powered night response",()=>{
 assert.deepEqual(TERRACE_CAPTURE,[47,1.65,53.1]);assert.ok(terraceInside({x:47,y:1.65,z:53.1}));
 assert.ok(REFLECTION_ROOMS.includes("terrace"));
 assert.equal(chooseEstateProbe("campus",1.65,47,53.1,"terrace",CORE_BOUNDS,4.2),"terrace");
 assert.equal(chooseEstateProbe("terrace",1.65,47,58.7,"campus",CORE_BOUNDS,4.2),"terrace");
 assert.equal(chooseEstateProbe("terrace",1.65,47,60.5,"campus",CORE_BOUNDS,4.2),"campus");
 assert.equal(reflectionCircuit("terrace",47,53.1),"terrace");
 assert.ok(reflectionExposure("terrace",0,true)>reflectionExposure("terrace",0,false));
 assert.equal(outdoorFogZone("terrace"),true);
 const focus=estateShadowFocus("terrace",47,53.1,1);assert.equal(focus.group,"grounds");assert.ok(Math.abs(focus.x-47)<5&&Math.abs(focus.z-53.1)<5);
});
test("each reflection row receives only its actual matching room fixture tag",()=>{
 assert.equal(reflectionFixtureForRow("terrace",{terrace:true}),true);
 assert.equal(reflectionFixtureForRow("terrace",{campus:true}),false);
 assert.equal(reflectionFixtureForRow("fitness",{fitness:true}),true);
 assert.equal(reflectionFixtureForRow("arcade",{arcade:true}),true);
 assert.equal(reflectionFixtureForRow("terrace",{terrace:"true"}),false);
 assert.equal(reflectionFixtureForRow("terrace",Object.create({terrace:true})),false);
});
