import test from "node:test";
import assert from "node:assert/strict";
import {createRenderBacklog, createDrawWatchdog, protectOverlay} from "../src/video-render.ts";

test("an unresolved mobile GPU queue triggers recovery only after continuous visible starvation", () => {
  const queue = createRenderBacklog({onSubmittedWorkDone:()=>new Promise(()=>{})});
  const stalled = createDrawWatchdog();
  queue.submitted(0);
  assert.equal(queue.ready,true);
  queue.submitted(16);
  assert.equal(queue.ready,false);
  assert.equal(stalled(32,!queue.ready),false);
  assert.equal(stalled(2000,false),false);
  assert.equal(stalled(60000,!queue.ready),false);
  assert.equal(stalled(62499,!queue.ready),false);
  assert.equal(stalled(62500,!queue.ready),true);
  assert.equal(stalled(62501,false),false);
});

test("completed submissions release both draw slots", async () => {
  const fences=[];
  const queue=createRenderBacklog({onSubmittedWorkDone:()=>new Promise(resolve=>fences.push(resolve))});
  queue.submitted(1);
  queue.submitted(2);
  fences[1]();
  await Promise.resolve();
  assert.equal(queue.pending,0);
  assert.ok(queue.ready);
});

test("a failed screen retries without blocking other overlays", t => {
  const warn=t.mock.method(console,"warn",()=>{});
  let attempts=0, frames=0;
  const phone=protectOverlay("phone",()=>{ if(++attempts===1)throw Error("projection"); });
  const tv=protectOverlay("tv",()=>frames++);
  for (const time of [0,16,32,250,266]) {phone(time);tv(time);}
  assert.equal(warn.mock.callCount(),1);
  assert.equal(frames,5);
  assert.equal(attempts,3);
});
