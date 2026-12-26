import test from "node:test";
import assert from "node:assert/strict";
import { COURT as b,COURT_ENTRY as entry,COURT_PATH as path,HOOP,SHOT,BALL_RADIUS,COURT_LIGHTS } from "../src/rooms/mansion/court-layout.ts";
import { createCourtShot,courtPower } from "../src/rooms/mansion/court-shot.ts";
import { lawnDetailAllowed } from "../src/rooms/mansion/ground-surface.ts";
import { outdoorFogZone } from "../src/rooms/mansion/atmosphere-model.ts";
import { chooseEstateProbe } from "../src/rooms/mansion/reflection-probes.ts";
import { reflectionCircuit } from "../src/rooms/mansion/reflection-exposure.ts";
const core={x1:4,x2:32,z1:-10,z2:20},grounds={x1:-21,x2:57,z1:-38,z2:42};
test("new half-court remains outside the mansion and existing conservatory",()=>{
 assert.equal((b.x2-b.x1)*(b.z2-b.z1),120);
 assert.ok(b.x2<4&&b.z1>12.5&&b.z2<27);
 assert.equal(path.x-path.width/2,entry.x);
 assert.equal(path.x+path.width/2,core.x1);
 assert.equal(HOOP.y,3.05);
 assert.ok(HOOP.radius>BALL_RADIUS&&SHOT.x>HOOP.x+5);
 assert.equal(lawnDetailAllowed(b.x,b.z,grounds,core),false);
 assert.equal(lawnDetailAllowed(path.x,path.z,grounds,core),false);
 assert.equal(outdoorFogZone("court"),true);
 assert.equal(chooseEstateProbe("estate",1.6,b.x,b.z,"court",core,4.2),"garden");
 assert.equal(reflectionCircuit("court",b.x,b.z),"court");
 assert.ok(COURT_LIGHTS.every(p=>p.y<b.height&&p.x>b.x1&&p.x<b.x2&&p.z>b.z1&&p.z<b.z2));
});
test("timed court shot has a score window, deterministic fixed-step play and reset",()=>{
 function play(power,dt){
  const p={x:0,y:0,z:0},motion=createCourtShot(p);
  assert.equal(motion.launch(power),true);assert.equal(motion.launch(power),false);
  for(let i=0;i<Math.ceil(7/dt);i++)motion.advance(dt);
  assert.equal(motion.active(),false);assert.deepEqual(p,SHOT);
  return motion;
 }
 const a=play(.5,1/60),b=play(.5,1/30);
 assert.deepEqual(a.score(),{attempts:1,made:1});assert.deepEqual(a.score(),b.score());
 assert.deepEqual(play(0,1/60).score(),{attempts:1,made:0});
 assert.deepEqual(play(1,1/60).score(),{attempts:1,made:0});
 a.setScore({attempts:8,made:4});assert.deepEqual(a.score(),{attempts:8,made:4});
 a.setScore({attempts:2,made:7});assert.deepEqual(a.score(),{attempts:8,made:4});
 a.reset();assert.deepEqual(a.score(),{attempts:0,made:0});
 assert.ok(courtPower(0)>=0&&courtPower(10000)<=1);
});

test("a peer score snapshot arriving during the same shot cannot double count a basket",()=>{
 const p={x:0,y:0,z:0},shot=createCourtShot(p);
 shot.launch(.5);
 for(let i=0;i<35;i++)shot.advance(1/60);
 shot.setScore({attempts:1,made:1});
 for(let i=0;i<350;i++)shot.advance(1/60);
 assert.deepEqual(shot.score(),{attempts:1,made:1});
});

test("west court floodlights contribute actual baked energy on the expanded west lattice",async()=>{
 const {readFileSync}=await import("node:fs"),{gunzipSync}=await import("node:zlib");
 const raw=gunzipSync(readFileSync(new URL("../src/assets/mansion-lighting.bin",import.meta.url)));
 const start=4+raw.readUInt32LE(0),fixed=JSON.parse(raw.subarray(4,start))[0];
 const [w,h,d]=fixed.size;
 function energy(p){
  const [x,y,z]=p.map((a,i)=>Math.floor((a-fixed.origin[i])/fixed.step));
  if(x<0||x>=w||y<0||y>=h||z<0||z>=d)return 0;
  return 24*(raw[start+4*(x+w*(y+h*z))+3]/255)**2;
 }
 assert.ok(energy([-16.2,1.6,16.35])>.2,"westmost light inside the expanded volume");
 assert.ok(energy([-5.9,1.6,25.25])>.2);
 assert.equal(energy([-19.2,1.6,20.8]),0,"outside unrelated lawn remains dark");
});

test("an optimistic guest ball cannot overwrite the host scoreboard after synchronization",()=>{
 const p={x:0,y:0,z:0},guest=createCourtShot(p);
 guest.launch(.5);guest.setScore({attempts:1,made:0},true);
 for(let i=0;i<420;i++)guest.advance(1/60);
 assert.deepEqual(guest.score(),{attempts:1,made:0});
 guest.setScore({attempts:1,made:1},true);
 assert.deepEqual(guest.score(),{attempts:1,made:1});
 guest.launch(.5);guest.setScore({attempts:0,made:0},true);
 assert.equal(guest.active(),false);assert.deepEqual(guest.score(),{attempts:0,made:0});
 // A subsequent offline shot scores normally.
 guest.launch(.5);for(let i=0;i<420;i++)guest.advance(1/60);
 assert.deepEqual(guest.score(),{attempts:1,made:1});
});
