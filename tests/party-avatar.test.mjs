import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {createAvatar,moveAvatar,stepAvatar,disposeAvatar} from "../src/party-avatars.ts";

function fakeCanvas(){
  const context={font:"",fillStyle:"",textAlign:"",textBaseline:"",
    measureText(s){return {width:s.length*15}},fillRect(){},fillText(){}};
  return {width:0,height:0,getContext:()=>context};
}
test("detailed avatar retains joint order, read-only handset ownership and unique disposal",()=>{
  const oldDoc=globalThis.document,oldWin=globalThis.window;
  globalThis.document={createElement:fakeCanvas};
  const localPhone=new THREE.Group(),sourceGeometry=new THREE.BoxGeometry(.07,.15,.012),sourceMaterial=new THREE.MeshBasicMaterial();
  localPhone.add(new THREE.Mesh(sourceGeometry,sourceMaterial));
  globalThis.window={PHN:{root:localPhone}};
  const pose={id:"guest",n:"Test guest",x:2,y:1.6,z:3,ry:0};
  try{
    const avatar=createAvatar(pose);
    assert.equal(avatar.limbs.length,4);
    for(const i of [0,2,3])assert.ok(avatar.limbs[i].children[1] instanceof THREE.Group);
    const meshes=[];avatar.model.traverse(o=>{if(o.isMesh)meshes.push(o);});
    assert.ok(meshes.length<35&&meshes.every(o=>o.material.isMeshStandardMaterial));
    moveAvatar(avatar,{...pose,phone:true,seated:true,activity:"drink"});
    for(let i=0;i<120;i++)stepAvatar(avatar,1/60);
    assert.equal(avatar.lift,1);
    assert.ok(avatar.phone.body.visible&&avatar.cup.visible);
    assert.ok(Math.abs(avatar.limbs[2].rotation.x-1.52)<.001);
    assert.ok(Math.abs(avatar.limbs[2].children[1].rotation.x+1.52)<.001);
    assert.ok(Math.abs(avatar.limbs[0].children[1].rotation.x-1.95)<.001);
    assert.notEqual(avatar.phone.body,localPhone);
    let sourceDisposals=0;sourceGeometry.addEventListener("dispose",()=>sourceDisposals++);
    sourceMaterial.addEventListener("dispose",()=>sourceDisposals++);
    let screenDisposals=0;avatar.phone.display.geometry.addEventListener("dispose",()=>screenDisposals++);
    moveAvatar(avatar,{...pose,phone:false});for(let i=0;i<120;i++)stepAvatar(avatar,1/60);
    assert.equal(avatar.lift,0);assert.equal(avatar.phone.body.visible,false);assert.equal(avatar.cup.visible,false);
    const uniqueMaterials=new Set();avatar.model.traverse(o=>{if(o.isMesh&&!o.parent?.isGroup)return; if(o.isMesh&&o.material.isMeshStandardMaterial)uniqueMaterials.add(o.material);});
    const events=new Map();for(const m of uniqueMaterials)m.addEventListener("dispose",()=>events.set(m,(events.get(m)??0)+1));
    disposeAvatar(avatar);
    assert.equal(sourceDisposals,0);assert.equal(screenDisposals,1);
    assert.ok([...events.values()].every(n=>n===1));
  }finally{globalThis.document=oldDoc;globalThis.window=oldWin;}
});
