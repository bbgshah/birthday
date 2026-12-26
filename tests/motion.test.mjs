import test from "node:test";
import assert from "node:assert/strict";
import { createMotion, travel } from "../src/rooms/motion.ts";

test("door travel starts and settles gently with consistent timing", () => {
  for (const fps of [20, 30, 60, 90, 120]) {
    const move = createMotion(0, 1, 1.2);
    let previous = 0;
    for (let i = 1; i <= fps; i++) {
      const x = move(1, 1/fps);
      assert.ok(Math.abs(x - travel(i/fps)) < 1e-12);
      assert.ok(x >= previous && x - previous <= 1.43/fps);
      if (i === 1 || i === fps) assert.ok(x - previous < .11/fps);
      previous = x;
    }
    assert.equal(move(1, 1/fps), 1);
    for (let i = 0; i < fps*1.2; i++) move(0, 1/fps);
    assert.equal(move(0, 1/fps), 0);
  }
});

test("a reversal brakes before changing direction and repeated toggling stays bounded", () => {
  const move = createMotion(0, .8);
  for (let i = 0; i < 24; i++) move(1, 1/60);
  let last = move(0, 1/60);
  assert.ok(last > .5);
  for (let i = 0; i < 2000; i++) {
    const x = move(Number(i%43 < 21), 1/60);
    assert.ok(x >= 0 && x <= 1 && Math.abs(x-last) < .031);
    last = x;
  }
  for (let i = 0; i < 90; i++) last = move(0, 1/60);
  assert.equal(last, 0);
});

test("a stalled frame cannot skip the door stroke", () => {
  const move = createMotion(1, 1);
  for (const dt of [0,-1,NaN,Infinity]) assert.equal(move(0,dt),1);
  assert.ok(move(0,5) > .99);
});

test("a late join resumes the authoritative phase, including a braking reversal",()=>{
  const host=createMotion(0,.72,.96),guest=createMotion(0,.72,.96);
  for(let i=0;i<23;i++)host(1,1/60);
  for(let i=0;i<3;i++)host(0,1/60);
  assert.equal(guest.sync(host.phase()),true);
  for(let i=0;i<90;i++)assert.equal(guest(0,1/60),host(0,1/60));
  assert.equal(guest.phase().position,0);
  assert.equal(guest.sync({...host.phase(),elapsed:Infinity}),false);
  assert.equal(guest.sync({...host.phase(),position:2}),false);
});

test("shared curtain requests exclude locally simulated phases",async()=>{
  const {sharedMotion,motionRequest}=await import("../src/party-state.ts");
  const old=globalThis.window;globalThis.window={};
  let open=false;const move=createMotion(0,1.35);
  try{
    sharedMotion("curtain:test",()=>open,v=>{open=v;},move.phase,v=>{move.sync(v);});
    const channel=window.SyncShared["curtain:test"];
    assert.deepEqual(channel.guestPatch({open:true,motion:{position:999}}),{open:true});
    assert.deepEqual(motionRequest({motion:{position:.6}}),{});
    channel.set({open:true});
    move(1,.05);
    assert.ok(channel.get().motion.position>0);
    const authority=createMotion(1,1.35);
    channel.set({open:true,motion:authority.phase()});
    assert.equal(move.phase().position,1);
  }finally{globalThis.window=old;}
});
