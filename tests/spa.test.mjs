import test from "node:test";
import assert from "node:assert/strict";
import {SPA,SPA_ENTRY,SPA_SAUNA,SPA_STEAM,SPA_SEATS,SPA_LIGHTS,inSpa,spaWallSpans,spaSteamBudget,spaSteamPuff} from "../src/rooms/mansion/spa-layout.ts";
import {CAMPUS_PLOTS,CAMPUS_CROSS_PATHS,campusPathAt,campusLawnDetailAllowed} from "../src/rooms/mansion/campus-layout.ts";
import {sampleRoomEnvironment} from "../src/rooms/mansion/environment-audio.ts";
test("spa occupies only its reserved campus plot and a flush approach joins crosswalk",()=>{
 for(const k of ["x1","x2","z1","z2"])assert.equal(SPA[k],CAMPUS_PLOTS.spa[k]);
 assert.equal(SPA_ENTRY.z,SPA.z2);assert.equal(SPA_ENTRY.sign,1);
 assert.ok(campusPathAt(SPA_ENTRY.x,CAMPUS_CROSS_PATHS[1].z));
 assert.ok(!campusLawnDetailAllowed(SPA.x,SPA.z));
 for(const chamber of [SPA_SAUNA,SPA_STEAM]){
  assert.ok(inSpa(SPA,chamber.x,chamber.z));
  const spans=spaWallSpans(chamber.x1,chamber.x2,chamber.doorX,1.45);
  assert.ok(Math.abs(spans[1].from-spans[0].to-1.45)<1e-10);
 }
 assert.ok(SPA_SAUNA.x2<SPA_STEAM.x1);
});
test("all native seats have stand-up locations inside their zone and separate from its walls",()=>{
 for(const s of SPA_SEATS){
  const b=s.room==="sauna"?SPA_SAUNA:s.room==="steam"?SPA_STEAM:SPA;
  assert.ok(inSpa(b,s.x,s.z,.25));assert.ok(inSpa(b,s.x,s.outZ,.25));
  assert.ok(Math.abs(s.outZ-s.z)>1.25);
 }
});
test("baked light sources remain inside the roof and bounded to their own enclosure",()=>{
 for(const l of SPA_LIGHTS){
  assert.ok(inSpa(SPA,l.x-l.length/2,l.z,.08));assert.ok(inSpa(SPA,l.x+l.length/2,l.z,.08));
  assert.ok(l.y<SPA.height&&l.range<5&&l.power>0);
 }
});
test("mobile steam budget is capped and puffs remain in steam room",()=>{
 const mobile=spaSteamBudget(true),desktop=spaSteamBudget(false);
 assert.ok(mobile.count<=5&&mobile.hz<=15&&mobile.texture<=64);
 assert.ok(desktop.count<=11&&desktop.hz<=24);
 for(let t=0;t<500;t+=.71)for(let i=0;i<desktop.count;i++){
  const p=spaSteamPuff(i,t);assert.ok(p.opacity>=0&&p.opacity<=.091);assert.ok(p.y>=.60&&p.y<2.17);
  assert.ok(inSpa(SPA_STEAM,p.x,p.z,p.size/2));
 }
});
test("thermal steam and sauna ventilation follow correct room and electrical state",()=>{
 const listener={x:SPA_STEAM.x,y:1.6,z:SPA_STEAM.z};
 const channels=(power,steam,sauna)=>({housePower:{get:()=>({master:true,spa:power})},"tap:spa-steam":{get:()=>({open:steam})},"tap:spa-sauna":{get:()=>({open:sauna})}});
 const on=sampleRoomEnvironment("spa",listener,channels(true,true,true));
 assert.ok(on.water.some(s=>s.id==="spa-steam"&&s.gain>0));assert.ok(on.tone.some(s=>s.id==="spa-thermal-air"));
 for(const env of [sampleRoomEnvironment("campus",listener,channels(true,true,true)),sampleRoomEnvironment("spa",listener,channels(false,true,true)),sampleRoomEnvironment("spa",listener,channels(true,false,false))]){
  assert.ok(!env.water.some(s=>s.id==="spa-steam"));assert.ok(!env.tone.some(s=>s.id==="spa-thermal-air"));
 }
});
