import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {cubeFaces,cubeDirection,pixelDirection,cubeEdgePairs,cubeSolidAngle,measureReflectionCube,compareReflectionTiers,faceOrientationScores,inspectReflectionEdge} from "../scripts/reflection-quality.mjs";
import {compareQualityReports,qualityBaseline,formatQualityBaseline} from "../scripts/check-reflection-quality.mjs";
import {validateCubeRow} from "../scripts/bake-validation.mjs";
const gamma=x=>Math.round(255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055));
function cube(n,field){
 const rgba=Buffer.alloc(6*n*n*4);
 for(let f=0;f<6;f++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=4*(f*n+x+y*n*6),rgb=field(pixelDirection(f,x,y,n),f);
  for(let k=0;k<3;k++)rgba[i+k]=gamma(rgb[k]);rgba[i+3]=255;
 }
 return {width:n*6,height:n,rgba};
}
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
test("derive every adjacent edge from the actual positive-FOV bake camera orientation",()=>{
 assert.deepEqual(cubeFaces.map(f=>f.name),["-X","+X","+Y","-Y","+Z","-Z"]);
 assert.deepEqual(cubeFaces.map(f=>cubeDirection(cubeFaces.indexOf(f),0,0).map(x=>x||0)),[[-1,0,0],[1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]);
 const n=32,pairs=cubeEdgePairs(n);
 assert.equal(pairs.length,12);
 assert.equal(new Set(pairs.flatMap(p=>[p.face+":"+p.edge,p.other+":"+p.neighborEdge])).size,24);
 for(const p of pairs)for(const s of p.samples)assert.ok(dot(pixelDirection(p.face,...s.a,n),pixelDirection(p.other,...s.b,n))>.998,p.name);
 assert.ok(Math.abs(cubeSolidAngle(128)-4*Math.PI)<1e-8);
});
test("continuous directional colors have small excess, and a reversed face exposes a measurable seam",()=>{
 const field=d=>d.map(x=>.5+.35*x),image=cube(32,field),good=measureReflectionCube(image);
 const broken={...image,rgba:Buffer.from(image.rgba)},n=32,f=2;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const i=4*(f*n+x+y*n*6),j=4*(f*n+(n-1-x)+(n-1-y)*n*6);
  image.rgba.copy(broken.rgba,i,j,j+4);
 }
 const bad=measureReflectionCube(broken);
 assert.ok(good.seams.excess.mean<.004,JSON.stringify(good.seams));
 assert.ok(bad.seams.excess.mean>good.seams.excess.mean*5);
 assert.ok(bad.seams.edges.filter(e=>e.edge.includes("+Y")).some(e=>e.excess.mean>.1));
 assert.ok(Math.abs(bad.energy.meanLuminance-good.energy.meanLuminance)<1e-10);
 const orientation=faceOrientationScores(broken,2);assert.equal(orientation[0].transform,"rotate180");assert.ok(orientation[0].jumpMean<orientation.find(o=>o.transform==="identity").jumpMean);
});
test("a genuine sharp directional feature is diagnostic, not automatically rejected",()=>{
 const hard=cube(32,d=>d[0]>d[2]?[.9,.8,.7]:[.05,.1,.15]);
 const measured=measureReflectionCube(hard);
 assert.ok(measured.seams.jump.max>.5);
 assert.ok(measured.energy.convolution.luminanceContrastRatio<1);
 assert.ok(measured.energy.convolution.rangeOverrun<1e-9);
 const profile=inspectReflectionEdge(hard,measured.seams.worstEdge);assert.ok(profile.topExcessRuns.length);assert.equal(profile.faceAOrientation.length,8);
});
test("solid-angle normalized reference convolution preserves constant color and bounds energy",()=>{
 const a=measureReflectionCube(cube(16,()=>[.2,.4,.6]));
 assert.ok(Math.abs(a.energy.solidAngle-4*Math.PI)<1e-8);
 assert.ok(Math.abs(a.energy.convolution.relativeLuminanceDrift)<1e-10);
 assert.equal(a.energy.convolution.luminanceContrastRatio,null);
 assert.equal(a.seams.jump.max,0);
 const continuous=measureReflectionCube(cube(32,d=>d.map(x=>.45+.25*x)));
 assert.ok(continuous.energy.convolution.luminanceContrastRatio<1);
 assert.ok(Math.abs(continuous.energy.convolution.relativeLuminanceDrift)<.005);
});
test("paired-tier reduction compares linear energy rather than compressed bytes",()=>{
 const high=cube(32,()=>[.2,.4,.6]),compact=cube(16,()=>[.2,.4,.6]);
 assert.ok(compareReflectionTiers(compact,high).linearReductionError.max<1e-12);
 const darker=cube(16,()=>[.1,.2,.3]);
 assert.ok(compareReflectionTiers(darker,high).linearReductionError.mean>.15);
});
test("baseline comparison identifies changed seam/room without fail-gating creative changes",()=>{
 const a=cube(16,d=>d.map(x=>.5+.3*x)),b=cube(16,d=>d[0]>d[2]?[.9,.8,.7]:[.05,.1,.15]);
 const previous={version:1,compact:{room:{sha256:"a",bytes:0,metrics:measureReflectionCube(a)}},hd:{}};
 const next={version:1,compact:{room:{sha256:"b",bytes:0,metrics:measureReflectionCube(b)}},hd:{}};
 const delta=compareQualityReports(previous,next);
 assert.equal(delta.changed.length,1);
 assert.equal(delta.changed[0].room,"room");assert.ok(delta.changed[0].worstEdgeChange.edge);
 const concise=qualityBaseline({...previous,method:{},paired:{}});const parsed=JSON.parse(formatQualityBaseline({...previous,method:{},paired:{}}));
 assert.deepEqual(parsed,concise);assert.deepEqual(compareQualityReports(concise,next),delta);
});
test("representative actual baked indoor and exterior rows have finite angular energy and valid paired decode",()=>{
 for(const room of ["electrical","lift-cabin","quiet"]){
  const a=validateCubeRow(readFileSync(new URL("../src/assets/mansion-reflections-"+room+"-compact.png",import.meta.url)),128);
  const b=validateCubeRow(readFileSync(new URL("../src/assets/mansion-reflections-"+room+"-hd.png",import.meta.url)),256);
  const stats=measureReflectionCube(a);
  assert.ok(stats.energy.meanLuminance>0&&stats.energy.meanLuminance<=1,room);
  assert.equal(stats.seams.edges.length,12);assert.ok(stats.energy.convolution.rangeOverrun<1e-9);
  assert.ok(Number.isFinite(compareReflectionTiers(a,b).linearReductionError.mean),room);
 }
});
