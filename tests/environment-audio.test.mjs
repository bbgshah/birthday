import test from "node:test";
import assert from "node:assert/strict";
import {sampleRoomEnvironment,ENVIRONMENTAL_SOURCES} from "../src/rooms/mansion/environment-audio.ts";
const channels=(power={},switches={})=>({housePower:{get:()=>power},
 ...Object.fromEntries(Object.entries(switches).map(([key,open])=>["tap:"+key,{get:()=>({open})}]))});
const state=channels({master:true,grounds:true,wellness:true},{"garden-fountain":true,"wellness-jets":true,bath:true});
test("open terrace is outdoors, detached glazed rooms filter wind and the cinema stays isolated",()=>{
 const p={x:-3.5,y:1.6,z:-21.75};
 assert.equal(sampleRoomEnvironment("observatory",p,state).outdoor,1);
 assert.equal(sampleRoomEnvironment("grounds",p,state).outdoor,1);
 assert.equal(sampleRoomEnvironment("conservatory",p,state).outdoor,.32);
 assert.equal(sampleRoomEnvironment("wellness",p,state).outdoor,.12);
 assert.equal(sampleRoomEnvironment("speaker-gallery",{...p,y:-8},state).underground,true);
 assert.equal(sampleRoomEnvironment("elevator",{...p,y:-8},state).outdoor,0);
});
test("water ambience follows synchronized pump supply, mechanical tap state and distance",()=>{
 const [f,w,b]=ENVIRONMENTAL_SOURCES;
 function get(side,source,ch=state){return sampleRoomEnvironment(side,source.position,ch).water.find(x=>x.id===source.id);}
 assert.ok(get("grounds",f).gain>.7&&get("wellness",w).gain>.7&&get("foyer",b).gain>.7);
 assert.equal(get("grounds",f,channels({grounds:false},{"garden-fountain":true})).gain,0);
 assert.equal(get("wellness",w,channels({master:false},{"wellness-jets":true})).gain,0);
 assert.ok(get("foyer",b,channels({master:false},{bath:true})).gain>.7);
 assert.equal(get("grounds",f,channels({},{"garden-fountain":false})).gain,0);
 const far={x:f.position.x+f.range+1,y:f.position.y,z:f.position.z};
 assert.equal(sampleRoomEnvironment("grounds",far,state).water[0].gain,0);
 assert.ok(get("grounds",w).gain<get("wellness",w).gain&&get("grounds",w).cutoff<get("wellness",w).cutoff);
 assert.ok(sampleRoomEnvironment("auditorium",{...f.position,y:-8},state).water.every(s=>s.gain===0));
 assert.ok(sampleRoomEnvironment("grounds",f.position,undefined).water.every(s=>s.gain===0));
});

test("quiet basement room tone is independent of outdoor water and follows branch power",()=>{
 const p={x:0,y:-12,z:0};
 const gallery=sampleRoomEnvironment("speaker-gallery",p,channels({powerRoom:true}));assert.equal(gallery.tone[0].id,"gallery-ventilation");assert.ok(gallery.water.every(s=>s.gain===0));
 assert.equal(sampleRoomEnvironment("speaker-gallery",p,channels({powerRoom:false})).tone.length,0);
 assert.equal(sampleRoomEnvironment("elevator",p,channels({lift:false})).tone.length,0);
 assert.equal(sampleRoomEnvironment("auditorium",p,channels({master:false})).tone.length,0);
});
