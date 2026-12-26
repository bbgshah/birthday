import test from "node:test";
import assert from "node:assert/strict";
import {screenColorSample,emptyScreenSample,screenSourceU,screenBandWeights} from "../src/rooms/mansion/screen-color-sample.ts";
test("screen raster produces independent linear-light color zones and global average",()=>{
 const pixels=new Uint8ClampedArray(12*4*4);
 for(let y=0;y<4;y++)for(let x=0;x<12;x++){
  const i=(y*12+x)*4,c=Math.floor(x/4);pixels[i+c]=255;pixels[i+3]=255;
 }
 const result=screenColorSample(pixels);
 assert.deepEqual(result.bands,[[1,0,0],[0,1,0],[0,0,1]]);
 assert.deepEqual(result.average,[1/3,1/3,1/3]);
 const dark=screenColorSample(new Uint8Array(12*4*4));
 assert.deepEqual(dark,emptyScreenSample());
 assert.deepEqual(screenColorSample([255,0,0]),emptyScreenSample());
 const grey=new Uint8Array(12*4*4);
 for(let i=0;i<grey.length;i+=4){grey.set([128,128,128,255],i);}
 assert.ok(Math.abs(screenColorSample(grey).average[0]-.21586)<.0001);
});
test("the mirrored curved screen maps left and right correctly and blends distant bounce",()=>{
 assert.equal(screenSourceU(28,18,10),0);
 assert.equal(screenSourceU(18,18,10),.5);
 assert.equal(screenSourceU(8,18,10),1);
 assert.deepEqual(screenBandWeights(0,5).bands,[1,0,0]);
 assert.deepEqual(screenBandWeights(.5,5).bands,[0,1,0]);
 assert.deepEqual(screenBandWeights(1,5).bands,[0,0,1]);
 assert.equal(screenBandWeights(.5,5).diffuse,0);
 assert.equal(screenBandWeights(.5,32).diffuse,1);
 assert.ok(screenBandWeights(.5,24).diffuse>.4&&screenBandWeights(.5,24).diffuse<.6);
});
