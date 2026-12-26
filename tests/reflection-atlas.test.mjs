import test from "node:test";
import assert from "node:assert/strict";
import {encodeReflectionPng,decodeReflectionPng} from "../scripts/png-optimize.mjs";
import {assembleReflectionAtlas} from "../scripts/reflection-atlas.mjs";
test("selectively assembled compact atlas copies each source cubemap row exactly",()=>{
 const row=(value)=>{const rgba=Buffer.alloc(12*2*4);for(let i=0;i<rgba.length;i+=4){rgba[i]=value;rgba[i+1]=i%150;rgba[i+2]=255-value;rgba[i+3]=255;}return encodeReflectionPng({width:12,height:2,rgba})};
 const a=row(40),b=row(135),c=row(220);
 const img=decodeReflectionPng(assembleReflectionAtlas([a,b,c],2));
 assert.equal(img.width,12);assert.equal(img.height,6);
 for(const [i,p] of [a,b,c].entries())assert.deepEqual(img.rgba.subarray(i*96,(i+1)*96),decodeReflectionPng(p).rgba);
 const replacement=decodeReflectionPng(assembleReflectionAtlas([a,c,b],2));
 assert.deepEqual(replacement.rgba.subarray(0,96),img.rgba.subarray(0,96));
 assert.throws(()=>assembleReflectionAtlas([a,b],3));
});
