import test from "node:test";
import assert from "node:assert/strict";
import {LIGHTING_DIMMERS,LIGHTING_SCENES,LightingSceneModel,validLightingRequest,validLightingPhase,lightingSceneGuestPatch,sameLightingWire} from "../src/rooms/mansion/lighting-scene-model.ts";
import {changes,mergeState} from "../src/party-state.ts";
import {interiorReflectionExposure} from "../src/rooms/mansion/reflection-exposure.ts";
const near=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
const values=m=>LIGHTING_DIMMERS.map(k=>m.factor(k));

test("six named presets fade normalized fixture energy atomically while the film retains studio wash",()=>{
 const m=new LightingSceneModel();assert.deepEqual(values(m),[1,1,1,1]);
 for(const preset of Object.values(LIGHTING_SCENES))assert.ok(preset.levels.every(n=>n>=0&&n<=1)&&preset.duration>=1000&&preset.duration<=5000);
 m.begin(["film-1","film"],100);assert.deepEqual(values(m),[1,1,1,1]);
 let prev=values(m);for(let i=1;i<=20;i++){
  m.advance(100+i*LIGHTING_SCENES.film.duration/20);const next=values(m);
  assert.ok(next.every((v,j)=>v<=prev[j]+1e-9));prev=next;
 }
 assert.equal(m.fading,false);values(m).forEach((v,i)=>near(v,LIGHTING_SCENES.film.levels[i]));
 assert.ok(m.factor("auditorium")<.1&&m.factor("hallPendant")===0&&m.factor("studioStrip")>.5);
});

test("switching scenes mid-fade is continuous and reduced motion uses the target without changing the shared phase",()=>{
 const m=new LightingSceneModel();m.begin(["a","preShow"],0);m.advance(1400);
 const before=values(m);m.begin(["b","film"],1400);assert.deepEqual(values(m),before);
 const wire=m.phaseWire();for(const [i,key] of LIGHTING_DIMMERS.entries())near(m.factor(key,true),LIGHTING_SCENES.film.levels[i]);
 assert.deepEqual(m.phaseWire(),wire);
 m.advance(1400+LIGHTING_SCENES.film.duration);assert.equal(m.fading,false);
 const settled=values(m);m.advance(0);assert.deepEqual(values(m),settled);
});

test("manual physical breaker edits reset their specific dimmer immediately and other fades continue",()=>{
 const m=new LightingSceneModel();m.begin(["film-2","film"],0);m.advance(1200);
 const studioBefore=m.factor("studioStrip"),ceilingBefore=m.factor("studioCeiling");
 m.manual("auditorium",1200);assert.equal(m.factor("auditorium"),1);assert.equal(m.factor("hallPendant"),1);
 near(m.factor("studioStrip"),studioBefore);near(m.factor("studioCeiling"),ceilingBefore);assert.equal(m.active,"custom");
 m.advance(1800);assert.equal(m.factor("auditorium"),1);assert.ok(m.factor("studioStrip")<studioBefore);
 const strip=m.factor("studioStrip");m.manual("studioCeiling",1800);assert.equal(m.factor("studioCeiling"),1);near(m.factor("studioStrip"),strip);
 m.advance(4600);near(m.factor("studioStrip"),.52);assert.equal(m.fading,false);
});

test("late join, authoritative phase, reversal and stale packet rejection retain synchronized light output",()=>{
 const host=new LightingSceneModel(),guest=new LightingSceneModel();
 host.begin(["host-film","film"],100);host.advance(1840);
 assert.ok(guest.sync(host.requestWire(),host.phaseWire(),20000));values(host).forEach((v,i)=>near(v,values(guest)[i]));
 const old=host.phaseWire();host.advance(2340);guest.advance(20500);values(host).forEach((v,i)=>near(v,values(guest)[i]));
 const before=values(guest);assert.equal(guest.sync(host.requestWire(),old,20500),false);assert.deepEqual(values(guest),before);
 host.manual("studioStrip",2340);assert.ok(guest.sync(host.requestWire(),host.phaseWire(),20500));assert.equal(guest.factor("studioStrip"),1);assert.equal(guest.active,"custom");
 host.begin(["host-entry","entry"],2340);host.advance(2740);
 assert.ok(guest.sync(host.requestWire(),host.phaseWire(),20900));values(host).forEach((v,i)=>near(v,values(guest)[i]));
 host.advance(3740);assert.ok(guest.sync(host.requestWire(),host.phaseWire(),20900));assert.equal(guest.fading,false);
});

test("guest patches can request a scene and ordinary breaker changes but cannot publish a fade phase",()=>{
 const host=new LightingSceneModel(),guest=new LightingSceneModel();guest.begin(["guest-intermission","intermission"],100);
 const base={master:true,auditorium:true,studioCeiling:true,cinemaAV:true,lightingRequest:host.requestWire(),lightingPhase:host.phaseWire()};
 const next={...base,auditorium:false,lightingRequest:guest.requestWire(),lightingPhase:guest.phaseWire()};
 const delta=lightingSceneGuestPatch(changes(base,next));
 assert.deepEqual(delta,{auditorium:false,lightingRequest:["guest-intermission","intermission"]});
 const merged=mergeState(base,delta);assert.equal(merged.master,true);assert.equal(merged.cinemaAV,true);
 assert.ok(sameLightingWire(merged.lightingPhase,base.lightingPhase));
 assert.deepEqual(lightingSceneGuestPatch({lightingRequest:["bad","nonsense"],lightingPhase:guest.phaseWire(),studio:true}),{studio:true});
 assert.equal(validLightingRequest(["","film"]),false);assert.equal(validLightingRequest(["id","film"]),true);
 const phase=guest.phaseWire();assert.equal(validLightingPhase(phase),true);
 for(const i of [2,6,10,11]){const malformed=phase.slice();malformed[i]=Infinity;assert.equal(validLightingPhase(malformed),false);}
 assert.equal(guest.sync(["other","film"],phase,200),false);
});

test("reflection gains follow continuous local dimmer energy but retain exact breaker endpoints",()=>{
 near(interiorReflectionExposure("cinema",0),.18);near(interiorReflectionExposure("cinema",1),1);
 near(interiorReflectionExposure("cinema",.5),.59);
 near(interiorReflectionExposure("studio",0,0),.20);near(interiorReflectionExposure("studio",1,1),1);
 near(interiorReflectionExposure("studio",.5,0),.49);
 near(interiorReflectionExposure("studio",0,.5),.31);
});
