import test from "node:test";
import assert from "node:assert/strict";
import {CylinderGeometry} from "three";
import {roundedSeamPath,SEAT_SEAMS,seamLength,stitches,grilleMapSize,grillePixels,curtainColumns,curtainRows,curtainShape,screenSegments,screenSagitta,rayHeightAtX,stairMarkerLayout,rearDiffusionFins,trafficRunnerBounds} from "../src/rooms/auditorium/hall-detail-model.ts";
import {seatSeamGeometries} from "../src/rooms/auditorium/hall-seat-detail.ts";
import {AUDITORIUM as A,DECK_Y,FRONT_X,CTRL_X,FLIGHT,FOYER,SIDE_STAIRS,SIDE_STEPS,STAIR_X,TIER_Y,TIER_X,SEATS,seatSpot,SCREEN,CENTER,GUARD_H,polar} from "../src/rooms/auditorium/layout.ts";
import {HALL} from "../src/rooms/auditorium/hall-speakers.ts";

test("raised upholstery piping and thread fit the existing cushion panels and compact cuts real vertices",t=>{
 for(const shape of Object.values(SEAT_SEAMS)){
  const path=roundedSeamPath(shape.w,shape.h,shape.r),length=seamLength(path),thread=stitches(path);
  assert.ok(length>2*(shape.w+shape.h)-8*shape.r&&length<2*(shape.w+shape.h));
  assert.ok(thread.every(({point,dir})=>Math.abs(point[0])<=shape.w/2+1e-10&&Math.abs(point[1])<=shape.h/2+1e-10&&Math.abs(Math.hypot(...dir)-1)<1e-9));
  assert.ok(Math.abs(length/thread.length-.013)<.001);
 }
 const tiers=[];
 for(const mobile of [false,true]){
  let count=0;for(const [name,{welt,thread}] of Object.entries(seatSeamGeometries(mobile))){
   const shape=SEAT_SEAMS[name];
   for(const g of [welt,thread]){
    g.computeBoundingBox();const b=g.boundingBox;assert.ok(b.min.x>=-shape.w/2-.009&&b.max.x<=shape.w/2+.009);
    assert.ok(b.min.y>=-shape.h/2-.009&&b.max.y<=shape.h/2+.009);
    assert.ok(g.attributes.position.array.every(Number.isFinite)&&g.attributes.normal.array.every(Number.isFinite));
    assert.ok(g.index.array.every(i=>i<g.attributes.position.count));count+=g.attributes.position.count;g.dispose();
   }
  }tiers.push(count);
 }
 assert.ok(tiers[1]<tiers[0]*.70);t.diagnostic(`Upholstery detail vertices per seat: desktop ${tiers[0]}, compact ${tiers[1]}`);
});

test("perforated speaker metal has dark recessed holes, bevel relief and repeatable shared map budgets",()=>{
 for(const compact of [false,true]){
  const size=grilleMapSize(compact),{color,linear}=grillePixels(size);
  assert.deepEqual(grillePixels(size),{color,linear});assert.equal(color.length,size*size*4);
  const mid=size/16|0,corner=0;
  assert.ok(color[(mid*size+mid)*4]+25<color[corner]);
  assert.ok(linear[(mid*size+mid)*4]+130<linear[corner]);
  for(let y=0;y<size;y++)assert.ok(Math.abs(color[4*y*size]-color[4*(y*size+size-1)])<=6);
 }
 assert.equal(grilleMapSize(true),grilleMapSize(false)/2);
});

test("curtain tiers preserve the authored travel and screen clearance through every gather",t=>{
 const half=SCREEN.panelWidth/2/SCREEN.radius,outer=.824;
 for(const side of [-1,1])for(let k=0;k<=10;k++){
  const open=k/10,start=(half+.014)*open-.002*(1-open);
  for(const v of curtainRows(false)){
   let previous=-Infinity;
   for(let i=0;i<=180;i++){
    const u=i/180,p=curtainShape(u,v,open,side,SCREEN.radius,half,outer);
    assert.ok(p.r<SCREEN.radius-.075&&p.r>SCREEN.radius-.51);
    assert.ok(Math.abs(p.hem)<=.038);
    const angle=p.angle*side;assert.ok(angle>previous);previous=angle;
    if(i===0)assert.ok(Math.abs(angle-start)<1e-10);
    if(i===180)assert.ok(Math.abs(angle-outer)<1e-10);
    const px=-p.r*Math.cos(p.angle),py=4-(SCREEN.panelHeight+.30)*v+p.hem,pz=p.r*Math.sin(p.angle);
    assert.ok(Math.hypot(px+10,py,pz-side*4)<8); // existing conservative culling sphere
   }
  }
 }
 const desktop=(curtainColumns(false)+1)*curtainRows(false).length,mobile=(curtainColumns(true)+1)*curtainRows(true).length;
 assert.ok(mobile<desktop*.55);t.diagnostic(`Curtain vertices per leaf: ${desktop} desktop, ${mobile} mobile`);
});

