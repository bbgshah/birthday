import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {avatarStepDt,avatarAngle,avatarCorrection,avatarTeleport,avatarDetail,createAvatarMotion} from "../src/avatar-motion.ts";
import {createAvatar,moveAvatar,stepAvatar,settleAvatar,disposeAvatar} from "../src/party-avatars.ts";
function fakeCanvas(){
 const ctx={font:"",fillStyle:"",textAlign:"",textBaseline:"",measureText(s){return {width:s.length*15}},fillRect(){},fillText(){}};
 return {width:0,height:0,getContext:()=>ctx};
}
function fixture(fn){
 const doc=globalThis.document,win=globalThis.window;
 globalThis.document={createElement:fakeCanvas};globalThis.window={PHN:{root:new THREE.Group()}};
 try{return fn();}finally{globalThis.document=doc;globalThis.window=win;}
}
const pose={id:"guest",n:"Guest",x:0,y:1.6,z:0,ry:0};
const step=(avatar,n,dt=1/60)=>{for(let i=0;i<n;i++)stepAvatar(avatar,dt);};
const finite=o=>o.toArray().every(Number.isFinite);
test("Gait is distance-driven, bounded under hitches, suppresses teleports and settles at rest",()=>{
 assert.equal(avatarStepDt(Infinity),0);assert.equal(avatarStepDt(-1),0);assert.equal(avatarStepDt(10),.1);
 assert.ok(Math.abs(avatarAngle(2*Math.PI+.2)-.2)<1e-9);assert.ok(avatarCorrection(1.81));assert.ok(!avatarCorrection(.2));assert.ok(avatarTeleport(6.1));
 const gait=createAvatarMotion("guest");
 let f=gait.read();for(let i=0;i<60;i++)f=gait.update(.025,1/60,false);
 assert.ok(f.speed>1.3&&f.speed<1.6);assert.ok(Math.abs(f.swing)<=.58);assert.ok(Math.abs(f.bob)<=.016);
 gait.reset();f=gait.update(5,1/60,false);assert.equal(f.speed,0);assert.equal(f.phase,0);
 for(let i=0;i<60;i++)f=gait.update(0,1/60,false);
 assert.equal(f.speed,0);assert.equal(f.swing,0);
 for(let i=0;i<60;i++)f=gait.update(.10,1/60,true);assert.equal(f.speed,0);
});
test("Deterministic eye blink is finite and has visible open/closed cycles",()=>{
 const a=createAvatarMotion("guest"),b=createAvatarMotion("guest"),values=[];
 for(let i=0;i<600;i++){
  const x=a.update(0,1/60,false),y=b.update(0,1/60,false);assert.equal(x.blink,y.blink);assert.ok(x.blink>=.08-1e-8&&x.blink<=1);values.push(x.blink);
 }
 assert.ok(Math.min(...values)<.2&&Math.max(...values)===1);
});
test("Native head/gait and wrist props retain seat order, phone ownership and exact stale privacy settle",()=>fixture(()=>{
 const a=createAvatar(pose,false);
 try{
  moveAvatar(a,{...pose,x:1.0,ry:.3,activity:"reach"});step(a,12);
  assert.ok(a.limbs[0].rotation.x>.65);assert.ok(a.limbs[0].children[1].rotation.x>.2);
  assert.ok(a.head.rotation.x<0);assert.ok(a.motion.read().speed>0);
  moveAvatar(a,{...pose,x:1.4,ry:.3,phone:true,phoneEpoch:3,activity:"drink",seated:true});step(a,120);
  assert.ok(Math.abs(a.limbs[2].rotation.x-1.52)<.001&&Math.abs(a.limbs[2].children[1].rotation.x+1.52)<.001);
  assert.equal(a.phoneEpoch,3);assert.equal(a.lift,1);assert.ok(a.phone.body.visible&&a.cup.visible);
  assert.ok(a.head.rotation.x<-.15);
  const wrist=i=>{const shoulder=a.limbs[i],elbow=shoulder.children[1];return new THREE.Vector3(0,-.29,-.012).applyEuler(elbow.rotation).add(elbow.position).applyEuler(shoulder.rotation).add(shoulder.position);};
  assert.ok(wrist(1).distanceTo(a.phone.body.position)<.08);assert.ok(wrist(0).distanceTo(a.cup.position)<.08);
  settleAvatar(a);assert.equal(a.activity,undefined);assert.equal(a.holding,false);assert.equal(a.phone.display.material.color.getHex(),0x080808);
  step(a,120);assert.equal(a.lift,0);assert.equal(a.phone.body.visible,false);assert.equal(a.cup.visible,false);assert.equal(a.seated,true);assert.equal(a.motion.read().speed,0);
 }finally{disposeAvatar(a);}
}));
test("Teleport snaps transform, resets gait and yaw, no false strides on return",()=>fixture(()=>{
 const a=createAvatar(pose);
 try{
  moveAvatar(a,{...pose,x:1});step(a,8);assert.ok(a.motion.read().speed>0);
  moveAvatar(a,{...pose,x:20,y:4.2,z:12,ry:Math.PI-.05});
  assert.deepEqual(a.model.position.toArray(),[20,2.6,12]);assert.equal(a.model.rotation.y,Math.PI-.05);assert.equal(a.motion.read().speed,0);
  stepAvatar(a,NaN);stepAvatar(a,-1);assert.ok(finite(a.model.position));
  step(a,10);assert.equal(a.stride,0);assert.equal(a.motion.read().speed,0);
  moveAvatar(a,{...pose,x:20.2,y:4.2,z:12,ry:-Math.PI+.05});step(a,1);
  assert.ok(Math.abs(avatarAngle(a.model.rotation.y-(Math.PI-.05)))<.1);
 }finally{disposeAvatar(a);}
}));
test("Mobile retains native joints and face with fewer geometry vertices and half-size name atlas",()=>fixture(()=>{
 const full=createAvatar(pose,false),compact=createAvatar(pose,true);
 function metrics(a){let vertices=0,meshes=0,tag=0;a.model.traverse(o=>{if(o.isMesh){vertices+=o.geometry.getAttribute("position").count;meshes++;}if(o.isSprite)tag=o.material.map.image.width;});return {vertices,meshes,tag};}
 try{
  const hi=metrics(full),lo=metrics(compact);
  assert.ok(lo.vertices<hi.vertices*.8,JSON.stringify({hi,lo}));assert.ok(lo.meshes<35&&hi.meshes<35,JSON.stringify({hi,lo}));
  assert.equal(lo.tag,256);assert.equal(hi.tag,512);assert.equal(compact.limbs.length,4);
  assert.ok(compact.head instanceof THREE.Group&&compact.eyes instanceof THREE.Group);
  assert.ok(avatarDetail(true).head<avatarDetail(false).head);
 }finally{disposeAvatar(full);disposeAvatar(compact);}
}));
