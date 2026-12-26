import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {createInteractionWarmup,INTERACTION_WARMUP_POLICY as P} from "../src/rooms/interaction-warmup.ts";
import {handsetShaderHints,handsetHintCamera} from "../src/rooms/handset-shader-hints.ts";
import {createShaderWarmup} from "../src/rooms/shader-warmup.ts";
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(overrides={}){
 let now=0,active=true,id=0,compiles=[],slots=new Map();
 const pending=[];
 const warm=createInteractionWarmup(["logo","shell","never"],{
  now:()=>now,request:callback=>{slots.set(++id,callback);return id;},cancel:i=>slots.delete(i),
  eligible:()=>active,compile:job=>{compiles.push(job);return new Promise((resolve,reject)=>pending.push({resolve,reject}));},...overrides
 });
 return{warm,compiles,slots,pending,at(t,zone="foyer",healthy=true){now=t;warm.observe(now,zone,healthy);},active(value){active=value;},run(ms=12){const [key,cb]=slots.entries().next().value;slots.delete(key);cb({timeRemaining:()=>ms});}};
}
test("Idle preparation waits for sustained health; two jobs only with one native compile in flight",async()=>{
 const f=fixture();f.at(0);f.at(P.stableMs-1);assert.equal(f.slots.size,0);
 f.at(P.stableMs);assert.equal(f.slots.size,1);f.at(P.stableMs+2);assert.equal(f.slots.size,1);
 f.run();await flush();assert.deepEqual(f.compiles,["logo"]);
 f.at(5000);assert.equal(f.slots.size,0);
 f.pending[0].resolve(true);await flush();f.at(5000+P.cooldownMs);assert.equal(f.slots.size,1);
 f.run();await flush();f.pending[1].resolve(true);await flush();assert.deepEqual(f.compiles,["logo","shell"]);
 assert.equal(f.warm.stats().completed,2);assert.equal(f.warm.stats().stopReason,"complete");
});
test("Changing room, active input, short idle deadline and the reservation ceiling never enqueue unsafe work",async()=>{
 const f=fixture();f.at(0);f.at(P.stableMs);f.at(P.stableMs+1,"upper");assert.equal(f.slots.size,0);
 f.at(2*P.stableMs+1,"upper");f.active(false);f.run();await flush();assert.equal(f.compiles.length,0);
 f.active(true);let t=8000;
 for(let i=0;i<P.maxReservations;i++){
  if(f.warm.stats().stopped)break;
  f.at(t,"upper");f.at(t+P.stableMs,"upper");
  if(f.slots.size)f.run(1);t+=2*P.stableMs;
 }
 assert.equal(f.compiles.length,0);assert.ok(f.warm.stats().reservations<=P.maxReservations);
});
test("Recovery cancels queued hints, consumes late native rejection, and avoids stale completion",async()=>{
 const a=fixture();a.at(0);a.at(P.stableMs);a.warm.stop("renderer recovery");assert.equal(a.slots.size,0);
 const b=fixture();b.at(0);b.at(P.stableMs);b.run();await flush();assert.equal(b.compiles.length,1);
 b.warm.stop("renderer recovery");b.pending[0].reject(new Error("old driver"));await flush();
 assert.equal(b.warm.stats().completed,0);assert.equal(b.warm.stats().failed,0);assert.equal(b.warm.stats().inFlight,false);
 b.at(100000);assert.equal(b.slots.size,0);
});
test("An aborted callback before the compile microtask and optional scheduler errors never escape or report success",async()=>{
 const f=fixture();f.at(0);f.at(P.stableMs);f.run();f.warm.stop("opened phone");await flush();assert.equal(f.compiles.length,0);
 const broken=fixture({request:()=>{throw Error("idle unavailable");}});broken.at(0);assert.doesNotThrow(()=>broken.at(P.stableMs));assert.equal(broken.warm.stats().stopped,true);
 const skipped=fixture({compile:async()=>false});skipped.at(0);skipped.at(P.stableMs);skipped.run();await flush();
 assert.equal(skipped.warm.stats().completed,0);assert.equal(skipped.warm.stats().skipped,1);
});
test("Startup timeout keeps raw native compile marked active until it actually settles",async()=>{
 const warm=createShaderWarmup(2),owner={},controller=new AbortController();let finish;
 const result=warm(owner,()=>new Promise(resolve=>{finish=resolve}),controller.signal);
 assert.equal(warm.active(owner),true);assert.equal(await result,"deferred");assert.equal(warm.active(owner),true);
 finish();await flush();assert.equal(warm.active(owner),false);
});
function mesh(vertices,mat){
 const geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.BufferAttribute(new Float32Array(vertices*3),3));
 // Valid finite geometry sphere: the actual phone provides these.
 geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,0,0),.1);
 return new THREE.Mesh(geo,mat);
}
test("Hint selection uses tiny exact existing meshes/materials only, never dynamic or oversized textures",()=>{
 const handset=new THREE.Group();handset.visible=false;
 const mapped=new THREE.MeshBasicMaterial({map:new THREE.DataTexture(new Uint8Array(4*4*4),4,4)});
 const shared=new THREE.MeshPhysicalMaterial(),other=new THREE.MeshPhysicalMaterial();
 const logo=mesh(6,mapped),shape=mesh(48,shared),duplicate=mesh(120,shared),large=mesh(2050,other);
 const bigTexture=mesh(10,new THREE.MeshBasicMaterial({map:new THREE.DataTexture(new Uint8Array(4),1024,1024)}));
 const rt=new THREE.RenderTarget(16,16),dynamic=mesh(12,new THREE.MeshBasicMaterial({map:rt.texture}));
 handset.add(large,shape,duplicate,logo,bigTexture,dynamic);
 const hints=handsetShaderHints(handset);assert.deepEqual(hints.map(v=>v.mesh),[logo,shape]);
 assert.equal(hints[0].mesh.material,mapped);assert.equal(handset.visible,false);
 assert.ok(hints.reduce((n,v)=>n+v.vertices,0)<=4096);
 rt.dispose();
});
test("Hint camera frames the tiny existing mesh without exposing the hidden phone or moving the player",()=>{
 const parent=new THREE.Group();parent.position.set(4,2,-9);
 const handset=new THREE.Group();handset.visible=false;parent.add(handset);
 const part=mesh(36,new THREE.MeshPhysicalMaterial());handset.add(part);part.position.set(.02,.04,.015);
 const viewer=new THREE.PerspectiveCamera(55,.6,.1,100);viewer.position.set(0,1.7,0);viewer.lookAt(1,1.8,-1);viewer.updateMatrixWorld(true);
 const position=viewer.position.clone(),quaternion=viewer.quaternion.clone(),hint=handsetShaderHints(handset)[0],camera=handsetHintCamera(hint,viewer,handset);
 assert.ok(camera);assert.notEqual(camera,viewer);assert.equal(handset.visible,false);assert.equal(part.parent,handset);
 assert.deepEqual(viewer.position.toArray(),position.toArray());assert.deepEqual(viewer.quaternion.toArray(),quaternion.toArray());
 const world=part.getWorldPosition(new THREE.Vector3()),projected=world.project(camera);
 assert.ok(Math.abs(projected.x)<1e-6&&Math.abs(projected.y)<1e-6);
 handset.remove(part);assert.equal(handsetHintCamera(hint,viewer,handset),undefined);
});

test("Visibility pause clears idle reservation without doing work and requires a fresh health window",()=>{
 const f=fixture();f.at(0);f.at(P.stableMs);assert.equal(f.slots.size,1);f.warm.pause();assert.equal(f.slots.size,0);
 f.at(5000);assert.equal(f.slots.size,0);f.at(5000+P.stableMs);assert.equal(f.slots.size,1);
 f.warm.stop("recovery");assert.equal(f.warm.running,false);
});
