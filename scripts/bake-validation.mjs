import {GALLERY_FORMAT,TRACK_SAMPLES} from "../src/rooms/auditorium/gallery-light.ts";
import {rails} from "../src/rooms/auditorium/studio/objects.ts";
import {gunzipSync,gzipSync} from "node:zlib";
import {parseProbeArchive} from "./probe-archive.mjs";
import {decodeReflectionPng,optimizeReflectionPng} from "./png-optimize.mjs";
import {assembleReflectionAtlas} from "./reflection-atlas.mjs";
export const PROBES="mansion-lighting.bin",GALLERY="gallery-reflection.png",ATLAS="mansion-reflections.png";
export const compactFile=room=>`mansion-reflections-${room}-compact.png`;
export const highFile=room=>`mansion-reflections-${room}-hd.png`;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function validateProbes(data,layers){
 const raw=gunzipSync(data),archive=parseProbeArchive(raw);
 const {gallery}=archive,moverBytes=rails.filter(r=>r.travel).length*TRACK_SAMPLES;
 const full=gallery.readUInt32LE(4),small=gallery.readUInt32LE(8);
 if(gallery.readUInt32LE(0)!==GALLERY_FORMAT||full<=small||small<=moverBytes)throw Error("Gallery trailer version or tier size mismatch");
 for(const [start,count] of [[12,full],[12+full,small]])if(!gallery.subarray(start+count-moverBytes,start+count).every(v=>v>0))throw Error("Gallery rail lighting missing");
 if(!equal(archive.volumes.map(v=>v.layout.layer),layers))throw Error("Directional layer order mismatch");
 for(const {layout,data} of archive.volumes)if(!data.some((v,i)=>i%4===3&&v>0))throw Error("Empty directional light layer "+layout.layer);
 return archive;
}
export function compressedProbes(raw,layers){
 const archive=parseProbeArchive(raw);
 if(!equal(archive.volumes.map(v=>v.layout.layer),layers))throw Error("Directional layer order mismatch");
 const data=gzipSync(raw,{level:9});validateProbes(data,layers);return data;
}
export function validateCubeRow(bytes,face){
 const decoded=decodeReflectionPng(bytes),{width,height,rgba}=decoded;
 if(width!==6*face||height!==face)throw Error("Invalid cubemap row dimensions");
 for(let side=0;side<6;side++){
  let lit=false;
  for(let y=0;y<face&&!lit;y++)for(let x=0;x<face;x++){
   const i=4*(side*face+x+y*width);if(rgba[i]||rgba[i+1]||rgba[i+2]){lit=true;break;}
  }
  if(!lit)throw Error("Empty cubemap face "+side);
 }
 return decoded;
}
export function validateReflectionResult(result,selected,compactNames){
 if(!equal(result?.compactNames,compactNames))throw Error("Reflection registry mismatch");
 const expectedCompact=selected.filter(room=>compactNames.includes(room));
 if(!result.high||!result.compactRows||!equal(Object.keys(result.high).sort(),selected.slice().sort())||
  !equal(Object.keys(result.compactRows).sort(),expectedCompact.slice().sort()))throw Error("Reflection row group incomplete or unexpected");
 const artifacts=new Map();
 for(const [room,value] of Object.entries(result.high)){
  if(typeof value!=="string")throw Error("Invalid high row payload");const data=optimizeReflectionPng(Buffer.from(value,"base64"));
  validateCubeRow(data,256);artifacts.set(highFile(room),data);
 }
 for(const [room,value] of Object.entries(result.compactRows)){
  if(typeof value!=="string")throw Error("Invalid compact row payload");const data=optimizeReflectionPng(Buffer.from(value,"base64"));
  validateCubeRow(data,128);artifacts.set(compactFile(room),data);
 }
 return artifacts;
}
export function expectedBakeAssets(compact,detailed){
 return [PROBES,GALLERY,ATLAS,...compact.map(compactFile),...[...compact,...detailed].map(highFile)].sort();
}
export function assembleValidatedAtlas(artifacts,compact){
 const rows=compact.map(room=>{const data=artifacts.get(compactFile(room));if(!data)throw Error("Missing compact reflection "+room);validateCubeRow(data,128);return data;});
 return assembleReflectionAtlas(rows);
}
export function validateCompleteBake(artifacts,{compact,detailed,layers}){
 const expected=expectedBakeAssets(compact,detailed);
 if(!equal([...artifacts.keys()].sort(),expected))throw Error("Incomplete bake output manifest");
 validateProbes(artifacts.get(PROBES),layers);validateCubeRow(artifacts.get(GALLERY),128);
 for(const room of [...compact,...detailed])validateCubeRow(artifacts.get(highFile(room)),256);
 const atlas=decodeReflectionPng(artifacts.get(ATLAS));
 if(atlas.width!==768||atlas.height!==128*compact.length)throw Error("Invalid compact atlas extent");
 for(let i=0;i<compact.length;i++){
  const row=validateCubeRow(artifacts.get(compactFile(compact[i])),128);
  if(!row.rgba.equals(atlas.rgba.subarray(i*768*128*4,(i+1)*768*128*4)))throw Error("Combined atlas pixels differ from row "+compact[i]);
  if(!equal(row.metadata,atlas.metadata))throw Error("Combined atlas color metadata differs");
 }
 return expected;
}
