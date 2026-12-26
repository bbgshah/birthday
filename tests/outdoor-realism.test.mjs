import test from "node:test";
import assert from "node:assert/strict";
import {gardenWind,morningMist,impactRingFrame,splashFrame,shoreAlpha,plantVariant,seasonalFlowerTint,windBend,lotusPose,butterflyPose,runoffSources,runoffPose,setGardenWeather,gardenWeather} from "../src/rooms/mansion/outdoor-model.ts";
import {shoreGeometry} from "../src/rooms/mansion/shore-geometry.ts";
import {wetSurfaceResponse} from "../src/rooms/mansion/wet-model.ts";
import {estateFogRange} from "../src/rooms/mansion/atmosphere-model.ts";

test("Shared civil-time wind is deterministic, bounded and gustier during rain",()=>{
  for(let t=0;t<100;t+=.19){
    const d=gardenWind(t,0),w=gardenWind(t,1);assert.deepEqual(w,gardenWind(t,1));
    assert.ok(w.x>d.x&&Math.hypot(w.x,w.z)<2);
    const bend=windBend(12,-8,t,1);assert.ok(Math.abs(bend.x)<.16&&Math.abs(bend.z)<.16);
  }
  setGardenWeather(2,NaN);assert.deepEqual(gardenWeather(),{rain:1,wet:0});setGardenWeather(0,0);
});
test("morning mist is bounded in space, clears after nine or rain, and remains absent indoors",()=>{
  assert.equal(morningMist(12,0),0);assert.equal(morningMist(6.4,1),0);
  const mist=morningMist(6.4,0);assert.ok(mist>.3&&mist<=.42);
  assert.deepEqual(estateFogRange(0,0,mist),{near:36,far:135});
  assert.ok(estateFogRange(0,1,mist).far<135&&estateFogRange(0,1,mist).near>20);
});
test("Impact waves expand and fade and close splashes stay local",()=>{
  const start=impactRingFrame(0,0),middle=impactRingFrame(.3,0),end=impactRingFrame(.999,0);
  assert.ok(start.radius<middle.radius&&middle.radius<end.radius&&end.radius<=.28);
  assert.ok(middle.alpha>start.alpha&&middle.alpha>end.alpha);
  for(let i=0;i<20;i++)for(let t=0;t<3;t+=.13){const s=splashFrame(t,i);assert.ok(Math.hypot(s.x,s.z)<.16&&s.y<.14);}
  assert.equal(shoreAlpha(0,0,0),0);assert.ok(shoreAlpha(.5,0,0)>0);assert.ok(shoreAlpha(1,0,0)<1e-12);
});
test("Plants have stable silhouettes, constrained floating motion and seasonal color variation",()=>{
  const species=new Set();
  for(let i=0;i<80;i++){const p=plantVariant(i*1.2,i*.7);species.add(p.kind);assert.ok(p.x>.8&&p.x<1.2);assert.deepEqual(p,plantVariant(i*1.2,i*.7));}
  assert.equal(species.size,3);assert.notDeepEqual(seasonalFlowerTint(3),seasonalFlowerTint(9));
  for(let t=0;t<30;t+=.13){
    const l=lotusPose(2,3,t,1,1),b=butterflyPose(4,5,t,1);
    assert.ok(Math.hypot(l.x-2,l.z-3)<.013&&Math.abs(l.y)<.006);
    assert.ok(Math.hypot(b.x-4,b.z-5)<.72&&b.y>.4&&b.y<.75);
  }
});
test("Roof runoff stays outside the wall at bounded quality counts; wet soil is distinct",()=>{
  const mobile=runoffSources(4,32,8.6,-10,true),desktop=runoffSources(4,32,8.6,-10,false);
  assert.equal(desktop.length,2*mobile.length);
  for(const p of desktop)for(let t=0;t<80;t+=.19){const q=runoffPose(p,t,1);assert.ok(q.y>=.05&&q.y<=8.6&&q.z< -10);}
  const soil=wetSurfaceResponse("soil",.98,1),mulch=wetSurfaceResponse("mulch",.98,1),stone=wetSurfaceResponse("stone",.98,1);
  assert.ok(soil.shade<mulch.shade&&mulch.shade<stone.shade&&soil.roughness>stone.roughness);
});

test("Shoreline band fits exact original pond dimensions and leaves the interior clear",()=>{
  const g=shoreGeometry(5.34,2.84,.07);g.computeBoundingBox();
  const p=g.attributes.position,c=g.attributes.color;
  assert.ok(Math.abs(g.boundingBox.max.x-2.67)<1e-6&&Math.abs(g.boundingBox.max.z-1.42)<1e-6);
  for(let i=0;i<p.count;i++)assert.ok(Math.abs(p.getX(i))>=2.599999||Math.abs(p.getZ(i))>=1.349999);
  assert.ok(c.getW(0)===0&&c.getW(1)>.01);
  const ring=shoreGeometry(4.61,4.61,.07,true);
  for(let i=0;i<ring.attributes.position.count;i++){const p=ring.attributes.position;assert.ok(Math.abs(Math.hypot(p.getX(i),p.getZ(i))-2.27)<.036);} 
  assert.throws(()=>shoreGeometry(.1,.1,.07));
});
