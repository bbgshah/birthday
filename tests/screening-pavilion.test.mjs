import test from "node:test";
import assert from "node:assert/strict";
import {SCREENING as B,SCREENING_ENTRY as ENTRY,SCREENING_PATH as PATH,SCREENING_SCREEN as SCREEN,SCREENING_SEATS as SEATS,SCREENING_CONSOLE as CONSOLE,SCREENING_LIGHTS,screeningWalls,screeningBlocks,screeningDoorX,screeningDoorClear,screeningRouteClear,screeningInside,screeningCanvasSize,screeningFit,screeningFileKind,screeningVideoAllowed} from "../src/rooms/mansion/screening-layout.ts";
import {CORE_BOUNDS} from "../src/rooms/mansion/core-bounds.ts";
import {CONSERVATORY} from "../src/rooms/mansion/conservatory-layout.ts";
import {COURT,COURT_PATH} from "../src/rooms/mansion/court-layout.ts";
import {KOI} from "../src/rooms/mansion/koi-layout.ts";
import {WELLNESS} from "../src/rooms/mansion/wellness-layout.ts";
import {ATELIER} from "../src/rooms/mansion/atelier-layout.ts";
import {OBSERVATORY} from "../src/rooms/mansion/observatory-layout.ts";
import {LIBRARY} from "../src/rooms/mansion/library-layout.ts";
import {annexAtPoint,annexLightFade,annexSupplyBounds} from "../src/rooms/mansion/annex-lighting.ts";
import {chooseEstateProbe,REFLECTION_ROOMS} from "../src/rooms/mansion/reflection-probes.ts";
import {reflectionCircuit,reflectionExposure} from "../src/rooms/mansion/reflection-exposure.ts";
import {roomLocationLabel} from "../src/phone-home-model.ts";
import {lawnDetailAllowed} from "../src/rooms/mansion/ground-surface.ts";

const overlap=(a,b)=>a.x1<b.x2&&a.x2>b.x1&&a.z1<b.z2&&a.z2>b.z1;
function walk(points,open=true){
 for(let i=1;i<points.length;i++){
  const [x,z]=points[i-1],[u,v]=points[i],steps=Math.ceil(Math.hypot(u-x,v-z)/.035);
  for(let j=0;j<=steps;j++){const t=j/steps;assert.ok(screeningRouteClear(x+(u-x)*t,z+(v-z)*t,.28,open),`${x+(u-x)*t},${z+(v-z)*t}`);}
 }
}

test("private surface screening plot does not overlap the original house or any existing/approved pavilion",()=>{
 for(const plot of [CORE_BOUNDS,CONSERVATORY,COURT,KOI,WELLNESS,ATELIER,OBSERVATORY,LIBRARY,
  {x1:36.8,x2:48.8,z1:13.3,z2:21.6},{x1:3.6,x2:13.8,z1:-31.2,z2:-22.8}])assert.equal(overlap(B,plot),false);
 assert.ok(B.x1>COURT.x2&&B.x2<CORE_BOUNDS.x1&&B.z1>CONSERVATORY.z2);
 assert.ok(Math.abs(PATH.z-PATH.depth/2-B.z2)<1e-9);
 assert.ok(Math.abs(PATH.z+PATH.depth/2-(COURT_PATH.z-COURT_PATH.depth/2))<1e-9);
 assert.ok(PATH.x-PATH.width/2>=COURT_PATH.x-COURT_PATH.width/2&&PATH.x+PATH.width/2<=COURT_PATH.x+COURT_PATH.width/2);
 for(const wall of screeningWalls())assert.ok(wall.x-wall.w/2>=B.x1-1e-8&&wall.x+wall.w/2<=B.x2+1e-8&&wall.z-wall.d/2>=B.z1-1e-8&&wall.z+wall.d/2<=B.z2+1e-8);
 assert.equal(screeningInside({x:B.x,y:-12,z:B.z}),false);
 assert.equal(lawnDetailAllowed(B.x,B.z,{x1:-21,x2:57,z1:-38,z2:42},CORE_BOUNDS),false);
 assert.equal(lawnDetailAllowed(PATH.x,PATH.z,{x1:-21,x2:57,z1:-38,z2:42},CORE_BOUNDS),false);
});

