import test from "node:test";
import assert from "node:assert/strict";
import {brushedMetalMaps,brushedMetalSize,brushedMetalAnisotropy} from "../src/rooms/auditorium/metal-detail.ts";
test("brushed steel grooves are deterministic, directional and correlated with reflectance and roughness",()=>{
  const n=128,{pixels,linear}=brushedMetalMaps(n),copy=brushedMetalMaps(n);
  assert.deepEqual(pixels,copy.pixels);assert.deepEqual(linear,copy.linear);
  const h=(x,y)=>linear[4*((x+n)%n+n*((y+n)%n))];
  let across=0,along=0,lo=0,hi=0,lows=0,highs=0,loRough=0,hiRough=0,edge=0;
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=4*(x+n*y);
    across+=Math.abs(h(x,y+1)-h(x,y));along+=Math.abs(h(x+1,y)-h(x,y));
    if(y===n-1)edge+=Math.abs(h(x,y+1)-h(x,y));
    assert.equal(pixels[i+3],255);assert.equal(linear[i+3],255);
    assert.ok(pixels[i]>=208&&pixels[i]<=246&&linear[i+1]>=184&&linear[i+1]<=241);
    if(linear[i]<110){lo+=pixels[i];loRough+=linear[i+1];lows++;}
    if(linear[i]>145){hi+=pixels[i];hiRough+=linear[i+1];highs++;}
  }
  assert.ok(across>along*2.5,{across,along});
  assert.ok(hi/highs>lo/lows+7);
  assert.ok(loRough/lows>hiRough/highs+6);
  assert.ok(edge/n<across/(n*n)*2.5);
});
test("mobile keeps one quarter of the texels and no advanced anisotropy",()=>{
  assert.equal(brushedMetalSize(false),256);assert.equal(brushedMetalSize(true),128);
  assert.equal(brushedMetalAnisotropy("high",false),.62);
  for(const mode of ["off","baked","high"])assert.equal(brushedMetalAnisotropy(mode,true),0);
  assert.equal(brushedMetalAnisotropy("baked",false),0);
});
