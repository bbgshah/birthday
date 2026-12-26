import test from "node:test";
import assert from "node:assert/strict";
import {generateLeatherMaps,leatherMapSize} from "../src/rooms/auditorium/leather-detail.ts";
test("pebbled leather maps are deterministic, correlated and opaque",()=>{
 const n=128,{pixels,linear}=generateLeatherMaps(n),copy=generateLeatherMaps(n);
 assert.deepEqual(pixels,copy.pixels);assert.deepEqual(linear,copy.linear);
 let low=0,high=0,loR=0,hiR=0,nlo=0,nhi=0;const heights=new Set();
 for(let i=0;i<linear.length;i+=4){
  assert.equal(linear[i+3],255);assert.equal(pixels[i+3],255);
  assert.ok(pixels[i]>=201&&pixels[i]<=249&&linear[i+1]>=199&&linear[i+1]<=248);
  assert.equal(pixels[i],pixels[i+1]);assert.equal(pixels[i],pixels[i+2]);
  heights.add(linear[i]);
  if(linear[i]<105){low+=pixels[i];loR+=linear[i+1];nlo++;}
  if(linear[i]>160){high+=pixels[i];hiR+=linear[i+1];nhi++;}
 }
 assert.ok(heights.size>70&&nlo>100&&nhi>100);
 assert.ok(high/nhi>low/nlo+12);
 assert.ok(loR/nlo>hiR/nhi+12);
});
test("periodic leather does not create exceptional seams and compact devices use one quarter texels",()=>{
 const n=128,{linear}=generateLeatherMaps(n),h=(x,y)=>linear[4*((x+n)%n+n*((y+n)%n))];
 let inner=0,edge=0;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const a=Math.abs(h(x,y)-h(x+1,y)),b=Math.abs(h(x,y)-h(x,y+1));
  if(x===n-1)edge+=a;else inner+=a;
  if(y===n-1)edge+=b;else inner+=b;
 }
 assert.ok(edge/(2*n)<inner/(2*n*(n-1))*2.1);
 assert.equal(leatherMapSize(false),256);assert.equal(leatherMapSize(true),128);
});
