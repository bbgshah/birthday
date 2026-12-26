import test from "node:test";
import assert from "node:assert/strict";
import {CAMPUS_PLOTS,campusPathAt} from "../src/rooms/mansion/campus-layout.ts";
import {QUIET,QUIET_ENTRY,QUIET_CAPTURE,QUIET_SEATS,QUIET_POOLS,QUIET_PLANTS,QUIET_LIGHTS,QUIET_SOURCE,quietInside,quietRouteClear,quietDeckSurface} from "../src/rooms/mansion/quiet-garden-layout.ts";
import {annexAtPoint,annexSupplyBounds} from "../src/rooms/mansion/annex-lighting.ts";
import {chooseEstateProbe,reflectionFixtureForRow} from "../src/rooms/mansion/reflection-probes.ts";
import {reflectionCircuit,reflectionExposure} from "../src/rooms/mansion/reflection-exposure.ts";
import {sampleRoomEnvironment} from "../src/rooms/mansion/environment-audio.ts";
test("quiet garden occupies only the final reserved plot and keeps its north path clear",()=>{
 assert.deepEqual(CAMPUS_PLOTS.reserve,{x1:QUIET.x1,x2:QUIET.x2,z1:QUIET.z1,z2:QUIET.z2});
 assert.equal(QUIET_ENTRY.z,QUIET.z1);
 assert.ok(campusPathAt(QUIET_ENTRY.x,62.2));
 for(let z=62.15;z<73.0;z+=.1)assert.ok(quietRouteClear(47,z),`center aisle z=${z}`);
 for(const p of QUIET_SEATS){assert.equal(quietRouteClear(p.x,p.z),false);assert.ok(quietRouteClear(p.exitX,p.z));}
 for(const p of [...QUIET_POOLS,...QUIET_PLANTS])assert.equal(quietRouteClear(p.x,p.z),false);
 assert.equal(quietDeckSurface(47,68),"wood");assert.equal(quietDeckSurface(41,65),"tile");
});
test("quiet garden light and reflection probes have independent ownership",()=>{
 assert.equal(QUIET_LIGHTS.length,6);
 for(const p of QUIET_LIGHTS){assert.ok(quietInside({...p,y:1.6}));assert.equal(annexAtPoint(p.x,p.y,p.z),"quiet");}
 const b=annexSupplyBounds("quiet");
 for(const [id,p] of Object.entries(CAMPUS_PLOTS))if(id!=="reserve")assert.ok(b.x2<=p.x1||b.x1>=p.x2||b.z2<=p.z1||b.z1>=p.z2,id);
 assert.ok(quietInside({x:QUIET_CAPTURE[0],y:QUIET_CAPTURE[1],z:QUIET_CAPTURE[2]}));
 assert.equal(reflectionCircuit("quiet",47,68),"quiet");
 assert.ok(reflectionExposure("quiet",0,true)>reflectionExposure("quiet",0,false));
 assert.ok(reflectionFixtureForRow("quiet",{quiet:true}));assert.ok(!reflectionFixtureForRow("campus",{quiet:true}));
 assert.equal(chooseEstateProbe("campus",1.6,47,68,"quiet",{x1:0,x2:35,z1:-10,z2:20},4.2),"quiet");
});
test("spout audio is quiet, spatially bounded, synchronized, off by default and isolated underground",()=>{
 const listener={x:QUIET_SOURCE.x,y:1.6,z:QUIET_SOURCE.z},pump={"tap:quiet-water":{get:()=>({open:true})},housePower:{get:()=>({master:true,quiet:true})}};
 const get=(zone,p,c)=>sampleRoomEnvironment(zone,p,c).water.find(s=>s.id==="quiet-water");
 assert.equal(get("quiet",listener,undefined).gain,0);
 const active=get("quiet",listener,pump);assert.ok(active.gain>0&&active.lowGain<.025);
 assert.equal(get("quiet",listener,{...pump,housePower:{get:()=>({master:true,quiet:false})}}).gain,0);
 assert.equal(get("quiet",{x:60,y:1.6,z:62},pump).gain,0);
 assert.equal(get("auditorium",{...listener,y:-14},pump).gain,0);
 assert.equal(sampleRoomEnvironment("quiet",listener,pump).outdoor,1);
});
