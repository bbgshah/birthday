import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {readFileSync} from "node:fs";
import {AnnexGroup,createAnnexVisibility} from "../src/rooms/mansion/annex-visibility.ts";
function pavilion(scene,x,z){
 const group=new AnnexGroup();group.position.set(x,0,z);scene.add(group);
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(6,3,6),new THREE.MeshBasicMaterial());
 mesh.position.y=1.5;group.add(mesh);
 return {group,mesh};
}
function viewer(z=0){
 const camera=new THREE.PerspectiveCamera(60,1,.05,150);
 camera.position.set(0,1.65,z);camera.lookAt(0,1.65,z-1);camera.updateMatrixWorld(true);return camera;
}
function frames(reg,camera,count=3,cast=false){for(let i=0;i<count;i++)reg.update(camera,cast);}
test("Detached near and visible annexes survive; far rear annex hides only after consecutive misses",()=>{
 const scene=new THREE.Scene(),registry=createAnnexVisibility(true),front=pavilion(scene,0,-40),back=pavilion(scene,0,40),near=pavilion(scene,0,10);
 for(const o of [front,back,near])registry.register(o.group);
 const camera=viewer();frames(registry,camera,2);assert.equal(back.group.visible,true);frames(registry,camera,1);
 assert.deepEqual(registry.stats(),{registered:3,visible:2,culled:1,enabled:true});
 assert.equal(front.group.visible,true);assert.equal(near.group.visible,true);assert.equal(back.group.visible,false);
 camera.lookAt(0,1.65,1);frames(registry,camera,1);assert.equal(back.group.visible,true,"return must be immediate");
});
test("Culled subtree skips matrix traversal, restores moving child world transform on return",()=>{
 const scene=new THREE.Scene(),reg=createAnnexVisibility(true),{group,mesh}=pavilion(scene,0,42);reg.register(group);
 const camera=viewer();frames(reg,camera);assert.equal(group.visible,false);
 const prior=mesh.matrixWorld.elements[12];
 mesh.position.x=2;scene.updateMatrixWorld(true);assert.equal(mesh.matrixWorld.elements[12],prior);
 camera.lookAt(0,1.65,5);frames(reg,camera,1);assert.equal(group.visible,true);assert.equal(mesh.matrixWorld.elements[12],2);
});
test("Offline capture defaults preserve visibility and live sun shadow mode restores all casters",()=>{
 const scene=new THREE.Scene(),a=pavilion(scene,0,40),b=pavilion(scene,0,-40),camera=viewer();
 const offline=createAnnexVisibility(false);offline.register(a.group);offline.register(b.group);frames(offline,camera,8);
 assert.equal(offline.stats().culled,0);
 const live=createAnnexVisibility(true);live.register(a.group);live.register(b.group);frames(live,camera);assert.equal(live.stats().culled,1);
 frames(live,camera,1,true);assert.equal(live.stats().culled,0);
 frames(live,camera,4,true);assert.equal(live.stats().culled,0);
});
test("Invalid camera matrices and empty bounds fail open",()=>{
 const scene=new THREE.Scene(),reg=createAnnexVisibility(true),{group}=pavilion(scene,0,42);
 const empty=new AnnexGroup();empty.position.z=70;scene.add(empty);reg.register(empty);reg.register(group);
 const camera=viewer();frames(reg,camera);assert.equal(group.visible,false);assert.equal(empty.visible,true);
 camera.projectionMatrix.elements[0]=NaN;frames(reg,camera,1);assert.equal(group.visible,true);
});
test("Orthographic clip projection and a parent world transform are supported",()=>{
 const scene=new THREE.Scene(),parent=new THREE.Group();parent.position.z=-80;scene.add(parent);
 const {group}=pavilion(parent,0,30),reg=createAnnexVisibility(true);reg.register(group);
 const camera=new THREE.OrthographicCamera(-4,4,4,-4,.05,100);
 camera.position.set(0,1.65,0);camera.lookAt(0,1.65,-1);frames(reg,camera,5);
 assert.equal(group.visible,true);
});

test("WebGPU clip coordinates retain visible annexes and invalid conventions fail open",()=>{
 const scene=new THREE.Scene(),registry=createAnnexVisibility(true),front=pavilion(scene,0,-50),back=pavilion(scene,0,50);
 registry.register(front.group);registry.register(back.group);
 const camera=viewer();camera.coordinateSystem=THREE.WebGPUCoordinateSystem;camera.updateProjectionMatrix();
 frames(registry,camera,3);assert.equal(front.group.visible,true);assert.equal(back.group.visible,false);
 camera.coordinateSystem=-1;frames(registry,camera,1);assert.equal(back.group.visible,true);
});
test("Every native detached room uses its independent registry subtree and batch",()=>{
 const source=readFileSync(new URL("../src/rooms/mansion/index.ts",import.meta.url),"utf8");
 const calls=[...source.matchAll(/annex(?:Step)?\("[^"]+",(build[A-Z][A-Za-z0-9]*)\)/g)].map(m=>m[1]);
 assert.equal(calls.length,new Set(calls).size);
 for(const native of ["buildConservatory","buildWellness","buildObservatory","buildAtelier","buildCourt","buildLibrary","buildKoiGarden","buildGreenhouse","buildChessLounge","buildMusicPavilion","buildArcade","buildScreening","buildSpa","buildFitness","buildReception"])assert.ok(calls.includes(native),native);
 for(const name of ["Workshop","ArtStudio","ArtGallery","Terrace","CinemaTerrace","Reserve","OutdoorTerrace"]){
  if(source.includes("import {build"+name+"}"))assert.ok(calls.includes("build"+name),"new annex not registered: "+name);
 }
 assert.doesNotMatch(source,/build[A-Z][A-Za-z0-9]*\(\s*outside\s*,\s*outdoorKit\s*,\s*interact\s*,\s*sit\s*\)/);
 assert.match(source,/annexVisibility\.register\(campus\)/);
 if(source.includes("buildCinemaTerrace")){assert.match(source,/const terrace=annex\("Outdoor cinema terrace",buildCinemaTerrace\)\.value/);assert.match(source,/terrace\.update\(camera\)/);assert.match(source,/terrace\.step\(p\)/);}
});
