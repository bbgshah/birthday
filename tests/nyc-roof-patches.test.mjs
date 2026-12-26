import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {gunzipSync} from "node:zlib";
import * as THREE from "three";
import {prepareRoofPatches,roofPatchFor} from "../src/nyc/roof-patches.ts";
import {buildTileGeometry,disposeGroup} from "../src/nyc/mesh.ts";

const read=p=>readFileSync(new URL("../public/nyc-data/"+p,import.meta.url));
const manifest=JSON.parse(read("manifest.json"));
const [pack,offset,length]=manifest.tiles["7,4"];
const full=read(pack),member=full.subarray(offset,offset+length);
const bytes=()=>member.buffer.slice(member.byteOffset,member.byteOffset+member.byteLength);
const tile=()=>JSON.parse(gunzipSync(member));
const sidecarBytes=readFileSync(new URL("../scripts/nyc-roof-study/roof-runtime-patch-preview.json",import.meta.url));
const sidecar=JSON.parse(sidecarBytes);
const ids=sidecar.buildings.map(b=>b.bin);
const matched=t=>t.b.filter(b=>ids.includes(b[3]));
const nmesh=m=>m.geometry.attributes.position.count/3;
const roof=g=>g.children.find(c=>c.name==="Measured-height building massing tops");
const material=new THREE.MeshBasicMaterial({vertexColors:true});
const mats=new Proxy({}, {get:()=>material});
const hash=b=>createHash("sha256").update(b).digest("hex");
const key=t=>t.map(p=>p.map(Math.fround).join(",")).sort().join("|");
function triangles(mesh){
 const pos=mesh.geometry.getAttribute("position"),counts=new Map();
 for(let i=0;i<pos.count;i+=3){
  const name=key([i,i+1,i+2].map(j=>[pos.getX(j),pos.getY(j),pos.getZ(j)]));
  counts.set(name,(counts.get(name)??0)+1);
 }
 return counts;
}
function addCount(counts,k,delta){const n=(counts.get(k)??0)+delta;assert.ok(n>=0);if(n)counts.set(k,n);else counts.delete(k)}
function oldCap(b){
 const [h,base,,,,poly]=b,top=(h+base)/10;
 const rings=poly.map(r=>{const points=[];for(let i=0;i<r.length;i+=2)points.push(new THREE.Vector2(r[i]/10,r[i+1]/10));return points});
 const faces=THREE.ShapeUtils.triangulateShape(rings[0],rings.slice(1));
 const points=rings.flat();return faces.map(f=>f.map(i=>[points[i].x,top,points[i].y]));
}
test("exact bundled roof sidecar and game gzip member match the accepted offline provenance",()=>{
 assert.equal(hash(sidecarBytes),"06c290537402e381efceaf962c9157ba828d53a18420d8dc41bf3ad9541d2e07");
 assert.equal(hash(full),sidecar.source.packSha256);assert.equal(hash(member),sidecar.source.compressedSha256);
 assert.equal(sidecarBytes.length,17803);assert.equal(sidecar.buildings.length,3);
});
test("only three exact runtime tuples receive verified measured/fallback roof patches, with no mutation",async()=>{
 const t=tile(),before=JSON.stringify(t);await prepareRoofPatches(t,bytes(),manifest);
 assert.equal(JSON.stringify(t),before);
 assert.equal(matched(t).length,3);
 for(const b of matched(t)){
  const p=roofPatchFor(t,b);assert.ok(p);assert.equal(hash(JSON.stringify(b)),p.tupleSha256);
  assert.equal(p.bin,b[3]);assert.equal(p.baseDm,b[1]);assert.equal(p.heightDm,b[0]);assert.equal(p.approx,0);
 }
 assert.equal(t.b.filter(b=>roofPatchFor(t,b)).length,3);
 assert.equal(roofPatchFor(t,structuredClone(matched(t)[0])),undefined);
 const b=matched(t)[0];b[5][0][0]++;assert.equal(roofPatchFor(t,b),undefined);
});
test("stale gzip, manifest, duplicate bin, changed height or footprint, or other tile fails back to all original caps",async()=>{
 for(const reason of ["bytes","manifest","duplicate","height","footprint","other"]){
  const t=tile(),b=bytes(),m=structuredClone(manifest);
  switch(reason){
   case "bytes":new Uint8Array(b)[10]^=1;break;
   case "manifest":m.tiles["7,4"][1]++;break;
   case "duplicate":t.b.push(structuredClone(matched(t)[0]));break;
   case "height":matched(t)[0][0]++;break;
   case "footprint":matched(t)[0][5][0][0]++;break;
   case "other":t.id="7,5";break;
  }
  await prepareRoofPatches(t,b,m);assert.equal(t.b.some(row=>roofPatchFor(t,row)),false,reason);
 }
});
test("building geometry replaces only matched caps with all 517 accepted faces, retaining exactly one roof batch",async()=>{
 const t=tile(),old=buildTileGeometry(t,mats,false),oldRoof=roof(old);assert.ok(oldRoof);
 await prepareRoofPatches(t,bytes(),manifest);
 const changed=buildTileGeometry(t,mats,false),newRoof=roof(changed);assert.ok(newRoof);
 assert.equal(old.children.length,changed.children.length);
 assert.equal(newRoof.material,oldRoof.material);
 assert.deepEqual(changed.userData.surveyRoof,{surveyYear:2017,buildings:3,measuredTriangles:376,fallbackTriangles:141});
 const expected=triangles(oldRoof);let removed=0;
 for(const b of matched(t)){
  const oldFaces=oldCap(b);removed+=oldFaces.length;
  for(const f of oldFaces)addCount(expected,key(f),-1);
  const patch=roofPatchFor(t,b);
  for(const part of [patch.measured,patch.fallback])for(const face of part.triangles)addCount(expected,key(face.map(i=>part.vertices[i])),1);
 }
 assert.equal(nmesh(newRoof)-nmesh(oldRoof),517-removed);
 assert.deepEqual(triangles(newRoof),expected);
 for(let i=0;i<old.children.length;i++){
  const a=old.children[i],b=changed.children[i];assert.equal(a.name,b.name);
  if(a===oldRoof)continue;
  assert.deepEqual(a.geometry.attributes.position.array,b.geometry.attributes.position.array,a.name);
  if(a.isInstancedMesh)assert.deepEqual(a.instanceMatrix.array,b.instanceMatrix.array,a.name);
 }
 disposeGroup(old);disposeGroup(changed);
});
test("production tile loader verifies only already-fetched bytes, not a separate sidecar request",()=>{
 const data=readFileSync(new URL("../src/nyc/data.ts",import.meta.url),"utf8");
 const patches=readFileSync(new URL("../src/nyc/roof-patches.ts",import.meta.url),"utf8");
 assert.match(data,/await prepareRoofPatches\(t,bytes,m\)/);
 assert.match(patches,/roof-runtime-patch-preview\.json/);assert.doesNotMatch(patches,/\bfetch\s*\(/);
});
