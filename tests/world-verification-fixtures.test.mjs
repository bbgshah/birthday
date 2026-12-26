import {QUIET} from "../src/rooms/mansion/quiet-garden-layout.ts";
import {TERRACE} from "../src/rooms/mansion/terrace-layout.ts";
import {WORKSHOP} from "../src/rooms/mansion/workshop-layout.ts";
import {ART} from "../src/rooms/mansion/art-layout.ts";
import {RECEPTION} from "../src/rooms/mansion/reception-layout.ts";
import {FITNESS} from "../src/rooms/mansion/fitness-layout.ts";
import {SPA} from "../src/rooms/mansion/spa-layout.ts";
import {ARCADE} from "../src/rooms/mansion/arcade-layout.ts";
import {GREENHOUSE} from "../src/rooms/mansion/greenhouse-layout.ts";
import {CHESS} from "../src/rooms/mansion/chess-layout.ts";
import {MUSIC} from "../src/rooms/mansion/music-layout.ts";
import {SCREENING} from "../src/rooms/mansion/screening-layout.ts";
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {WORLD_ROOMS} from "../src/rooms/index.ts";
import {CONSERVATORY} from "../src/rooms/mansion/conservatory-layout.ts";
import {WELLNESS} from "../src/rooms/mansion/wellness-layout.ts";
import {OBSERVATORY} from "../src/rooms/mansion/observatory-layout.ts";
import {ATELIER} from "../src/rooms/mansion/atelier-layout.ts";
import {COURT} from "../src/rooms/mansion/court-layout.ts";
import {LIBRARY} from "../src/rooms/mansion/library-layout.ts";
import {KOI} from "../src/rooms/mansion/koi-layout.ts";
import {gardenSuite} from "../src/rooms/mansion/rooms/garden-suite.ts";
import {silkSuite} from "../src/rooms/mansion/rooms/silk-suite.ts";
import {westGuest} from "../src/rooms/mansion/rooms/west-guest.ts";
import {eastGuest} from "../src/rooms/mansion/rooms/east-guest.ts";
const {rooms}=JSON.parse(readFileSync(new URL("../scripts/world-regression-cases.json",import.meta.url)));
const cases=new Map(rooms.map(room=>[room.id,room]));

test("all registered rooms have unique cold/warm fixtures or a documented service entrance",()=>{
 assert.equal(cases.size,rooms.length);
 for(const id of WORLD_ROOMS){
  const room=cases.get(id);
  assert.ok(room?.warm,id);
  assert.ok(room.cold||id==="speaker-gallery",id);
 }
});

test("extension and suite cold seeds are interior and warm approach starts beyond their registered bounds",()=>{
 const bounds={conservatory:CONSERVATORY,wellness:WELLNESS,observatory:OBSERVATORY,atelier:ATELIER,court:COURT,library:LIBRARY,koi:KOI,greenhouse:GREENHOUSE,chess:CHESS,music:MUSIC,screening:SCREENING,arcade:ARCADE,spa:SPA,fitness:FITNESS,reception:RECEPTION,art:ART,workshop:WORKSHOP,terrace:TERRACE,quiet:QUIET,
  L2:gardenSuite,L3:silkSuite,L4:westGuest,L5:eastGuest};
 const inside=(box,point)=>point.x>box.x1&&point.x<box.x2&&point.z>box.z1&&point.z<box.z2;
 for(const [id,box] of Object.entries(bounds)){
  const {cold,warm}=cases.get(id);
  assert.ok(inside(box,cold),id+" cold");
  assert.equal(inside(box,warm.save),false,id+" approach");
  // Pure route direction sanity: the approach's heading must point through
  // the correct wall. Actual traversal/collisions are checked in browser.
  const yaw=warm.save.yaw,dirs={w:[0,1],s:[0,-1],d:[1,0],a:[-1,0]};
  const [side,forward]=dirs[warm.key];
  const next={x:warm.save.x+3*(-Math.sin(yaw)*forward+Math.cos(yaw)*side),z:warm.save.z+3*(-Math.cos(yaw)*forward-Math.sin(yaw)*side)};
  assert.ok(inside(box,next),id+" route heading");
 }
});