test("real door and furniture margins permit all three native seating approaches and block closed walls",()=>{
 const outside=[ENTRY.x,COURT_PATH.z],inside=[ENTRY.x,B.z2-.62];
 walk([outside,inside,[1.27,17.8],[1.27,15.55]]);
 for(const seat of SEATS)walk([outside,inside,[1.22,seat.z],[seat.x+1.02,seat.z]]);
 const consoleApproach=[CONSOLE.x-CONSOLE.w/2-.40,CONSOLE.z];walk([outside,inside,[1.22,CONSOLE.z],consoleApproach]);
 assert.equal(screeningRouteClear(ENTRY.x,B.z2-.10,.28,false),false);
 assert.equal(screeningRouteClear(ENTRY.x,B.z2-.10,.28,true),true);
 for(let x=B.x1+.1;x<=B.x2-.1;x+=.07)assert.equal(screeningRouteClear(x,B.z2-.1,.28,false),false);
 for(const seat of SEATS)assert.equal(screeningRouteClear(seat.x,seat.z,.28,true),false);
 assert.equal(screeningRouteClear(CONSOLE.x,CONSOLE.z,.28,true),false);
 const door=screeningBlocks().find(b=>b.door);assert.equal(door.w,ENTRY.width);
 assert.ok(screeningDoorX(1)+ENTRY.width/2<ENTRY.x-ENTRY.width/2);
 assert.ok(screeningDoorX(1)-ENTRY.width/2>B.x1+.2);
 assert.equal(screeningDoorClear(.96),false);assert.equal(screeningDoorClear(.98),true);
});

test("screen proportions, seats and local photometric practicals remain inside the opaque enclosure",()=>{
 assert.ok(Math.abs(SCREEN.width/SCREEN.height-16/9)<1e-10);
 assert.ok(SCREEN.bottom+SCREEN.height<B.height-.25&&SCREEN.z-SCREEN.width/2>B.z1+.2&&SCREEN.z+SCREEN.width/2<B.z2-.2);
 for(const seat of SEATS){assert.ok(seat.x-SCREEN.x>2.3&&seat.x-SCREEN.x<2.8);assert.ok(screeningInside({x:seat.x,y:1.15,z:seat.z}));}
 for(const p of SCREENING_LIGHTS){assert.equal(annexAtPoint(p.x,p.y,p.z),"screening");assert.equal(annexLightFade("screening",p.x,p.y,p.z),1);}
 assert.equal(annexLightFade("screening",B.x2+.13,1.5,B.z),0);
 const supply=annexSupplyBounds("screening");assert.ok(supply.x2<CORE_BOUNDS.x1);
 assert.ok(!overlap(supply,annexSupplyBounds("conservatory")));
 assert.ok(!overlap(supply,annexSupplyBounds("court")));
 assert.ok(supply.z1>annexSupplyBounds("conservatory").z2&&supply.x1>annexSupplyBounds("court").x2);
 // Real side circulation includes the 10 cm fabric/wood lining and the
 // 28 cm player margin, not just nominal centreline coordinates.
 const near=screeningBlocks().filter(p=>p.top===1.48);
 assert.ok(near[0].z-near[0].d/2-(B.z1+.20+.10)>.56);
 assert.ok((B.z2-.20-.10)-(near[2].z+near[2].d/2)>.56);
});

test("independent screening reflection selects and holds its local capture, dark regardless of daylight with lights off",()=>{
 const core=CORE_BOUNDS,pick=(previous,x,z,zone)=>chooseEstateProbe(previous,1.6,x,z,zone,core,4.2);
 assert.ok(REFLECTION_ROOMS.includes("screening"));
 assert.equal(pick("garden",B.x,B.z,"screening"),"screening");
 assert.equal(pick("screening",ENTRY.x,ENTRY.z+.18,"grounds"),"screening");
 assert.equal(pick("screening",ENTRY.x,ENTRY.z+.65,"grounds"),"garden");
 assert.equal(reflectionCircuit("screening",B.x,B.z),"screening");
 for(const day of [0,.4,1.12]){assert.equal(reflectionExposure("screening",day,true),1);assert.equal(reflectionExposure("screening",day,false),.16);}
 assert.match(roomLocationLabel("screening"),/screening pavilion/i);
});

test("local-only media policy protects mobile allocations and rejects SVG, remote-like or oversized images",()=>{
 assert.deepEqual(screeningCanvasSize(true),{w:640,h:360,fps:15});assert.deepEqual(screeningCanvasSize(false),{w:1280,h:720,fps:24});
 assert.deepEqual(screeningFit(100,100,640,360),{x:140,y:0,w:360,h:360});
 assert.deepEqual(screeningFit(1920,1080,640,360),{x:0,y:0,w:640,h:360});
 assert.equal(screeningFit(0,100,640,360),null);
 assert.equal(screeningFileKind({name:"local.png",type:"image/png",size:100}),"image");
 assert.equal(screeningFileKind({name:"local.mp4",type:"video/mp4",size:100}),"video");
 assert.equal(screeningFileKind({name:"clip.webm",type:"",size:100}),"video");
 assert.equal(screeningFileKind({name:"fake.png",type:"image/svg+xml",size:100}),null);
 assert.equal(screeningFileKind({name:"large.png",type:"image/png",size:33*1024*1024}),null);
 assert.equal(screeningFileKind({name:"remote.html",type:"text/html",size:100}),null);
 assert.equal(screeningVideoAllowed(1920,1080,true),true);assert.equal(screeningVideoAllowed(3840,2160,true),false);assert.equal(screeningVideoAllowed(3840,2160,false),true);
});
