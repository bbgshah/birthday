import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {packProbeArchive,parseProbeArchive,replaceProbeLayers,probeStats} from "../scripts/probe-archive.mjs";

const raw=gunzipSync(readFileSync(new URL("../src/assets/mansion-lighting.bin",import.meta.url)));
test("directional archive round-trips exactly with opaque gallery trailer",()=>{
 const {volumes,gallery}=parseProbeArchive(raw);
 assert.equal(volumes.length,7);
 assert.deepEqual(packProbeArchive(volumes,gallery),raw);
 assert.ok(volumes.every(v=>probeStats(v).lit>0));
});
test("a selective replacement preserves all unrelated layers and both gallery streams",()=>{
 const before=parseProbeArchive(raw);
 const old=before.volumes.find(v=>v.layout.layer==="studioStrip");
 const data=Buffer.from(old.data);data[3]=255;
 const after=parseProbeArchive(replaceProbeLayers(raw,[{layout:old.layout,data}]));
 assert.deepEqual(after.gallery,before.gallery);
 for(let i=0;i<before.volumes.length;i++){
  const v=before.volumes[i],n=after.volumes[i];
  assert.deepEqual(n.layout,v.layout);
  assert.deepEqual(n.data,v===old?data:v.data);
 }
});
test("partial bake rejects truncated data, duplicate/missing layers and corrupt trailers",()=>{
 const {volumes,gallery}=parseProbeArchive(raw);
 const a=volumes[0],bad=Buffer.from(gallery);bad.writeUInt32LE(42,0);
 assert.throws(()=>parseProbeArchive(raw.subarray(0,raw.length-1)));
 assert.throws(()=>packProbeArchive([a],bad));
 assert.throws(()=>replaceProbeLayers(raw,[a,a]));
 assert.throws(()=>replaceProbeLayers(raw,[{layout:{...a.layout,layer:"not-a-layer"},data:a.data}]));
 assert.throws(()=>packProbeArchive([{...a,data:a.data.subarray(1)}],gallery));
});
