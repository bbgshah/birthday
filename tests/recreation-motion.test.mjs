import test from "node:test";
import assert from "node:assert/strict";
import {roll,clock,serve} from "../src/rooms/mansion/rooms/ball-motion.ts";
test("side and corner mouths capture the ball on its swept path independent of presentation FPS",()=>{
 function run(fps,z){
  const b={mesh:{position:{x:.42,z},visible:true},vx:2,vz:0,pocketed:false};
  const advance=clock(dt=>roll([b],0,0,dt));
  for(let i=0;i<fps;i++)advance(1/fps);
  assert.equal(b.pocketed,true);assert.equal(b.mesh.visible,false);assert.equal(b.vx,0);
  return b;
 }
 assert.deepEqual(run(30,0),run(120,0));
 assert.deepEqual(run(30,1.27),run(120,1.27));
});
test("non-pocket rails reflect and deterministic table tennis spin remains bounded",()=>{
 const b={mesh:{position:{x:.5,z:.5},visible:true},vx:2,vz:0};
 const advance=clock(dt=>roll([b],0,0,dt));
 for(let i=0;i<8;i++)advance(1/60);
 assert.ok(b.vx<0);assert.equal(b.mesh.visible,true);
 function run(fps){const p={x:0,y:0,z:0},motion=serve(p,0,0);motion.launch();for(let i=0;i<fps*4;i++){motion.advance(1/fps);assert.ok(Math.abs(p.x)<=.731);}return p;}
 assert.deepEqual(run(30),run(120));
});

test("rim contact distinguishes clear centre from swept solid ring",async()=>{
  const {rimNormal}=await import("../src/rooms/mansion/court-shot.ts");
  const {HOOP}=await import("../src/rooms/mansion/court-layout.ts");
  assert.equal(rimNormal({x:HOOP.x,y:HOOP.y,z:HOOP.z}),null);
  const hit=rimNormal({x:HOOP.x+HOOP.radius,y:HOOP.y+.06,z:HOOP.z});
  assert.ok(hit&&hit.y>.98&&hit.depth>0);
  assert.equal(rimNormal({x:HOOP.x+HOOP.radius,y:HOOP.y+.2,z:HOOP.z}),null);
});
