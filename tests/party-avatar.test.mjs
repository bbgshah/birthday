import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {createAvatar,moveAvatar,stepAvatar,disposeAvatar,viewPhone,hideAvatarPhone} from "../src/party-avatars.ts";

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

test("the actual receiving avatar paints only its active phone epoch and releases cancelled images",async()=>{
  const oldDoc=globalThis.document,oldWin=globalThis.window,oldImage=globalThis.Image;
  const images=[],draws=[],clears=[];
  const sourcePhone=new THREE.Group();
  globalThis.window={PHN:{root:sourcePhone}};
  globalThis.document={createElement(){
    const canvas=fakeCanvas(),ctx=canvas.getContext("2d");
    ctx.drawImage=image=>draws.push(image);ctx.clearRect=()=>clears.push(true);return canvas;
  }};
  globalThis.Image=class {
    constructor(){this.width=144;this.height=310;images.push(this);}
    removeAttribute(name){if(name==="src")this.src="";}
  };
  const header=[0xff,0xd8,0xff,0xc0,0,11,8,1,54,0,144,1,1,0x11,0,0xff,0xda,0,8,1,1,0,0,63,0,0,0xff,0xd9];
  const frame="data:image/jpeg;base64,"+Buffer.from(header).toString("base64");
  const pose={id:"guest",n:"Guest",x:1,y:1.6,z:2,ry:0,phone:true,phoneEpoch:2};
  const avatar=createAvatar(pose);
  const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
  try{
    viewPhone(avatar,frame,2);await flush();assert.equal(images.length,1);
    const stale=images[0],oldLoad=stale.onload;
    moveAvatar(avatar,{...pose,phone:false,phoneEpoch:3});
    moveAvatar(avatar,{...pose,phone:true,phoneEpoch:4});
    assert.equal(stale.src,"");oldLoad();
    viewPhone(avatar,frame,2);await flush();assert.equal(images.length,1);
    assert.equal(draws.length,0);
    viewPhone(avatar,frame,4);await flush();assert.equal(images.length,2);
    images[1].onload();await flush();assert.equal(draws.length,1);
    assert.equal(avatar.phone.display.material.color.getHex(),0xffffff);
    assert.equal(images[1].src,"");
    const texture=avatar.phone.display.material.map;
    hideAvatarPhone(avatar);
    assert.equal(avatar.phone.display.material.color.getHex(),0x080808);
    assert.ok(clears.length>0);
    moveAvatar(avatar,{...pose,phone:true,phoneEpoch:5});
    viewPhone(avatar,frame,5);await flush();
    disposeAvatar(avatar);
    assert.equal(images[2].src,"");
    assert.ok(texture.isCanvasTexture);
  }finally{
    disposeAvatar(avatar);globalThis.document=oldDoc;globalThis.window=oldWin;globalThis.Image=oldImage;
  }
});
