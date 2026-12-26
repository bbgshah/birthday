// Lossless directional-layer archive editing. Validate boundaries before
// accepting any partial bake so unrelated circuit and rail bytes stay exact.
import {createHash} from "node:crypto";

const vec=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
function validLayout(l){
 return l&&typeof l.layer==="string"&&l.layer&&vec(l.origin,3)&&
  vec(l.size,3)&&l.size.every(v=>Number.isInteger(v)&&v>0)&&
  Number.isFinite(l.step)&&l.step>0&&vec(l.colors,3)&&l.colors.every(v=>v>=0&&v<=1)&&
  Number.isSafeInteger(l.bytes)&&l.bytes===4*l.size.reduce((a,b)=>a*b,1);
}
function validateGallery(data){
 if(data.length<12)throw Error("Missing gallery trailer");
 const magic=data.readUInt32LE(0);
 if(magic!==0x314c4147&&magic!==0x324c4147)throw Error("Invalid gallery trailer version");
 const full=data.readUInt32LE(4),small=data.readUInt32LE(8);
 if(!full||!small||12+full+small!==data.length)throw Error("Invalid gallery trailer lengths");
}
export function parseProbeArchive(raw){
 if(!Buffer.isBuffer(raw)||raw.length<16)throw Error("Invalid probe archive");
 const n=raw.readUInt32LE(0);
 if(!n||n>raw.length-16)throw Error("Invalid probe header length");
 const layouts=JSON.parse(raw.subarray(4,4+n).toString("utf8"));
 if(!Array.isArray(layouts)||!layouts.length||layouts.some(l=>!validLayout(l))||new Set(layouts.map(l=>l.layer)).size!==layouts.length)
  throw Error("Invalid directional probe layout");
 let offset=4+n;
 const volumes=layouts.map(layout=>{
  if(offset+layout.bytes>raw.length-12)throw Error("Truncated light layer "+layout.layer);
  const data=raw.subarray(offset,offset+layout.bytes);offset+=layout.bytes;
  return {layout,data};
 });
 const gallery=raw.subarray(offset);validateGallery(gallery);
 return {volumes,gallery,offset};
}
export function packProbeArchive(volumes,gallery){
 if(!volumes.length||volumes.some(v=>!validLayout(v.layout)||!Buffer.isBuffer(v.data)||v.data.length!==v.layout.bytes)||
  new Set(volumes.map(v=>v.layout.layer)).size!==volumes.length)throw Error("Invalid replacement volumes");
 validateGallery(gallery);
 const header=Buffer.from(JSON.stringify(volumes.map(v=>v.layout)));
 const length=Buffer.alloc(4);length.writeUInt32LE(header.length);
 return Buffer.concat([length,header,...volumes.map(v=>v.data),gallery]);
}
export function replaceProbeLayers(raw,updates){
 const {volumes,gallery}=parseProbeArchive(raw);
 const changes=new Map(updates.map(v=>[v.layout.layer,v]));
 if(!changes.size||changes.size!==updates.length||[...changes.keys()].some(l=>!volumes.some(v=>v.layout.layer===l)))throw Error("Unexpected replacement layer selection");
 return packProbeArchive(volumes.map(v=>changes.get(v.layout.layer)??v),gallery);
}
export function probeStats({layout,data}){
 let lit=0,saturated=0,sum=0,peak=0;
 for(let i=3;i<data.length;i+=4){
  const a=data[i];if(a>0)lit++;if(a===255)saturated++;peak=Math.max(peak,a);
  sum+=(a/255)**2*24;
 }
 return {layer:layout.layer,bytes:data.length,lit,saturated,peak,energy:Math.round(sum*100)/100,sha256:createHash("sha256").update(data).digest("hex")};
}
