import test from "node:test";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {skyField} from "../src/rooms/mansion/sky-scattering.ts";
import {bakedSkyColor,bakeSkyPixels,BAKED_SKY_SUN,sampleSkyField} from "../src/rooms/mansion/baked-sky.ts";
test("runtime cloud and star channels preserve their exact pre-refactor texture bytes",()=>{
 assert.equal(createHash("sha256").update(skyField()).digest("hex"),"2db75aae4965627ab5ae86974028a4fa2e6215505104f16fac6ebca64064e694");
});
test("baked atmospheric sky is periodic, deterministic and directionally brighter toward the sun",()=>{
 const f=skyField(),sun=bakedSkyColor(BAKED_SKY_SUN,f),opposite=bakedSkyColor([-BAKED_SKY_SUN[0],BAKED_SKY_SUN[1],-BAKED_SKY_SUN[2]],f);
 assert.ok(sun[0]+sun[1]+sun[2]>opposite[0]+opposite[1]+opposite[2]+.5);
 for(const t of [-.2,0,.37,.9,1.2])for(const channel of [0,3]){
  assert.ok(Math.abs(sampleSkyField(f,0,t,channel)-sampleSkyField(f,1,t,channel))<1e-12);
  assert.ok(Math.abs(sampleSkyField(f,t,0,channel)-sampleSkyField(f,t,1,channel))<1e-12);
 }
 const pixels=bakeSkyPixels(128,64);
 assert.deepEqual(pixels,bakeSkyPixels(128,64));
 const unique=new Set();for(let y=32;y<64;y++)for(let x=0;x<128;x++){const i=4*(x+y*128);unique.add(pixels[i]<<16|pixels[i+1]<<8|pixels[i+2]);assert.equal(pixels[i+3],255);}
 assert.ok(unique.size>300);
});
