import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import * as THREE from "three";
import {buildNearFacade,nearFacadeBudget,facadePlan,streetLevelPlan} from "../src/nyc/near-facade.ts";
import {createTreeDetailMaterials,buildTreeDetail,treeDetailBudget} from "../src/nyc/tree-detail.ts";
import {CLEAR_SKY_SUN_UV,clearSkySunDirection} from "../src/nyc/sky.ts";
import {cityStart} from "../src/nyc/site.ts";
import {tileHeight,tileID,tileOrigin} from "../src/nyc/model.ts";
const read=p=>readFileSync(new URL("../public/nyc-data/"+p,import.meta.url));
const manifest=JSON.parse(read("manifest.json")),id=tileID(cityStart.x,cityStart.z),[name,offset,len]=manifest.tiles[id],tile=JSON.parse(gunzipSync(read(name).subarray(offset,offset+len))),origin=tileOrigin(id),focus={x:cityStart.x-origin.x,z:cityStart.z-origin.z};
const mat=new THREE.MeshStandardMaterial({vertexColors:true}),materials={closeBrick:mat,closeBrick2:mat,closeStone:mat,closeTrim:mat,closeMetal:mat,closeGlass:mat,closeLit:mat,closeRecess:mat,closeWood:mat,trunk:mat,foliage:mat,...createTreeDetailMaterials()};
function stats(group){let draw=0,tri=0;group.traverse(o=>{if(o.isMesh){draw++;const g=o.geometry,n=g.index?.count??g.attributes.position.count;tri+=n/3*(o.isInstancedMesh?o.count:1);assert.ok(g.attributes.position.array.every(Number.isFinite));if(g.attributes.normal)assert.ok(g.attributes.normal.array.every(Number.isFinite))}});return{draw,tri}}
test("actual Charles Street detail creates real recessed facade aperture meshes within desktop/mobile budgets",()=>{
 for(const mobile of [false,true]){
   const b=nearFacadeBudget(mobile),group=buildNearFacade(tile,materials,mobile,focus),s=stats(group);
   assert.ok(group.userData.cells>0&&group.userData.cells<=b.cells);assert.ok(group.userData.edges<=b.edges);assert.ok(group.userData.streetEntrances>0&&group.userData.streetEntrances<=group.userData.edges);
   assert.ok(s.draw>2&&s.draw<=9);assert.ok(s.tri>0&&s.tri<=b.triangles);
   assert.ok(group.children.some(m=>m.name==="Recessed original facade closeGlass"||m.name==="Recessed original facade closeLit"));
 }
 const far=buildNearFacade(tile,materials,true,{x:-10000,z:-10000});assert.equal(far.userData.cells,0);
});
test("facade floors and geometry preserve measured heights rather than inventing added storeys",()=>{
 for(const b of tile.b.slice(0,80)){const p=facadePlan(b,18);assert.equal(p.h,b[0]/10);assert.ok(p.floors>=1&&p.floors<=4);assert.ok(p.columns>=1)}
});
test("ground-level archetype selection is deterministic, bounded and illustrative",()=>{
 const choices=new Set();
 for(const b of tile.b.slice(0,120))for(let edge=0;edge<6;edge++){
   const p=streetLevelPlan(b,18,8,edge);assert.deepEqual(p,streetLevelPlan(b,18,8,edge));
   assert.ok(["residential","storefront","lobby"].includes(p.kind));assert.ok(p.entrance>=0&&p.entrance<8);assert.ok(p.plinth>=.13&&p.plinth<=.53);choices.add(p.kind);
   assert.equal(streetLevelPlan(b,2.4,1,edge).entrance,-1);
 }
 assert.ok(choices.has("residential")&&choices.has("storefront"));
});
test("explicit realistic foliage keeps near card tier bounded on the actual mapped Manhattan tile",()=>{
 for(const mobile of [false,true]){
   const auto=stats(buildTreeDetail(tile,materials,mobile,(x,z)=>tileHeight(tile,x,z),focus,false));
   const detail=stats(buildTreeDetail(tile,materials,mobile,(x,z)=>tileHeight(tile,x,z),focus,true));
   assert.ok(detail.draw<=6&&detail.tri<=(mobile?30000:100000));assert.ok(detail.tri>=auto.tri);
   assert.ok(treeDetailBudget(mobile).nearTrees<=24);
 }
 assert.ok(materials.closeFoliage.alphaTest>0&&materials.closeFoliage.depthWrite);
});
test("clear sky directional light matches the measured source-image solar elevation",()=>{
 const d=clearSkySunDirection();assert.ok(Math.abs(d.length()-1)<1e-8);
 const elevation=Math.asin(d.y)*180/Math.PI;assert.ok(Math.abs(elevation-42.96)<.1);
 assert.ok(CLEAR_SKY_SUN_UV.u>.5&&CLEAR_SKY_SUN_UV.v<.5);
});
