import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {GALLERY_FORMAT,TRACK_SAMPLES,galleryBake,readGalleryBake} from "../src/rooms/auditorium/gallery-light.ts";

test("both published gallery LODs contain all exact moving-speaker samples and bounded interpolation",()=>{
 const raw=gunzipSync(readFileSync(new URL("../src/assets/mansion-lighting.bin",import.meta.url)));
 const headerEnd=4+raw.readUInt32LE(0);
 const layers=JSON.parse(raw.subarray(4,headerEnd));
 const offset=layers.reduce((sum,l)=>sum+l.bytes,headerEnd);
 assert.equal(raw.readUInt32LE(offset),GALLERY_FORMAT);
 const full=raw.readUInt32LE(offset+4),compact=raw.readUInt32LE(offset+8);
 assert.ok(full>compact&&compact>33*TRACK_SAMPLES);
 assert.equal(offset+12+full+compact,raw.length);
 readGalleryBake(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),offset);
 for(const [tier,bytes] of [[false,full],[true,compact]]){
   const vertices=bytes-33*TRACK_SAMPLES;
   const bake=galleryBake(tier,vertices,33);
   assert.equal(bake.vertices.length,vertices);
   assert.equal(galleryBake(tier,vertices-1,33),undefined);
   const start=offset+12+(tier?full:0)+vertices;
   for(let rail=0;rail<33;rail++){
     for(let i=0;i<TRACK_SAMPLES;i++){
       const actual=bake.rail(rail,i/(TRACK_SAMPLES-1));
       assert.equal(actual,raw[start+rail*TRACK_SAMPLES+i]/170);
       assert.ok(actual>0&&actual<=1.5);
       if(i+1<TRACK_SAMPLES){
         const middle=bake.rail(rail,(i+.5)/(TRACK_SAMPLES-1));
         const expected=(raw[start+rail*TRACK_SAMPLES+i]+raw[start+rail*TRACK_SAMPLES+i+1])/340;
         assert.ok(Math.abs(middle-expected)<1e-12);
       }
     }
     assert.equal(bake.rail(rail,-1),bake.rail(rail,0));
     assert.equal(bake.rail(rail,5),bake.rail(rail,1));
     assert.equal(bake.rail(rail,NaN),bake.rail(rail,.5));
   }
   assert.equal(bake.rail(33,0),1);
 }
});
test("corrupt or truncated gallery metadata safely clears previous tier data",()=>{
 const n=1+TRACK_SAMPLES,raw=new ArrayBuffer(12+n*2),header=new DataView(raw);
 header.setUint32(0,GALLERY_FORMAT,true);header.setUint32(4,n,true);header.setUint32(8,n,true);
 readGalleryBake(raw,0);assert.ok(galleryBake(false,1,1));
 for(const offset of [-1,NaN,1.5,raw.byteLength]){
   readGalleryBake(raw,offset);assert.equal(galleryBake(false,1,1),undefined);
   readGalleryBake(raw,0);assert.ok(galleryBake(false,1,1));
 }
 header.setUint32(0,0,true);readGalleryBake(raw,0);assert.equal(galleryBake(false,1,1),undefined);
 header.setUint32(0,GALLERY_FORMAT,true);header.setUint32(8,n+1,true);
 readGalleryBake(raw,0);assert.equal(galleryBake(true,1,1),undefined);
});
test("generated gallery reflection is exactly six square 128px PNG faces",()=>{
 const png=readFileSync(new URL("../src/assets/gallery-reflection.png",import.meta.url));
 assert.deepEqual(png.subarray(0,8),Buffer.from([137,80,78,71,13,10,26,10]));
 assert.equal(png.readUInt32BE(8),13);
 assert.equal(png.subarray(12,16).toString(),"IHDR");
 assert.equal(png.readUInt32BE(16),6*128);
 assert.equal(png.readUInt32BE(20),128);
});
