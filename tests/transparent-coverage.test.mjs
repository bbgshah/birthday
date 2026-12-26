import test from "node:test";
import assert from "node:assert/strict";
import {Group,Mesh,MeshBasicMaterial,PerspectiveCamera,PlaneGeometry,Scene} from "three";
import {createTransparentCoverage,clippedRectArea} from "../src/rooms/transparent-coverage.ts";
import {createResolution} from "../src/rooms/resolution.ts";

test("transparent coverage sums overlapping visible panes without counting hidden/off-screen objects",()=>{
 const scene=new Scene(),camera=new PerspectiveCamera(90,1,.1,100);
 const glass=new MeshBasicMaterial({transparent:true,opacity:.5});
 const add=(parent,x,z)=>{const pane=new Mesh(new PlaneGeometry(2,2),glass);pane.position.set(x,0,z);parent.add(pane);};
 add(scene,0,-2);add(scene,0,-2);add(scene,100,-2);
 const hidden=new Group();hidden.visible=false;scene.add(hidden);add(hidden,0,-2);
 camera.updateMatrixWorld();scene.updateMatrixWorld(true);
 const meter=createTransparentCoverage(900);
 const measured=meter.measure(scene,camera,0,true);
 assert.deepEqual(measured,{layers:.5,panes:2,instancedSkipped:0});
 hidden.visible=true;scene.updateMatrixWorld(true);
 assert.equal(meter.measure(scene,camera,100,true),measured);
 assert.equal(meter.measure(scene,camera,900,true).layers,.75);
 assert.equal(meter.measure(scene,camera,901,false).layers,0);
 assert.equal(clippedRectArea(-2,-.5,.5,.5),.375);
});

test("mobile resolution reacts to measured slow high-overdraw views, not transparent count alone",()=>{
 const settings={q:"high",res:"auto",drs:1};
 const regular=createResolution(settings,true),layered=createResolution(settings,true),fast=createResolution(settings,true);
 const base=regular.ratio(390,844,3);
 for(let i=0;i<18;i++){
  regular.observe(24,i*24,60,0);
  layered.observe(24,i*24,60,4);
  fast.observe(16.6,i*16.6,60,4);
 }
 assert.equal(regular.ratio(390,844,3),base*.88);
 assert.equal(layered.ratio(390,844,3),base*.77);
 assert.equal(fast.ratio(390,844,3),base);
});
