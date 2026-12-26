import test from "node:test";
import assert from "node:assert/strict";
import {GREENHOUSE as B,GREENHOUSE_ENTRY as E,GREENHOUSE_PATH as PATH,GREENHOUSE_BEDS,GREENHOUSE_BENCH,GREENHOUSE_SEATS,GREENHOUSE_TANK,GREENHOUSE_LIGHTS,GREENHOUSE_CAPTURE,greenhousePathX,greenhousePlantBudget,greenhouseWalls} from "../src/rooms/mansion/greenhouse-layout.ts";
import {greenhouseLeaf,greenhouseMaterialMaps,irrigationDroplet,ventilationAngle} from "../src/rooms/mansion/greenhouse-model.ts";
import {OBSERVATORY,OBSERVATORY_PATH} from "../src/rooms/mansion/observatory-layout.ts";
import {LIBRARY} from "../src/rooms/mansion/library-layout.ts";
import {WELLNESS} from "../src/rooms/mansion/wellness-layout.ts";
import {KOI} from "../src/rooms/mansion/koi-layout.ts";
import {CONSERVATORY} from "../src/rooms/mansion/conservatory-layout.ts";
import {ATELIER} from "../src/rooms/mansion/atelier-layout.ts";
import {COURT} from "../src/rooms/mansion/court-layout.ts";
import {annexSupplyBounds,annexAtPoint,annexLightFade} from "../src/rooms/mansion/annex-lighting.ts";
import {lawnDetailAllowed} from "../src/rooms/mansion/ground-surface.ts";
import {chooseEstateProbe,REFLECTION_ROOMS} from "../src/rooms/mansion/reflection-probes.ts";
import {reflectionCircuit} from "../src/rooms/mansion/reflection-exposure.ts";
import {roomLocationLabel} from "../src/phone-home-model.ts";
const core={x1:4,x2:32,z1:-10,z2:20},grounds={x1:-21,x2:57,z1:-38,z2:42};
const overlap=(a,b)=>a.x1<b.x2&&a.x2>b.x1&&a.z1<b.z2&&a.z2>b.z1;

