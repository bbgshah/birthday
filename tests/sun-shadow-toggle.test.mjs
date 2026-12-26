import test from "node:test";import assert from "node:assert/strict";
import {BoxGeometry,PlaneGeometry,Mesh,MeshStandardMaterial,DirectionalLight,Group} from "three";
import {createEstateSunShadows} from "../src/rooms/mansion/sun-shadows.ts";

function trackedBounds(geometry){
 let calls=0;const compute=geometry.computeBoundingBox.bind(geometry);
 geometry.computeBoundingBox=()=>{calls++;return compute();};
 return ()=>calls;
}

test("Enabling scans unique caster geometry only, while receiver flags and world-space caster height stay exact",()=>{
 const estate=new Group(),garden=new Group();garden.name="Garden";estate.add(garden);
 const material=new MeshStandardMaterial(),box=new BoxGeometry(1,1,1),slab=new PlaneGeometry(3,3),receiver=new BoxGeometry(.5,.5,.5);
 const boxCalls=trackedBounds(box),slabCalls=trackedBounds(slab),receiverCalls=trackedBounds(receiver);
 let updates=0;const update=estate.updateMatrixWorld.bind(estate);estate.updateMatrixWorld=force=>{updates++;update(force);};
 const solids=Array.from({length:40},(_,i)=>{const m=new Mesh(box,material);m.position.x=i;garden.add(m);return m;});
 const lawn=new Mesh(slab,material);lawn.rotation.x=-Math.PI/2;garden.add(lawn);
 // Same geometry, different transform: native world height test must
 // still recognize vertical and flat uses independently.
 const wall=new Mesh(slab,material);garden.add(wall);
 const thin=new Mesh(box,material);thin.scale.y=.05;garden.add(thin);
 const receipts=Array.from({length:20},()=>{const m=new Mesh(receiver,material);estate.add(m);return m;});
 const transparent=new Mesh(box,new MeshStandardMaterial({transparent:true}));garden.add(transparent);
 const initialVersion=material.version,light=new DirectionalLight(),shadows=createEstateSunShadows(light,estate);
 shadows.setEnabled(true);
 assert.equal(updates,1);
 assert.equal(boxCalls(),1);assert.equal(slabCalls(),1);assert.equal(receiverCalls(),0);
 assert.ok(solids.every(m=>m.castShadow&&m.receiveShadow));
 assert.equal(lawn.castShadow,false);assert.equal(lawn.receiveShadow,true);
 assert.equal(wall.castShadow,true);assert.equal(wall.receiveShadow,true);
 assert.equal(thin.castShadow,false);assert.equal(thin.receiveShadow,true);
 assert.ok(receipts.every(m=>!m.castShadow&&m.receiveShadow));
 assert.equal(transparent.receiveShadow,false);assert.equal(transparent.castShadow,false);
 assert.equal(material.version,initialVersion+1);
 shadows.setEnabled(false);
 assert.equal(updates,1);assert.equal(boxCalls(),1);assert.equal(slabCalls(),1);assert.equal(receiverCalls(),0);
 assert.ok([...solids,lawn,wall,thin,...receipts].every(m=>!m.castShadow&&!m.receiveShadow));
 assert.equal(material.version,initialVersion+2);
 shadows.setEnabled(false,true);assert.equal(material.version,initialVersion+2);
 shadows.setEnabled(true);assert.equal(updates,2);assert.equal(boxCalls(),2);assert.equal(slabCalls(),2);assert.equal(receiverCalls(),0);
 assert.equal(material.version,initialVersion+3);
});

test("Disable/recovery does not touch world matrices or geometry even if the old graphics path is unhealthy",()=>{
 const estate=new Group(),g=new Group();g.name="Garden";estate.add(g);
 const mesh=new Mesh(new BoxGeometry(1,1,1),new MeshStandardMaterial());g.add(mesh);
 const light=new DirectionalLight(),shadows=createEstateSunShadows(light,estate);shadows.setEnabled(true);
 estate.updateMatrixWorld=()=>{throw Error("matrix work forbidden during disable");};
 mesh.geometry.computeBoundingBox=()=>{throw Error("geometry work forbidden during disable");};
 assert.doesNotThrow(()=>shadows.setEnabled(false));
 assert.equal(light.castShadow,false);assert.equal(mesh.castShadow,false);assert.equal(mesh.receiveShadow,false);
});

test("Geometry changed while disabled receives a fresh height test when enabled again",()=>{
 const estate=new Group(),g=new Group();g.name="Garden";estate.add(g);
 const box=new BoxGeometry(1,.04,1),calls=trackedBounds(box),mesh=new Mesh(box,new MeshStandardMaterial());g.add(mesh);
 const shadows=createEstateSunShadows(new DirectionalLight(),estate);
 shadows.setEnabled(true);assert.equal(mesh.castShadow,false);assert.equal(calls(),1);
 shadows.setEnabled(false);assert.equal(calls(),1);
 const p=box.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)*10);p.needsUpdate=true;
 shadows.setEnabled(true);assert.equal(mesh.castShadow,true);assert.equal(calls(),2);
});
