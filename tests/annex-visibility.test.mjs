import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {readFileSync} from "node:fs";
import {AnnexGroup,createAnnexVisibility,prepareCachedStaticSphere} from "../src/rooms/mansion/annex-visibility.ts";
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
test("First view culls distant rear annexes immediately; later turns preserve old three-miss hysteresis",()=>{
 const scene=new THREE.Scene(),registry=createAnnexVisibility(true),front=pavilion(scene,0,-40),back=pavilion(scene,0,40),near=pavilion(scene,0,10);
 for(const o of [front,back,near])registry.register(o.group);
 const camera=viewer();frames(registry,camera,1);assert.equal(back.group.visible,false);
 assert.deepEqual(registry.stats(),{registered:3,visible:2,culled:1,enabled:true,firstViewCulled:1,sphereBatchesPrepared:0,sphereVertexVisitsAvoided:0});
 assert.equal(front.group.visible,true);assert.equal(near.group.visible,true);assert.equal(back.group.visible,false);
 camera.lookAt(0,1.65,1);frames(registry,camera,1);assert.equal(back.group.visible,true,"return must be immediate");
 assert.equal(front.group.visible,true,"existing visible group must survive initial turn");frames(registry,camera,1);assert.equal(front.group.visible,true);frames(registry,camera,1);assert.equal(front.group.visible,false);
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

import {CAMPUS_PLOTS,CAMPUS_GROUNDS} from "../src/rooms/mansion/campus-layout.ts";
import {FITNESS} from "../src/rooms/mansion/fitness-layout.ts";
import {SPA} from "../src/rooms/mansion/spa-layout.ts";
import {ARCADE} from "../src/rooms/mansion/arcade-layout.ts";
import {TERRACE} from "../src/rooms/mansion/terrace-layout.ts";
import {RECEPTION} from "../src/rooms/mansion/reception-layout.ts";
import {CONSERVATORY} from "../src/rooms/mansion/conservatory-layout.ts";
import {GREENHOUSE} from "../src/rooms/mansion/greenhouse-layout.ts";
import {WELLNESS} from "../src/rooms/mansion/wellness-layout.ts";
import {OBSERVATORY} from "../src/rooms/mansion/observatory-layout.ts";
import {COURT} from "../src/rooms/mansion/court-layout.ts";
import {LIBRARY} from "../src/rooms/mansion/library-layout.ts";
import {KOI} from "../src/rooms/mansion/koi-layout.ts";
import {CHESS} from "../src/rooms/mansion/chess-layout.ts";
import {MUSIC} from "../src/rooms/mansion/music-layout.ts";
import {SCREENING} from "../src/rooms/mansion/screening-layout.ts";
import {ATELIER} from "../src/rooms/mansion/atelier-layout.ts";
const footprints=[
 CAMPUS_GROUNDS,CONSERVATORY,WELLNESS,OBSERVATORY,ATELIER,COURT,LIBRARY,KOI,SPA,GREENHOUSE,CHESS,MUSIC,ARCADE,FITNESS,RECEPTION,
 CAMPUS_PLOTS.art,CAMPUS_PLOTS.workshop,TERRACE,SCREENING,
];
function footprintScene(){
 const scene=new THREE.Scene(),registry=createAnnexVisibility(true);
 for(const b of footprints){
  const g=new AnnexGroup();scene.add(g);
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(b.x2-b.x1,4,b.z2-b.z1),new THREE.MeshBasicMaterial());
  mesh.position.set((b.x1+b.x2)/2,2,(b.z1+b.z2)/2);mesh.matrixAutoUpdate=false;mesh.updateMatrix();mesh.userData.st=1;g.add(mesh);
  // Proxy the actual dynamically positioned instances with frustumCulled
  // disabled in native water/irrigation builders. Any visible parent would
  // submit an otherwise off-frustum instance mesh to the renderer.
  const fx=new THREE.InstancedMesh(new THREE.BoxGeometry(.03,.03,.03),new THREE.MeshBasicMaterial(),1);
  fx.frustumCulled=false;fx.setMatrixAt(0,new THREE.Matrix4().makeTranslation(mesh.position.x,1,mesh.position.z));g.add(fx);
  registry.register(g);
 }
 return {scene,registry};
}
test("Authored footprint proxy: cold view avoids off-screen uncullable render candidates before frame one",()=>{
 for(const z of [18.25,60.5]){
  const {scene,registry}=footprintScene(),camera=viewer(z);camera.position.x=18;camera.lookAt(18,1.65,z-1);
  const count=()=>{let n=0;scene.traverseVisible(o=>{if(o instanceof THREE.InstancedMesh&&!o.frustumCulled)n++;});return n;};
  const before=count();registry.update(camera);const after=count(),stats=registry.stats();
  assert.equal(before,footprints.length);assert.ok(after<before);assert.equal(before-after,stats.firstViewCulled);
  assert.ok(stats.sphereVertexVisitsAvoided>0);
  // These are structural proxies from authored plot bounds, not live
  // renderer draw-call/fps claims; hidden native effects are represented
  // one-to-one with one synthetic uncullable mesh per pavilion.
  console.log("cold footprint proxy",{z,before,after,firstViewCulled:stats.firstViewCulled,vertexVisitsAvoided:stats.sphereVertexVisitsAvoided});
 }
});
test("Cached immutable batch box produces exact Three sphere and avoids one full vertex extrema pass",()=>{
 const geo=new THREE.BoxGeometry(2,3,5,4,4,4).rotateY(.47).translate(2,-1,3);
 geo.computeBoundingBox();const native=geo.clone();native.computeBoundingSphere();
 const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial());mesh.userData.st=1;mesh.matrixAutoUpdate=false;
 const pos=geo.getAttribute("position"),oldBox=geo.boundingBox.clone();
 assert.equal(prepareCachedStaticSphere(mesh),pos.count);
 assert.deepEqual(geo.boundingBox.min.toArray(),oldBox.min.toArray());
 assert.deepEqual(geo.boundingBox.max.toArray(),oldBox.max.toArray());
 assert.deepEqual(geo.boundingSphere.center.toArray(),native.boundingSphere.center.toArray());
 assert.equal(geo.boundingSphere.radius,native.boundingSphere.radius);
 assert.equal(prepareCachedStaticSphere(mesh),0);
});
test("Cached sphere preparation skips dynamic, morph, uncullable, instanced and invalid bounds",()=>{
 const basic=new THREE.MeshBasicMaterial(),make=()=>{const g=new THREE.BoxGeometry(1,1,1);g.computeBoundingBox();return g;};
 for(const kind of ["dynamic","dynamic-buffer","morph","uncullable","instanced","invalid"]){
  const g=make(),mesh=kind==="instanced"?new THREE.InstancedMesh(g,basic,2):new THREE.Mesh(g,basic);
  mesh.userData.st=1;mesh.matrixAutoUpdate=kind==="dynamic";
  if(kind==="dynamic-buffer")g.getAttribute("position").setUsage(THREE.DynamicDrawUsage);
  if(kind==="morph")g.morphAttributes.position=[g.getAttribute("position").clone()];
  if(kind==="uncullable")mesh.frustumCulled=false;
  if(kind==="invalid")g.boundingBox.min.x=NaN;
  assert.equal(prepareCachedStaticSphere(mesh),0,kind);
  assert.equal(g.boundingSphere,null,kind);
 }
});
test("Invalid initial projection keeps all visible and does not consume first-valid-view optimization",()=>{
 const scene=new THREE.Scene(),registry=createAnnexVisibility(true),back=pavilion(scene,0,45);registry.register(back.group);
 const camera=viewer(),m=camera.projectionMatrix.elements[0];camera.projectionMatrix.elements[0]=NaN;registry.update(camera);
 assert.equal(back.group.visible,true);assert.equal(registry.stats().firstViewCulled,0);
 camera.projectionMatrix.elements[0]=m;registry.update(camera);
 assert.equal(back.group.visible,false);assert.equal(registry.stats().firstViewCulled,1);
});
