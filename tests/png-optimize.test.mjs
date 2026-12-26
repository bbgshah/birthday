import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decodeReflectionPng, encodeReflectionPng, optimizeReflectionPng } from "../scripts/png-optimize.mjs";

function field(opaque) {
  const width=61,height=37;
  const rgba=Buffer.alloc(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4;
    rgba[i]=(x*9+y*3)&255;rgba[i+1]=(x*x+y*11)&255;rgba[i+2]=(x*5+y*y)&255;
    rgba[i+3]=opaque?255:(x*7+y*13)&255;
  }
  return {width,height,rgba,metadata:[{type:"sRGB",data:Buffer.from([0])},{type:"pHYs",data:Buffer.from([0,0,14,196,0,0,14,196,1])}]};
}
for(const opaque of [true,false])test(`lossless PNG ${opaque?"RGB":"RGBA"} roundtrip and metadata`,()=>{
  const original=field(opaque),encoded=encodeReflectionPng(original);
  assert.equal(encoded[25],opaque?2:6);
  assert.deepEqual(decodeReflectionPng(encoded),original);
  assert.deepEqual(encodeReflectionPng(original),encoded);
  assert.equal(optimizeReflectionPng(encoded),encoded);
});
test("invalid or unsupported PNG returns original bytes safely",()=>{
  const valid=encodeReflectionPng(field(false));
  const corrupted=Buffer.from(valid);corrupted[28]^=1;
  for(const input of [Buffer.alloc(30),valid.subarray(0,-1),corrupted,Buffer.concat([valid,Buffer.from([1])])]){
    assert.throws(()=>decodeReflectionPng(input));assert.equal(optimizeReflectionPng(input),input);
  }
});
test("actual library capture optimization never increases bytes or changes pixels",()=>{
  const original=readFileSync(new URL("../src/assets/mansion-reflections-library-compact.png",import.meta.url));
  const optimized=optimizeReflectionPng(original);
  assert.ok(optimized.length<=original.length);
  assert.deepEqual(decodeReflectionPng(optimized),decodeReflectionPng(original));
});
