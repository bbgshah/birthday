import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { clock, roll, serve } from "../src/rooms/mansion/rooms/ball-motion.ts";

test("upper gallery has ambient light only and ground lift stays lit", () => {
  const b = gunzipSync(readFileSync(new URL("../src/assets/mansion-lighting.bin", import.meta.url)));
  const start = 4 + b.readUInt32LE(0);
  const f = JSON.parse(b.subarray(4,start))[0];
  const [w,h] = f.size;
  for (const p of [[18,5.8,-1.6],[8,5.8,2],[28,5.8,2],[8,8.65,2],[28,8.65,2],[18,1.6,-1.6]]) {
    const [x,y,z] = p.map((a,i) => Math.floor((a-f.origin[i])/f.step));
    const energy = 24*(b[start+4*(x+w*(y+h*z))+3]/255)**2;
    assert.ok(p[1] < 4 ? energy > 9 && energy < 11 : energy >= 0 && energy < 1, p.join(","));
  }
});

test("serve clears the net, bounces on each half and settles consistently", () => {
  function run(fps) {
    const p = {};
    const motion = serve(p,28.55,5.75);
    motion.launch();
    const hits = new Set();
    for (let frame=0; frame<fps*4; frame++) {
      motion.advance(1/fps);
      if (Math.abs(p.z-5.75)<.035) assert.ok(p.y > 1.009);
      if (p.y<.85) hits.add(Math.sign(p.z-5.75));
      assert.ok(p.y>=.82 && Math.abs(p.z-5.75)<1.36);
    }
    assert.equal(hits.size,2);
    assert.equal(p.y,.82);
    return p;
  }
  assert.deepEqual(run(30),run(120));
});

test("billiards transfers momentum without tunnelling on slow frames", () => {
  function run(fps) {
    const ball = (z,vz) => ({ mesh:{position:{x:0,z}}, vx:0, vz });
    const balls = [ball(.2,-2.3),ball(0,0)];
    const advance = clock(dt => roll(balls,0,0,dt));
    for (let i=0;i<fps/5;i++) advance(1/fps);
    assert.ok(balls[1].vz < -2 && balls[0].vz > -.1);
    assert.ok(balls[0].mesh.position.z - balls[1].mesh.position.z >= .07);
    return balls;
  }
  assert.deepEqual(run(20),run(120));
});

test("fixed-step launches are independent of fractional idle time",()=>{
  let steps=0;
  const tick=clock(()=>steps++);
  tick(1/480);assert.equal(steps,0);
  tick.reset();tick(1/480);assert.equal(steps,0);
  tick(1/480);assert.equal(steps,1);
  const a={},b={};
  const first=serve(a,28.55,5.75),second=serve(b,28.55,5.75);
  for(let i=0;i<91;i++)second.advance(1/137);
  first.launch();second.launch();
  for(let i=0;i<19;i++){first.advance(1/93);second.advance(1/93);}
  assert.deepEqual(a,b);
  for(let i=0;i<400;i++){first.advance(1/60);second.advance(1/60);}
  second.advance(1/480);
  first.launch();second.launch();
  first.advance(1/60);second.advance(1/60);
  assert.deepEqual(a,b);
});
