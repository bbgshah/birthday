import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {gzipSync,gunzipSync} from "node:zlib";
import {LIGHT_LAYERS} from "../src/rooms/mansion/light-fixtures.ts";
import {packProbeArchive,parseProbeArchive,probeStats} from "../scripts/probe-archive.mjs";
import {decodeEnergy,neutralReferences,inspectProbeLayer,inspectProbeArchive,compareProbeReports} from "../scripts/check-probe-energy.mjs";

const close=(a,b,epsilon=1e-10)=>assert.ok(Math.abs(a-b)<epsilon,`${a} != ${b}`);
const known=Buffer.from([[128,128,128,0],[128,128,128,1],[128,128,128,4],[128,128,128,5],
 [128,128,128,128],[128,128,128,250],[255,128,128,255],[100,128,128,0]].flat());
const layer=(name="fixed",data=known)=>({layout:{layer:name,origin:[0,0,0],size:[2,2,2],step:.8,colors:[1,1,1],bytes:data.length},data});
const gallery=Buffer.alloc(14);gallery.writeUInt32LE(0x324c4147);gallery.writeUInt32LE(1,4);gallery.writeUInt32LE(1,8);
const synthetic=(volumes=LIGHT_LAYERS.map(n=>layer(n)))=>gzipSync(packProbeArchive(volumes,gallery));

test("known alpha samples decode square-law scalar, exact bins, lit-only percentile and integral",()=>{
 const v=inspectProbeLayer(layer());
 const expected=[1,4,5,128,250,255].map(decodeEnergy).reduce((a,b)=>a+b,0);
 assert.equal(decodeEnergy(0),0);assert.equal(decodeEnergy(255),24);
 assert.equal(v.all.count,8);assert.equal(v.lit.count,6);assert.equal(v.zero,2);
 assert.equal(v.nearZeroNonzero,2);assert.equal(v.highCode250To255,2);assert.equal(v.atCeilingCode255,1);
 assert.equal(v.histogramAlpha.length,256);assert.equal(v.histogramAlpha[255],1);assert.equal(v.histogramAlpha[0],2);
 assert.equal(v.all.percentiles["0.5"].code,4);assert.equal(v.lit.percentiles["0.5"].code,5);
 assert.equal(v.lit.percentiles["0"].code,1);assert.equal(v.lit.percentiles["0.95"].code,255);
 close(v.all.sum,expected);close(v.lit.mean,expected/6);close(v.scalarVolumeIntegral,expected*.8**3);
 assert.equal(v.encodingObservations.litBoundaryVoxels,6);assert.equal(v.encodingObservations.darkNonNeutralDirectionVoxels,1);
 assert.equal(v.encodingObservations.nonfiniteDecodedScalars,0);
});
test("all-dark and outlier samples remain reportable rather than arbitrary failures",()=>{
 const dark=Buffer.from(Array.from({length:8},()=>[128,128,128,0]).flat());
 const v=inspectProbeLayer(layer("fixed",dark));
 assert.equal(v.lit.count,0);assert.equal(v.lit.mean,null);assert.equal(v.lit.percentiles["1"],null);
 assert.equal(v.peakNeutralReference,null);assert.equal(v.ceilingFractionOfLit,null);
 const mixed=inspectProbeArchive(synthetic(LIGHT_LAYERS.map(n=>layer(n,dark))));
 assert.equal(mixed.layers.length,7);assert.ok(mixed.layers.every(l=>l.lit.count===0));
});
test("neutral numeric reference uses actual native facing law and calibrated linear swatch ratios",()=>{
 const s=neutralReferences([255,128,128,255],[1,1,1]);
 assert.equal(s.diffuseFactors[0],1.05);close(s.diffuseFactors[1],.19);
 const white=s.swatches.find(x=>x.reflectance===1),gray=s.swatches.find(x=>x.reflectance===.18);
 close(white.linearYProxy[0],25.2);close(gray.linearYProxy[0],25.2*.18);
 const dark=neutralReferences([255,128,128,0],[1,1,1]);
 assert.ok(dark.swatches.every(x=>x.linearYProxy.every(y=>y===0)));
 const red=neutralReferences([255,128,128,255],[1,0,0]);
 close(red.swatches.at(-1).linearYProxy[0],25.2*.2126);
});
test("native archive parser rejects truncated data, incomplete layers and nonfinite metadata",()=>{
 const full=synthetic();
 assert.throws(()=>inspectProbeArchive(full.subarray(0,full.length-4)));
 assert.throws(()=>inspectProbeArchive(synthetic([layer()])),/Incomplete/);
 const raw=gunzipSync(full),n=raw.readUInt32LE(0);
 const layouts=JSON.parse(raw.subarray(4,4+n));
 layouts[0].origin=[null,0,0];
 const badHeader=Buffer.from(JSON.stringify(layouts)),prefix=Buffer.alloc(4);prefix.writeUInt32LE(badHeader.length);
 assert.throws(()=>inspectProbeArchive(gzipSync(Buffer.concat([prefix,badHeader,raw.subarray(4+n)]))),/Invalid/);
});
test("comparisons distinguish changed payload versus moved grid and report signed changes without thresholds",()=>{
 const first=inspectProbeArchive(synthetic());
 const changed=Buffer.from(known);changed[3]=255;
 const next=inspectProbeArchive(synthetic(LIGHT_LAYERS.map(n=>n==="fixed"?layer(n,changed):n==="bedroom"?{...layer(n),layout:{...layer(n).layout,origin:[.8,0,0]}}:layer(n))));
 const report=compareProbeReports(first,next);
 assert.equal(report.galleryUnchanged,true);
 const a=report.layers[0],b=report.layers[1];
 assert.equal(a.sameGrid,true);assert.equal(a.sameLayerBytes,false);assert.equal(a.ceilingVoxelDelta,1);
 assert.equal(a.litVoxelDelta,1);assert.equal(a.alphaCountDeltas[0],-1);assert.equal(a.alphaCountDeltas[255],1);
 assert.equal(b.sameGrid,false);assert.equal(b.sameLayerBytes,true);assert.equal(b.scalarVolumeIntegralDelta,0);
});
test("actual published archive totals agree with existing native probe stats, self-comparison is exact",()=>{
 const compressed=readFileSync(new URL("../src/assets/mansion-lighting.bin",import.meta.url));
 const r=inspectProbeArchive(compressed),parsed=parseProbeArchive(gunzipSync(compressed));
 assert.deepEqual(r.layers.map(l=>l.layer),[...LIGHT_LAYERS]);
 for(let i=0;i<r.layers.length;i++){
  const x=r.layers[i],old=probeStats(parsed.volumes[i]);
  assert.equal(x.lit.count,old.lit);assert.equal(x.atCeilingCode255,old.saturated);
  assert.equal(x.peakCode,old.peak);assert.equal(x.sha256,old.sha256);close(x.all.sum,old.energy,.0051);
  assert.equal(x.histogramAlpha.reduce((a,b)=>a+b,0),x.all.count);
  assert.equal(x.encodingObservations.nonfiniteDecodedScalars,0);
 }
 assert.ok(compareProbeReports(r,r).layers.every(x=>x.sameGrid&&x.sameLayerBytes&&x.alphaCountDeltas.every(n=>n===0)));
});
