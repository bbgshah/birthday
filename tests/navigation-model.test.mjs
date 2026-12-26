import test from "node:test";
import assert from "node:assert/strict";
import {sweepGround,findStandingExit,easedFloor} from "../src/rooms/navigation-model.ts";
import {normalizeMovement,updateMovementKey,DEFAULT_MOVEMENT} from "../src/movement-preferences.ts";
import {doorCrossing,manualDoorTarget} from "../src/rooms/door-hold.ts";
import {curtainDuration,createMotion} from "../src/rooms/motion.ts";
test("swept walk cannot jump through a narrow barrier and slides on the clear axis",()=>{
  const clear=(x,z)=>!(x>.45&&x<.56);
  const p=sweepGround({x:0,z:0},{x:1.2,z:.8},clear);
  assert.ok(p.x<=.45&&p.x>.3);assert.ok(Math.abs(p.z-.8)<1e-8);
  const same=sweepGround({x:0,z:0},{x:1e8,z:1},()=>true);
  assert.deepEqual(same,{x:0,z:0});
});
test("standing exit prefers the authored aisle, avoids blocked furniture and refuses all blocked exits",()=>{
  const preferred={x:0,z:0},entry={x:-1.2,z:0};
  assert.deepEqual(findStandingExit(preferred,entry,()=>true),preferred);
  const p=findStandingExit(preferred,entry,p=>p.x<-.35);
  assert.ok(p.x<-.35);
  assert.deepEqual(findStandingExit(preferred,entry,p=>p.x===entry.x),entry);
  assert.equal(findStandingExit(preferred,entry,()=>false),null);
});
test("visual stairs converge without changing physical destination and lifts snap",()=>{
  let h=0;
  for(let i=0;i<60;i++)h=easedFloor(h,.176,1/60);
  assert.ok(Math.abs(h-.176)<1e-5);
  assert.equal(easedFloor(0,.176,1/60,true),.176);
  assert.equal(easedFloor(0,4.2,1/60),4.2);
});
test("door crossing catches a swept short segment from either side but not teleport or another floor",()=>{
  const c={x:0,y:1.6,z:0},a={x:0,y:1.6,z:-1},b={x:0,y:1.6,z:1};
  assert.equal(doorCrossing(b,a,c,1),true);assert.equal(doorCrossing(a,b,c,1),true);
  assert.equal(doorCrossing({x:0,y:5.8,z:1},{x:0,y:5.8,z:-1},c,1),false);
  assert.equal(doorCrossing({x:0,y:1.6,z:10},{x:0,y:1.6,z:-10},c,1),false);
  assert.equal(manualDoorTarget(false,true,false,false),0);
  assert.equal(manualDoorTarget(false,true,false,true),1);
});
test("toggle walk rejects repeat, unifies arrows/WASD and clears the opposite direction",()=>{
  const keys={};
  updateMovementKey(keys,"KeyW",true,true);assert.equal(keys.KeyW,true);
  updateMovementKey(keys,"ArrowUp",true,true,true);assert.equal(keys.KeyW,true);
  updateMovementKey(keys,"KeyW",false,true);assert.equal(keys.KeyW,true);
  updateMovementKey(keys,"ArrowDown",true,true);assert.equal(keys.KeyW,undefined);assert.equal(keys.KeyS,true);
  updateMovementKey(keys,"KeyS",true,true);assert.deepEqual(keys,{});
  updateMovementKey(keys,"ArrowUp",true,false);updateMovementKey(keys,"ArrowUp",false,false);assert.deepEqual(keys,{});
  assert.deepEqual(normalizeMovement({toggleWalk:1,walkSensitivity:Infinity}),DEFAULT_MOVEMENT);
  assert.equal(normalizeMovement({walkSensitivity:2,lookSensitivity:.1}).walkSensitivity,1.5);
  assert.equal(normalizeMovement({walkSensitivity:2,lookSensitivity:.1}).lookSensitivity,.5);
});
test("longer curtain tracks share constant physical average travel speed with smooth bounded movement",()=>{
  assert.ok(Math.abs(2/curtainDuration(2)-4/curtainDuration(4))<1e-9);
  const travel=createMotion(0,curtainDuration(2));
  let last=0;for(let i=0;i<150;i++){const next=travel(1,1/60);assert.ok(next>=last&&next<=1);last=next;}
  assert.equal(last,1);
});
