import test from "node:test";
import assert from "node:assert/strict";
import { celestialSample, moonAlbedo } from "../src/rooms/mansion/celestial.ts";

const epoch = Date.UTC(2000,0,6,18,14);
const month = 86400000*29.53059;
const phaseAt = fraction => celestialSample(new Date(epoch+fraction*month));
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);

test("the lunar sphere shows new, quarter, full and waning phases in cycle order",()=>{
  for(const [fraction,visible] of [[0,0],[.25,.5],[.5,1],[.75,.5],[1,0]]){
    const sample=phaseAt(fraction);
    assert.ok(Math.abs(sample.illuminated-visible)<1e-8);
    assert.ok(Math.abs(Math.hypot(...sample.light)-1)<1e-8);
  }
  assert.ok(phaseAt(.25).light[0]>.99);
  assert.ok(phaseAt(.75).light[0]<-.99);
  assert.equal(phaseAt(0).moonVisible,0);
});

test("civil-clock solar visibility and lunar tangent frame stay finite across every hour",()=>{
  for(let hour=0;hour<24;hour++){
    const c=celestialSample(new Date(2026,11,26,hour));
    for(const v of [c.direction,c.right,c.up])assert.ok(Math.abs(Math.hypot(...v)-1)<1e-10);
    for(const [a,b] of [[c.direction,c.right],[c.direction,c.up],[c.right,c.up]])assert.ok(Math.abs(dot(a,b))<1e-10);
    assert.ok(c.moonVisible>=0&&c.moonVisible<=1&&c.sunVisible>=0&&c.sunVisible<=1);
    if(hour<5||hour>=20)assert.equal(c.sunVisible,0);
    if(hour>=7&&hour<=18)assert.equal(c.sunVisible,1);
    if(c.direction[1]<-.015)assert.equal(c.moonVisible,0);
  }
});

test("procedural lunar albedo is deterministic, opaque and has crater and maria variation",()=>{
  const a=moonAlbedo(128),b=moonAlbedo(128);
  assert.equal(a.length,128*128*4);
  assert.deepEqual(a,b);
  const tones=new Set();
  for(let i=0;i<a.length;i+=4){
    assert.equal(a[i],a[i+1]);
    assert.equal(a[i],a[i+2]);
    assert.equal(a[i+3],255);
    tones.add(a[i]);
  }
  assert.ok(tones.size>70);
});
