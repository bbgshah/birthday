import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import * as THREE from "three";
import {CityDetailSidecars,validateIndex,validateTemplates,validateTileDetail} from "../src/nyc/detail-sidecars.ts";
import {buildNearFacade,nearFacadeBudget,facadePlan,streetLevelPlan} from "../src/nyc/near-facade.ts";
import {cityStart} from "../src/nyc/site.ts";
import {tileOrigin} from "../src/nyc/model.ts";

const readMap=p=>readFileSync(new URL("../public/nyc-data/"+p,import.meta.url));
const readDetail=p=>readFileSync(new URL("../offline/nyc-building-detail/"+p,import.meta.url));
const base=JSON.parse(readMap("manifest.json")),rawIndex=JSON.parse(readDetail("coverage-manifest.json"));
const rawTemplates=JSON.parse(readDetail("facade-templates.json")),templates=validateTemplates(rawTemplates);
const index=validateIndex(rawIndex,base);
const assets={manifest:"local:coverage-manifest.json",templates:"local:facade-templates.json",packs:Object.fromEntries(Object.keys(index.packs).map(k=>[k,"local:"+k]))};
function tileAt(id){const [name,offset,len]=base.tiles[id];return JSON.parse(gunzipSync(readMap(name).subarray(offset,offset+len)))}
function sidecarAt(id){const r=index.tiles[id];return JSON.parse(gunzipSync(readDetail(r.pack).subarray(r.offset,r.offset+r.length)))}
const tile=tileAt("7,4"),raw=sidecarAt("7,4");
function mockFetch(mode="range"){
 const calls=[];
 const request=async(url,options={})=>{
  assert.ok(url.startsWith("local:"));const name=url.slice(6),bytes=readDetail(name);calls.push({name,range:options.headers?.Range});
  if(!name.endsWith(".bin")){if(mode==="manifest-corrupt"&&name==="coverage-manifest.json"){const b=Buffer.from(bytes);b[0]^=1;return new Response(b)}return new Response(bytes)}
  if(mode==="whole")return new Response(bytes);
  const m=/^bytes=(\d+)-(\d+)$/.exec(options.headers.Range);assert.ok(m);const [a,b]=m.slice(1).map(Number),payload=Buffer.from(bytes.subarray(a,b+1));
  if(mode==="corrupt")payload[0]^=1;
  return new Response(payload,{status:206,headers:{"Content-Range":mode==="bad-range"?`bytes ${a+1}-${b}/${bytes.length}`:`bytes ${a}-${b}/${bytes.length}`}});
 };
 return {request,calls};
}
test("exact manifest validates 334 tiles, and profiles derive bounded original glazing proportions",()=>{
 assert.equal(Object.keys(index.tiles).length,334);assert.equal(index.partCount,45168);
 assert.equal(index.tiles["7,4"].length,43491);
 for(const v of templates.values())assert.ok(v.left>0&&v.right<1&&v.bottom>0&&v.top<1);
 const m=structuredClone(rawIndex);m.tiles["7,4"].offset++;assert.throws(()=>validateIndex(m,base),/partition|range/);
});
test("actual Charles Street tile recipes accept only exact qualified administrative identities",async()=>{
 const detail=await validateTileDetail(raw,tile,templates);
 assert.equal(detail.parts,567);assert.ok(detail.recipes.size>0);assert.equal(detail.parts,detail.recipes.size+detail.fallbacks);
 for(let i=0;i<raw.parts.length;i++){
  const row=raw.parts[i],r=detail.recipes.get(tile.b[i]);
  if(r){assert.equal(row[7],"unique_single_building_lot");assert.equal(row[9],"official_match");assert.equal(r.qualified,true);assert.deepEqual(r.bays,row[13].bays);assert.equal(r.profile,row[13].profile)}
  if(row[7]==="unknown"||row[13].mode!=="procedural_partition")assert.equal(r,undefined);
  if(row[14]==="prior_historic_patch")assert.ok([1011753,1011855,1011862].includes(row[1]));
 }
 assert.equal(raw.parts.filter(r=>r[14]==="prior_historic_patch").length,3);
 assert.equal(tile.b.filter(b=>b[3]===1011845).length,2);
});
test("corrupt part index, BIN, tuple hash or recipe cap rejects whole sidecar",async()=>{
 for(const reason of ["index","bin","hash","budget","profile"]){
  const a=structuredClone(raw);
  if(reason==="index")a.parts[0][0]=1;
  if(reason==="bin")a.parts[0][1]++;
  if(reason==="hash")a.parts[0][2]="0".repeat(64);
  if(reason==="budget")a.parts[0][13].bands=41;
  if(reason==="profile")a.parts[0][13].profile="civic";
  await assert.rejects(validateTileDetail(a,tile,templates),/Building detail/);
 }
});
test("only lazy local range request and manifest/templates for the one active tile",async()=>{
 const mock=mockFetch(),loader=new CityDetailSidecars(assets,mock.request);
 assert.equal(mock.calls.length,0);
 const detail=await loader.load(base,tile);assert.ok(detail.recipes.size>0);
 assert.deepEqual(mock.calls.map(c=>c.name).sort(),["coverage-manifest.json","facade-templates.json","detail-row-+01-00.bin"].sort());
 assert.equal(mock.calls.find(c=>c.range).range,"bytes=370-43860");
 assert.equal(loader.stats().sidecarPackBytes,0);
 loader.dispose();await assert.rejects(loader.load(base,tile),/disposed/);
});
test("200 whole-pack fallback verifies digest, reuses exact same pack and clears budget on dispose",async()=>{
 const mock=mockFetch("whole"),loader=new CityDetailSidecars(assets,mock.request);
 await Promise.all([loader.load(base,tile),loader.load(base,tile)]);
 assert.equal(mock.calls.filter(c=>c.name.endsWith(".bin")).length,1);
 assert.equal(loader.stats().sidecarPackBytes,index.packs[index.tiles[tile.id].pack].bytes);
 loader.dispose();assert.equal(loader.stats().sidecarPackBytes,0);
});
test("wrong compressed digest, invalid 206 range and corrupted manifest fail closed",async()=>{
 for(const mode of ["corrupt","bad-range","manifest-corrupt"]){
  const mock=mockFetch(mode),loader=new CityDetailSidecars(assets,mock.request);
  await assert.rejects(loader.load(base,tile),/Building detail/);loader.dispose();
 }
});
test("qualified profiles drive existing near relief not second geometry batch or changed height",async()=>{
 const detail=await validateTileDetail(raw,tile,templates),origin=tileOrigin(tile.id),focus={x:cityStart.x-origin.x,z:cityStart.z-origin.z},mat=new THREE.MeshStandardMaterial({vertexColors:true}),mats=new Proxy({}, {get:()=>mat});
 for(const mobile of [false,true]){
  // Nearest six mobile edges at the exact gate have unknown association;
  // do not crowd out their baseline geometry for a distant known profile.
  const f=mobile?{x:focus.x+20,z:focus.z}:focus;
  if(mobile){
   const a=buildNearFacade(tile,mats,true,focus),b=buildNearFacade(tile,mats,true,focus,detail);
   assert.equal(b.userData.sidecarRecipeEdges,0);
   assert.deepEqual(a.children.map(x=>x.geometry.attributes.position.array),b.children.map(x=>x.geometry.attributes.position.array));
   a.traverse(o=>o.geometry?.dispose());b.traverse(o=>o.geometry?.dispose());
  }
  const vanilla=buildNearFacade(tile,mats,mobile,f),refined=buildNearFacade(tile,mats,mobile,f,detail),budget=nearFacadeBudget(mobile);
  assert.ok(refined.userData.sidecarRecipeEdges>0&&refined.userData.sidecarRecipeEdges<=refined.userData.edges);
  assert.equal(refined.userData.sidecarQualifiedEdges,refined.userData.sidecarRecipeEdges);
  assert.ok(refined.userData.triangles<=budget.triangles&&refined.userData.edges<=budget.edges&&refined.userData.cells<=budget.cells);
  assert.ok(refined.children.length<=9&&vanilla.children.length<=9);
  assert.ok(refined.children.every(x=>x.material===mat&&x.geometry.attributes.position.array.every(Number.isFinite)));
  for(const [b,r] of detail.recipes){const plan=facadePlan(b,18,r,0);assert.equal(plan.h,b[0]/10);assert.ok(plan.floors<=4);assert.ok(["lobby","storefront","residential"].includes(streetLevelPlan(b,18,plan.columns,0,r).kind))}
  vanilla.traverse(o=>o.geometry?.dispose());refined.traverse(o=>o.geometry?.dispose());
 }
 mat.dispose();
});