test("screen normals stay radial and all six seats clear the existing front glass guard",t=>{
 const arc=SCREEN.panelWidth/SCREEN.radius;
 for(const mobile of [false,true]){
  const segments=screenSegments(mobile),g=new CylinderGeometry(SCREEN.radius,SCREEN.radius,SCREEN.panelHeight,segments,1,true,-Math.PI/2-arc/2,arc);
  const p=g.attributes.position,n=g.attributes.normal;assert.ok(screenSagitta(SCREEN.radius,arc,segments)<screenSagitta(SCREEN.radius,arc,40));
  for(let i=0;i<p.count;i++)assert.ok((p.getX(i)*n.getX(i)+p.getZ(i)*n.getZ(i))/SCREEN.radius>.99999);
  g.dispose();
 }
 let clearance=Infinity;
 SEATS.forEach((seat,i)=>{
  const eye=seatSpot(seat,i);
  for(let j=0;j<=24;j++){
   const point=polar(SCREEN.radius,arc*(j/24-.5));
   assert.ok(point.x<FRONT_X&&eye.x>FRONT_X);
   clearance=Math.min(clearance,rayHeightAtX(eye,{...point,y:SCREEN.bottom},FRONT_X)-(DECK_Y+GUARD_H/2));
  }
 });
 assert.ok(clearance>.28);t.diagnostic(`Minimum screen-bottom clearance over highest front guard: ${clearance.toFixed(3)} m`);
});

test("aisle markers, traffic runner and rear ceiling panels remain in existing architectural envelopes",()=>{
 const markers=stairMarkerLayout();assert.equal(markers.length,2*FLIGHT.steps+4*SIDE_STEPS);
 for(const p of markers){
  assert.ok(p.y>0&&p.y<TIER_Y&&p.x>A.x1&&p.x<A.x2);
  if(p.flight==="foyer")assert.ok(p.x>FLIGHT.x1&&p.x<=FLIGHT.x2+.011&&p.z>FOYER.z1+.25&&p.z<FOYER.z2-.25&&p.front===1);
  else assert.ok(p.x>=STAIR_X-.013&&p.x<TIER_X&&SIDE_STAIRS.some(s=>p.z>s.z1+.25&&p.z<s.z2-.25)&&p.front===-1);
 }
 for(const fin of rearDiffusionFins()){
  assert.ok(fin.x>A.x2-4&&fin.x<A.x2-.5&&fin.depth<.19&&fin.span<4.25);
  assert.ok(HALL.filter(p=>p.surface==="ceiling").every(p=>Math.abs(p.x-fin.x)>.6||Math.abs(p.z-fin.z)>fin.span/2+.4));
 }
 const runner=trafficRunnerBounds();assert.ok(runner.x1>FRONT_X&&runner.x2<CTRL_X&&runner.z1>A.z1&&runner.z2<A.z2);
 assert.ok(SEATS.every(p=>runner.x1>p.x+.4));
});

import {HALL_DETAIL_ROUTE} from "../src/rooms/auditorium/hall-camera-route.ts";
test("developer review route covers each required view without camera poses outside the hall",()=>{
 assert.deepEqual(HALL_DETAIL_ROUTE.map(p=>p.id),["wide","upholstery","stair","screen-curtain","piano","dim-wayfinding"]);
 for(const {eye,aim,fov} of HALL_DETAIL_ROUTE){
  for(const p of [eye,aim])assert.ok(p.x>A.x1&&p.x<A.x2&&p.y>0&&p.y<A.height&&p.z>A.z1&&p.z<A.z2);
  assert.ok(Math.hypot(eye.x-aim.x,eye.y-aim.y,eye.z-aim.z)>.5&&fov>=50&&fov<=75);
 }
 assert.equal(HALL_DETAIL_ROUTE.filter(p=>p.dim).length,1);
});
