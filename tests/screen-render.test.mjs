import test from "node:test";
import assert from "node:assert/strict";
import {appleRenderScale, isAppleTouchDevice, createRenderBacklog, createDrawWatchdog, protectOverlay} from "../src/video-render.ts";

test("an unresolved mobile GPU queue triggers recovery only after continuous visible starvation", () => {
  const queue = createRenderBacklog({onSubmittedWorkDone:()=>new Promise(()=>{})});
  const stalled = createDrawWatchdog();
  queue.submitted(0);
  assert.equal(queue.ready,true);
  for(let frame=2;frame<8;frame++)queue.submitted(frame);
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

test("completed submissions release their draw slots", async () => {
  const fences=[];
  const queue=createRenderBacklog({onSubmittedWorkDone:()=>new Promise(resolve=>fences.push(resolve))});
  queue.submitted(1);
  queue.submitted(2);
  fences[1]();
  await Promise.resolve();
  assert.equal(queue.pending,0);
  assert.ok(queue.ready);
});

test("a rejected GPU fence closes the draw gate until renderer replacement", async () => {
  let reject, resolve;
  const queue = createRenderBacklog({onSubmittedWorkDone:() => new Promise((ok, fail) => {
    if (!resolve) resolve = ok; else reject = fail;
  })});
  queue.submitted(0);
  queue.submitted(16);
  reject(Error("device lost"));
  await Promise.resolve();
  assert.equal(queue.failed, true);
  assert.equal(queue.ready, false);
  assert.equal(queue.pending, 0);
  resolve();
  await Promise.resolve();
  queue.submitted(32);
  assert.equal(queue.ready, false);
  assert.equal(queue.pending, 0);
  const replacement = createRenderBacklog();
  assert.equal(replacement.failed, false);
  assert.equal(replacement.ready, true);
});
test("a synchronous fence failure also closes the draw gate", () => {
  const queue = createRenderBacklog({onSubmittedWorkDone:() => {throw Error("device lost");}});
  queue.submitted(0);
  assert.equal(queue.failed, true);
  assert.equal(queue.ready, false);
  assert.equal(queue.pending, 0);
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

test("iPhone and desktop-mode iPad use the protected graphics path", () => {
  const apple = (userAgent,maxTouchPoints) => isAppleTouchDevice({userAgent,maxTouchPoints});
  assert.equal(apple("Mozilla/5.0 (iPhone; CPU iPhone OS 18)",5),true);
  assert.equal(apple("Mozilla/5.0 (Macintosh; Intel Mac OS X)",5),true);
  assert.equal(apple("Mozilla/5.0 (Macintosh; Intel Mac OS X)",0),false);
  assert.equal(apple("Mozilla/5.0 (Linux; Android 16)",5),false);
});

test("iOS attachments stay bounded across rotation without increasing a lower user scale", () => {
  for (const [w,h] of [[390,844],[844,390],[1024,1366]]) {
    const scale=appleRenderScale(w,h,3);
    assert.ok(Math.floor(w*scale)*Math.floor(h*scale)<=950000);
    assert.equal(scale,appleRenderScale(h,w,3));
    assert.equal(appleRenderScale(w,h,.6),.6);
  }
});
