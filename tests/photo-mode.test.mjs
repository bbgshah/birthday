import test from "node:test";
import assert from "node:assert/strict";
import {PerspectiveCamera,WebGPUCoordinateSystem} from "three";
import {PhotoPose,photoVerticalFov,photoFocalForFov,PHOTO_FOCALS} from "../src/rooms/photo-pose.ts";
import {createPhotoView} from "../src/rooms/photo-view.ts";
import {memoryPhotoStore,makeLocalPhoto,photoCapacity,photoFilename} from "../src/photo-album.ts";
import {capturePhoto} from "../src/rooms/photo-capture.ts";

test("photo movement is bounded, collision-tested, level and independent of its player anchor",()=>{
 const anchor={x:10,y:1.6,z:4};
 const pose=new PhotoPose(anchor,0,0,35,0);
 for(let i=0;i<300;i++)pose.move(1,0,0,.05,()=>true);
 assert.deepEqual(anchor,{x:10,y:1.6,z:4});
 assert.ok(Math.hypot(pose.value.x-anchor.x,pose.value.z-anchor.z)<=3.2+1e-9);
 assert.ok(pose.value.z<anchor.z-3);
 for(let i=0;i<300;i++)pose.move(0,0,1,.05,()=>true);
 assert.equal(pose.value.y,2.75);
 for(let i=0;i<300;i++)pose.move(0,0,-1,.05,()=>true);
 assert.equal(pose.value.y,.65);
 const trapped=new PhotoPose(anchor,0,0,35,0);
 for(let i=0;i<30;i++)trapped.move(1,0,0,.05,(_from,to)=>to.z>=3.8);
 assert.ok(trapped.value.z>=3.8);
 trapped.aim(1e10,1e10);assert.ok(Math.abs(trapped.value.pitch)<=1.42);
 trapped.setExposure(50);assert.equal(trapped.value.exposure,2);
});
test("focal presets narrow the vertical frustum, current-view conversion round trips",()=>{
 const fovs=PHOTO_FOCALS.map(focal=>photoVerticalFov(focal,16/9));
 assert.ok(fovs.every((value,index)=>index===0||value<fovs[index-1]));
 for(const aspect of [390/844,16/9])for(const fov of [45,70,100]){
   assert.ok(Math.abs(photoVerticalFov(photoFocalForFov(fov,aspect),aspect)-fov)<1e-8);
 }
});
test("temporary photo draw restores exact real-player transform, projection and exposure even on failure",()=>{
 const player=new PerspectiveCamera(70,16/9,.1,200);
 player.position.set(2,1.6,3);player.rotation.set(.1,.3,.02,"YXZ");player.updateMatrixWorld();
 const before={position:player.position.toArray(),quaternion:player.quaternion.toArray(),projection:player.projectionMatrix.toArray(),fov:player.fov};
 const renderer={toneMappingExposure:.9},draw=createPhotoView();
 const pose={x:4,y:2,z:5,yaw:1,pitch:-.2,focal:50,exposure:1};
 assert.throws(()=>draw(player,renderer,pose,()=>{
   assert.deepEqual(player.position.toArray(),[4,2,5]);
   assert.equal(renderer.toneMappingExposure,1.8);
   assert.ok(player.fov<before.fov);
   throw Error("test render failure");
 }),/test render failure/);
 assert.deepEqual(player.position.toArray(),before.position);
 assert.deepEqual(player.quaternion.toArray(),before.quaternion);
 assert.deepEqual(player.projectionMatrix.toArray(),before.projection);
 assert.equal(player.fov,before.fov);
 assert.equal(renderer.toneMappingExposure,.9);
 draw(player,renderer,pose,()=>{player.coordinateSystem=WebGPUCoordinateSystem;player.updateProjectionMatrix();});
 assert.equal(player.coordinateSystem,WebGPUCoordinateSystem);
 assert.equal(player.fov,before.fov);
 assert.deepEqual(player.position.toArray(),before.position);
});
test("local album enforces count and bytes without silently deleting photos",async()=>{
 const limits={count:2,bytes:10,perPhoto:7},store=memoryPhotoStore(limits);
 const png=n=>new Blob([new Uint8Array(n)],{type:"image/png"});
 const first=makeLocalPhoto(png(5),2,2,100),second=makeLocalPhoto(png(4),2,2,101),third=makeLocalPhoto(png(1),1,1,102);
 assert.equal(await store.add(first),"saved");assert.equal(await store.add(second),"saved");
 assert.equal(await store.add(third),"full");assert.equal((await store.list()).length,2);
 assert.equal(photoCapacity([],makeLocalPhoto(png(8),3,3),limits),"too-large");
 assert.equal(photoCapacity([],makeLocalPhoto(new Blob(["bad"],{type:"text/plain"}),1,1),limits),"unavailable");
 await store.remove(first.id);assert.equal(await store.add(third),"saved");
 assert.ok(photoFilename(third).startsWith("mansion-")&&photoFilename(third).endsWith(".png"));
});
test("one-shot PNG capture uses actual buffer dimensions and rejects unavailable exports",async()=>{
 const png=new Blob([new Uint8Array([1,2,3])],{type:"image/png"});
 const canvas={width:844,height:390,toBlob(callback,type){assert.equal(type,"image/png");callback(png);}};
 assert.deepEqual(await capturePhoto(canvas),{blob:png,width:844,height:390});
 await assert.rejects(capturePhoto({...canvas,toBlob(callback){callback(null);}}),/unavailable/);
 await assert.rejects(capturePhoto({...canvas,toBlob(){throw Error("tainted");}}),/unavailable/);
 await assert.rejects(capturePhoto({...canvas,toBlob(){}},5),/unavailable/);
});