test("New greenhouse fits the reserved vacant north lawn and all old rooms, trees and path",()=>{
 assert.ok(B.x1>=3.6&&B.x2<=13.8&&B.z1>=-31.2&&B.z2<=-22.8);
 for(const old of [core,OBSERVATORY,LIBRARY,WELLNESS,KOI,CONSERVATORY,ATELIER,COURT,{x1:36.8,x2:48.8,z1:13.3,z2:21.6}])assert.equal(overlap(B,old),false);
 assert.ok(B.z1>=-33.7+2.4,"rear perimeter tree centerline stays outside");
 assert.ok(PATH.z2>=OBSERVATORY_PATH.z-OBSERVATORY_PATH.depth/2);
 assert.equal(greenhousePathX(PATH.z1),E.x);
 const crossing=greenhousePathX(-22.12),half=PATH.walkWidth/2;
 // The two original adjacent bollard bases, x8.5 and11.7, leave the
 // entire center walking lane unblocked through the angled spur.
 assert.ok(crossing-half>8.5+.155&&crossing+half<11.7-.155);
 assert.equal(lawnDetailAllowed(B.x,B.z,grounds,core),false);
 assert.equal(lawnDetailAllowed(crossing,-22.12,grounds,core),false);
});
test("Native greenhouse room geometry preserves central aisle and stand-up exits",()=>{
 const left=Math.max(...GREENHOUSE_BEDS.filter(b=>b.x<B.x).map(b=>b.x+b.width/2));
 const right=Math.min(...GREENHOUSE_BEDS.filter(b=>b.x>B.x).map(b=>b.x-b.width/2));
 assert.ok(right-left>2.75);
 assert.ok(E.x-E.width/2>left&&E.x+E.width/2<right,"hinged leaf lies within aisle width");
 for(const b of GREENHOUSE_BEDS){
   assert.ok(b.x-b.width/2>B.x1+.7&&b.x+b.width/2<B.x2-.7);
   assert.ok(b.z-b.depth/2>B.z1+.9&&b.z+b.depth/2<B.z2-.9);
 }
 for(const seat of GREENHOUSE_SEATS){
   assert.ok(seat.x>left+.28&&seat.x<right-.28);
   assert.ok(seat.z+1.18>GREENHOUSE_BENCH.z+GREENHOUSE_BENCH.depth/2+.28);
 }
 assert.ok(GREENHOUSE_TANK.x-GREENHOUSE_TANK.radius>B.x1);
 const walls=greenhouseWalls(),doorway=walls.filter(w=>w.axis==="x"&&w.at===E.z);
 assert.equal(doorway.length,2);
 assert.equal(doorway[0].to,E.x-E.width/2);assert.equal(doorway[1].from,E.x+E.width/2);
});
test("Independent greenhouse supply, fixture coordinates and local capture remain isolated",()=>{
 const supply=annexSupplyBounds("greenhouse");
 for(const old of ["observatory","library","wellness","koi","conservatory","atelier","court"]){
   const s=annexSupplyBounds(old);assert.ok(!overlap(supply,s),old);
 }
 assert.ok(supply.z2< -22.12);
 for(const p of GREENHOUSE_LIGHTS){assert.equal(annexAtPoint(p.x,p.y,p.z),"greenhouse");assert.equal(annexLightFade("greenhouse",p.x,p.y,p.z),1);}
 assert.equal(reflectionCircuit("greenhouse",B.x,B.z),"greenhouse");
 assert.equal(chooseEstateProbe("garden",1.6,B.x,B.z,"greenhouse",core,4.2),"greenhouse");
 assert.equal(chooseEstateProbe("greenhouse",1.6,B.x,B.z2+.3,"grounds",core,4.2),"greenhouse");
 assert.ok(REFLECTION_ROOMS.includes("greenhouse"));
 assert.ok(GREENHOUSE_CAPTURE[0]>B.x1&&GREENHOUSE_CAPTURE[0]<B.x2&&GREENHOUSE_CAPTURE[1]>0&&GREENHOUSE_CAPTURE[1]<B.ridge&&GREENHOUSE_CAPTURE[2]>B.z1&&GREENHOUSE_CAPTURE[2]<B.z2);
 assert.equal(roomLocationLabel("greenhouse"),"G · North botanical greenhouse");
});
test("Species geometry and mobile plant budget are deterministic, distinct and bounded",()=>{
 const d=greenhousePlantBudget(false),m=greenhousePlantBudget(true);
 assert.ok(m.bladeSegments<d.bladeSegments&&m.fernPairs<d.fernPairs&&m.fernFronds<d.fernFronds&&m.drops<d.drops/2);
 const keys=["monstera","fern","orchid","succulent"],unique=new Set();
 for(const k of keys){
   const g=greenhouseLeaf(k,m.bladeSegments);assert.deepEqual(g,greenhouseLeaf(k,m.bladeSegments));
   assert.ok(g.positions.every(Number.isFinite)&&g.indices.every(i=>i>=0&&i<g.positions.length/3));
   assert.ok(g.uv.every(v=>v>=0&&v<=1));unique.add(JSON.stringify(g.positions));
 }
 assert.equal(unique.size,4);assert.ok(greenhouseLeaf("monstera",d.bladeSegments).indices.length<greenhouseLeaf("fern",d.bladeSegments).indices.length);
 for(const k of ["soil","paver","leaf"]){
  const a=greenhouseMaterialMaps(64,k),b=greenhouseMaterialMaps(64,k);assert.deepEqual(a,b);
  assert.equal(a.color.length,64*64*4);assert.ok(a.linear.every((v,i)=>i%4!==3||v===255));
 }
});
test("Irrigation droplet positions never escape beds or floor, and roof opening has bounded angle",()=>{
 for(let t=0;t<7;t+=.11)for(let i=0;i<52;i++){
   const p=irrigationDroplet(i,52,t),b=GREENHOUSE_BEDS[p.bed];
   assert.ok(Math.abs(p.x)<b.width/2&&Math.abs(p.z)<b.depth/2&&p.y>.55&&p.y<=2.56);
 }
 assert.equal(ventilationAngle(0,.35),.35);
 assert.ok(ventilationAngle(1,.35)<.35);
 assert.equal(ventilationAngle(2,.35),ventilationAngle(1,.35));
});
