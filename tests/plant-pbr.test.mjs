import test from "node:test";
import assert from "node:assert/strict";
import {plantFinishSample,plantFinishMaps,plantTextureBudget,metricFinishUV,plantOptics} from "../src/rooms/auditorium/plant-finish-model.ts";

test("industrial paired maps are deterministic, periodic and physically bounded",()=>{
 for(const kind of ["enamel","machined"]){
  const a=plantFinishMaps(kind,64,false),b=plantFinishMaps(kind,64,false);
  assert.deepEqual(a,b);assert.equal(a.color.length,64*64*4);assert.equal(a.linear.length,a.color.length);
  for(const [u,v] of [[.013,.21],[.83,.72],[.9999,.0003],[.5,0]]){
   const p=plantFinishSample(kind,u,v),q=plantFinishSample(kind,u+1,v-1);
   for(const k of ["height","rough","metal","mark","handling"])assert.ok(Math.abs(p[k]-q[k])<1e-7);
  }
  let min=255,max=0,metalMin=255,metalMax=0;
  for(let i=0;i<a.color.length;i+=4){
   assert.equal(a.color[i+3],255);assert.equal(a.linear[i+3],255);
   min=Math.min(min,a.linear[i+1]);max=Math.max(max,a.linear[i+1]);
   metalMin=Math.min(metalMin,a.linear[i+2]);metalMax=Math.max(metalMax,a.linear[i+2]);
  }
  assert.ok(max-min>15);
  assert.ok(kind==="enamel"?metalMin<14&&metalMax>90:metalMin>=239&&metalMax<=241);
  assert.equal(plantFinishMaps(kind,64,true).linear,null);
 }
});
test("paint wear reveals metal and lowers the same pixel's relief; scratches roughen steel",()=>{
 let maxBare={bare:0},minBare={bare:1},maxMark={mark:0},minMark={mark:1};
 for(let i=0;i<80;i++)for(let j=0;j<80;j++){
   const a=plantFinishSample("enamel",i/80,j/80),b=plantFinishSample("machined",i/80,j/80);
   if(a.bare>maxBare.bare)maxBare=a;if(a.bare<minBare.bare)minBare=a;
   if(b.mark>maxMark.mark)maxMark=b;if(b.mark<minMark.mark)minMark=b;
 }
 assert.ok(maxBare.bare>.40&&maxBare.metal>minBare.metal+.30);
 assert.ok(maxBare.height<minBare.height-8);
 assert.ok(maxMark.mark>.5&&maxMark.rough>minMark.rough+10);
});
test("mobile close-ups have two color-only texture allocations and desktop high is the only anisotropic mode",()=>{
 assert.deepEqual(plantTextureBudget(true),{size:128,textures:2,bytes:131072});
 assert.deepEqual(plantTextureBudget(false),{size:256,textures:4,bytes:1048576});
 for(const mode of ["off","baked","high"]){
  assert.equal(plantOptics(mode,true,true).anisotropy,0);
  assert.equal(plantOptics(mode,false,true).anisotropy,mode==="high"?.56:0);
  assert.ok(plantOptics(mode,false,true).display<=.21);
  for(const k of ["metal","paint","display"])assert.equal(plantOptics(mode,false,false)[k],plantOptics(mode,false,true)[k]*.12);
 }
 assert.deepEqual(metricFinishUV(1,1,.055,.185,.1,true),[1.8499999999999999,.5499999999999999]);
 assert.deepEqual(metricFinishUV(1,1,.055,.185,.1,false),[.5499999999999999,1.8499999999999999]);
});
