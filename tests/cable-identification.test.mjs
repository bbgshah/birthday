import test from "node:test";
import assert from "node:assert/strict";
import {Vector3} from "three";
import {cableSleeveColors,cableSleevePose} from "../src/rooms/auditorium/cable-identification.ts";
test("ordered two-band sleeve pairs identify all 42 auditorium channels",()=>{
 const labels=Array.from({length:42},(_,i)=>cableSleeveColors(i).join("/"));
 assert.equal(new Set(labels).size,42);
 assert.throws(()=>cableSleeveColors(-1));assert.throws(()=>cableSleeveColors(42));
});
test("sleeves stay at a physical distance from either termination despite segment length",()=>{
 const p=new Vector3(),d=new Vector3();
 const cable=[new Vector3(0,0,0),new Vector3(.06,0,0),new Vector3(.12,0,0),new Vector3(.12,.4,0)];
 assert.equal(cableSleevePose(cable,.09,false,p,d),true);
 assert.ok(p.distanceTo(new Vector3(.09,0,0))<1e-10);assert.equal(d.length(),1);
 assert.equal(cableSleevePose(cable,.09,true,p,d),true);
 assert.ok(p.distanceTo(new Vector3(.12,.31,0))<1e-10);assert.ok(d.distanceTo(new Vector3(0,-1,0))<1e-10);
 assert.equal(cableSleevePose([p.clone(),p.clone()],.09,false,p,d),false);
});