test("disposing an in-flight sidecar aborts requests and cannot populate cache",async()=>{
 let issued=0,aborted=0;
 const loader=new CityDetailSidecars(assets,async(_url,options)=>{
  issued++;
  return new Promise((resolve,reject)=>{options.signal.addEventListener("abort",()=>{aborted++;reject(new Error("aborted"))},{once:true});void resolve});
 });
 const work=loader.load(base,tile);
 assert.equal(issued,2);loader.dispose();await assert.rejects(work,/aborted/);
 assert.equal(aborted,2);assert.equal(loader.stats().sidecarPackBytes,0);
});

test("runtime tuple and recipe validator covers all 334 canonical map tiles without network",async()=>{
 const maps=new Map(Object.keys(base.packSizes).map(n=>[n,readMap(n)]));
 const details=new Map(Object.keys(index.packs).map(n=>[n,readDetail(n)]));
 let parts=0,qualified=0,fallbacks=0,tiles=0;
 for(const [id,r] of Object.entries(index.tiles)){
  const [p,o,l]=base.tiles[id],t=JSON.parse(gunzipSync(maps.get(p).subarray(o,o+l)));
  const side=JSON.parse(gunzipSync(details.get(r.pack).subarray(r.offset,r.offset+r.length)));
  const v=await validateTileDetail(side,t,templates);
  tiles++;parts+=v.parts;qualified+=v.recipes.size;fallbacks+=v.fallbacks;
 }
 assert.deepEqual({tiles,parts,qualified,fallbacks},{tiles:334,parts:45168,qualified:33002,fallbacks:12166});
});
