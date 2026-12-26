import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import * as THREE from "three";
import {buildContactShading,contactTriangleBudget,contactTrianglesOverlap} from "../src/nyc/contact-shading.ts";
import {tileHeight} from "../src/nyc/model.ts";
import {buildTileGeometry,disposeGroup} from "../src/nyc/mesh.ts";

const mat=new THREE.MeshBasicMaterial({color:0x41382e,vertexColors:true,transparent:true,opacity:.72,depthWrite:false});
const rect=(x1,z1,x2,z2)=>[x1*10,z1*10,x2*10,z1*10,x2*10,z2*10,x1*10,z2*10];
const row=(ring,id=1)=>[100,0,1900,id,0,[ring]];
const fake=(rings)=>({b:rings.map((r,i)=>row(r,i))});
const cross=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
const slope=(x,z)=>.002*x-.003*z;
function triangles(mesh,height=slope){
 const p=mesh.geometry.attributes.position,c=mesh.geometry.attributes.color,out=[];
 assert.equal(c.itemSize,4);assert.equal(c.count,p.count);assert.ok(p.count%3===0);
 for(let i=0;i<p.count;i+=3){
  const t=[];
  for(let j=i;j<i+3;j++){
   const x=p.getX(j),z=p.getZ(j);t.push({x,z});
   assert.ok(x>=0&&x<=512&&z>=0&&z<=512);
   assert.ok(Math.abs(p.getY(j)-height(x,z)-.24)<.0001);
   assert.equal(c.getX(j),1);assert.equal(c.getY(j),1);assert.equal(c.getZ(j),1);
   assert.ok(c.getW(j)===0||Math.abs(c.getW(j)-.48)<1e-7);
  }
  const alpha=[c.getW(i),c.getW(i+1),c.getW(i+2)];
  assert.ok(alpha.includes(0)&&alpha.some(v=>v>0));
  assert.ok(cross(...t)<0,"upward-facing nondegenerate triangle");
  out.push(t);
 }
 return out;
}
function noOverlap(ts){
 const cells=new Map();
 for(const t of ts){
  const minX=Math.floor(Math.min(...t.map(p=>p.x))/5),maxX=Math.floor(Math.max(...t.map(p=>p.x))/5);
  const minZ=Math.floor(Math.min(...t.map(p=>p.z))/5),maxZ=Math.floor(Math.max(...t.map(p=>p.z))/5),existing=new Set(),keys=[];
  for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++){const k=x+","+z;keys.push(k);for(const u of cells.get(k)??[])existing.add(u)}
  for(const u of existing)assert.equal(contactTrianglesOverlap(t,u),false,"positive-area overlay");
  for(const k of keys){const v=cells.get(k)??[];v.push(t);cells.set(k,v)}
 }
}
test("outward RGBA fade follows slope on both winding directions without positive-area overlap",()=>{
 const ring=rect(20,30,30,40);
 for(const r of [ring,Array.from({length:4},(_,i)=>ring.slice(i*2,i*2+2)).reverse().flat()]){
  const mesh=buildContactShading(fake([r]),mat,false,slope);assert.ok(mesh);const ts=triangles(mesh);noOverlap(ts);
  for(const t of ts){const center={x:t.reduce((s,p)=>s+p.x,0)/3,z:t.reduce((s,p)=>s+p.z,0)/3};assert.ok(center.x<=20||center.x>=30||center.z<=30||center.z>=40);assert.ok(center.x>=18.5&&center.x<=31.5&&center.z>=28.5&&center.z<=41.5)}
 }
});
test("shared walls, overlapping neighbor bands, concave corners and tile seams never introduce overlapping contact triangles",()=>{
 const concave=[500,500,700,500,700,700,610,700,610,600,590,600,590,700,500,700];
 const m=buildContactShading(fake([rect(8,8,20,20),rect(20,8,32,20),rect(32.5,8,45,20),concave,rect(0,100,15,120),rect(497,497,512,512)]),mat,false,slope);
 assert.ok(m);const ts=triangles(m);noOverlap(ts);assert.ok(m.userData.contact.rejected>0);
 for(const t of ts){for(const p of t)assert.ok(p.x>=0&&p.x<=512&&p.z>=0&&p.z<=512)}
});
test("mapped Charles Street uses one bounded deterministic contact batch on desktop and mobile",()=>{
 const manifest=JSON.parse(readFileSync(new URL("../public/nyc-data/manifest.json",import.meta.url))),[pack,off,len]=manifest.tiles["7,4"];
 const tile=JSON.parse(gunzipSync(readFileSync(new URL("../public/nyc-data/"+pack,import.meta.url)).subarray(off,off+len)));
 const y=(x,z)=>tileHeight(tile,x,z);
 const materials=new Proxy({}, {get:()=>mat});
 for(const mobile of [false,true]){
  const a=buildContactShading(tile,mat,mobile,y),b=buildContactShading(tile,mat,mobile,y),ts=triangles(a,y);
  assert.ok(ts.length>0&&ts.length<=contactTriangleBudget(mobile));noOverlap(ts);
  assert.deepEqual(a.geometry.attributes.position.array,b.geometry.attributes.position.array);
  assert.deepEqual(a.geometry.attributes.color.array,b.geometry.attributes.color.array);
  const group=buildTileGeometry(tile,materials,mobile);
  assert.equal(group.children.filter(o=>o.name==="Procedural ground contact shading").length,1);
  const live=group.children.find(o=>o.name==="Procedural ground contact shading");
  assert.equal(live.material,mat);assert.deepEqual(live.geometry.attributes.position.array,a.geometry.attributes.position.array);
  a.geometry.dispose();b.geometry.dispose();disposeGroup(group);
 }
});
test("malformed and out-of-tile rings fail closed",()=>{
 assert.equal(buildContactShading(fake([[0,0,1,1],rect(-1,5,10,20),[2,2,4,4,6,6]]),mat,false,slope),null);
});
