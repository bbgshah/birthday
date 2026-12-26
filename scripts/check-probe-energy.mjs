// Read-only scalar directional probe inspection. No browser, compiler or writes.
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
import {gunzipSync} from "node:zlib";
import {parseProbeArchive} from "./probe-archive.mjs";
import {parseLightProbeData} from "../src/rooms/mansion/probe-format.ts";
import {NEUTRAL_SWATCHES} from "../src/rooms/mansion/material-model.ts";

// Native compiler and runtime both use RANGE=24. Alpha is sqrt-encoded;
// 255 is the maximum representable sample, not proof of pre-encode clipping.
const RANGE=24, NEAR_ZERO_MAX_CODE=4;
const Y=[.2126,.7152,.0722];
const sha256=b=>createHash("sha256").update(b).digest("hex");
export const decodeEnergy=a=>RANGE*(a/255)**2;
const linearY=rgb=>rgb.reduce((sum,c,i)=>sum+c*Y[i],0);
const finite=x=>Number.isFinite(x);
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
function quantile(hist,first,p){
 const count=hist.slice(first).reduce((a,b)=>a+b,0);
 if(!count)return null;
 const target=Math.max(1,Math.ceil(count*p));let seen=0;
 for(let code=first;code<256;code++)if((seen+=hist[code])>=target)return {code,scalar:decodeEnergy(code)};
 throw Error("Invalid histogram");
}
const percentiles=(hist,first)=>Object.fromEntries([0,.01,.05,.5,.95,.99,1].map(p=>[String(p),quantile(hist,first,p)]));
const describe=(hist,first)=>{
 const count=hist.slice(first).reduce((a,b)=>a+b,0);
 const sum=hist.reduce((a,n,code)=>a+(code>=first?n*decodeEnergy(code):0),0);
 const mean=count?sum/count:null;
 const variance=count?hist.reduce((a,n,code)=>a+(code>=first?n*(decodeEnergy(code)-mean)**2:0),0)/count:null;
 return {count,sum,mean,standardDeviation:variance===null?null:Math.sqrt(variance),percentiles:percentiles(hist,first)};
};

// Unit-supply scalar-times-neutral-reflectance inspection at a voxel centre.
// Matches only the native facing multiplier and fixed layer colour; not the
// BRDF, trilinear interpolation, ambient/other lights, screen tint/gain,
// exposure, tone mapping, rendered pixel luminance or physical lux.
export function neutralReferences(rgba,colors){
 const scalar=decodeEnergy(rgba[3]), direction=rgba.slice(0,3).map(c=>2*c/255-1);
 const faces=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
 const diffuseFactors=faces.map(n=>clamp(.62+.43*n.reduce((v,c,i)=>v+c*direction[i],0),.19,1.05));
 const unitY=linearY(colors);
 return {faces:["+X","-X","+Y","-Y","+Z","-Z"],decodedDirection:direction,diffuseFactors,
  swatches:NEUTRAL_SWATCHES.map(reflectance=>({reflectance,linearYProxy:diffuseFactors.map(f=>scalar*f*unitY*reflectance)}))};
}
export function inspectProbeLayer({layout,data}){
 // Native archive parser validates layout and buffer lengths before calling.
 const hist=Array(256).fill(0),[nx,ny,nz]=layout.size;
 let shellLit=0,zeroDirectionNonNeutral=0,offQuantization=0,maxDirectionLength=0,peak=0,peakIndex=-1;
 for(let i=0;i<data.length;i+=4){
  const a=data[i+3],index=i/4;
  hist[a]++;
  if(!a){if(data[i]!==128||data[i+1]!==128||data[i+2]!==128)zeroDirectionNonNeutral++;continue;}
  const x=index%nx,y=Math.floor(index/nx)%ny,z=Math.floor(index/(nx*ny));
  if(x===0||x===nx-1||y===0||y===ny-1||z===0||z===nz-1)shellLit++;
  const rgb=[data[i],data[i+1],data[i+2]];
  if(rgb.some(c=>c!==255&&c%8!==0))offQuantization++;
  maxDirectionLength=Math.max(maxDirectionLength,Math.hypot(...rgb.map(c=>2*c/255-1)));
  if(a>peak){peak=a;peakIndex=index;}
 }
 const all=describe(hist,0),lit=describe(hist,1),colorY=linearY(layout.colors);
 const nearZero=hist.slice(1,NEAR_ZERO_MAX_CODE+1).reduce((a,b)=>a+b,0);
 const highCode=hist.slice(250).reduce((a,b)=>a+b,0);
 const bound=peakIndex<0?null:[peakIndex%nx,Math.floor(peakIndex/nx)%ny,Math.floor(peakIndex/(nx*ny))];
 const peakReference=bound?{index:bound,world:bound.map((n,i)=>layout.origin[i]+(n+.5)*layout.step),
   rgba:[...data.subarray(4*peakIndex,4*peakIndex+4)],
   ...neutralReferences([...data.subarray(4*peakIndex,4*peakIndex+4)],layout.colors)}:null;
 return {layer:layout.layer,layout,sha256:sha256(data),histogramAlpha:hist,all,lit,
  zero:hist[0],nearZeroNonzero:nearZero,highCode250To255:highCode,atCeilingCode255:hist[255],
  litFraction:lit.count/all.count,ceilingFractionOfLit:lit.count?hist[255]/lit.count:null,
  peakCode:peak,peakScalar:decodeEnergy(peak),layerColorLinearY:colorY,
  scalarVolumeIntegral:all.sum*layout.step**3,layerColorWeightedScalarIntegral:all.sum*layout.step**3*colorY,
  encodingObservations:{litBoundaryVoxels:shellLit,darkNonNeutralDirectionVoxels:zeroDirectionNonNeutral,
    litOffDirectionQuantizationVoxels:offQuantization,maxDecodedDirectionLength:maxDirectionLength,
    nonfiniteDecodedScalars:hist.reduce((sum,count,code)=>sum+(!finite(decodeEnergy(code))?count:0),0)},
  peakNeutralReference:peakReference};
}
export function inspectProbeArchive(compressed){
 const raw=gunzipSync(compressed,{maxOutputLength:32*1024*1024});
 // Both native parsers agree on directional boundaries, layer registry, dimensions
 // and finite layout values. Offline parser additionally validates gallery trailer.
 const runtime=parseLightProbeData(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
 const {volumes,gallery,offset}=parseProbeArchive(raw);
 if(runtime.galleryOffset!==offset)throw Error("Native probe parser boundary mismatch");
 return {schema:1,units:{scalar:"encoded fixture irradiance proxy; 24*(alpha/255)^2, not lux or display luminance",
   colorWeighted:"fixed linear layer RGB weighted Rec.709 Y; no normal factor, material response, screen tint or exposure",
   volumeIntegral:"unweighted spatial volume integral of encoded scalar, proxy*m^3, not physical emitted energy",
   nearZero:"nonzero alpha 1–4; descriptive only",highCodes:"alpha 250–255; 255 is encoding ceiling, not proven clipping",
   nonfinite:"nonfinite header values rejected; finite bytes cannot reveal pre-encode NaN/Infinity",
   percentiles:"nearest rank; all and lit-only separately; null for empty population"},
  compressedBytes:compressed.length,compressedSha256:sha256(compressed),
  rawBytes:raw.length,galleryBytes:gallery.length,gallerySha256:sha256(gallery),
  layers:volumes.map(inspectProbeLayer)};
}
const delta=(next,previous)=>next===null||previous===null?null:next-previous;
export function compareProbeReports(reference,candidate){
 return {referenceSha256:reference.compressedSha256,candidateSha256:candidate.compressedSha256,
  galleryUnchanged:reference.gallerySha256===candidate.gallerySha256,
  layers:candidate.layers.map(next=>{
   const old=reference.layers.find(v=>v.layer===next.layer);
   if(!old)return {layer:next.layer,missingReference:true};
   const sameGrid=next.layout.step===old.layout.step&&JSON.stringify(next.layout.origin)===JSON.stringify(old.layout.origin)&&JSON.stringify(next.layout.size)===JSON.stringify(old.layout.size);
   return {layer:next.layer,sameGrid,sameLayerBytes:old.sha256===next.sha256,
    referenceObservedScalarRange:[old.lit.percentiles["0"]?.scalar??null,old.peakScalar],
    candidateObservedScalarRange:[next.lit.percentiles["0"]?.scalar??null,next.peakScalar],
    voxelCountDelta:next.all.count-old.all.count,litVoxelDelta:next.lit.count-old.lit.count,
    litFractionDelta:next.litFraction-old.litFraction,ceilingVoxelDelta:next.atCeilingCode255-old.atCeilingCode255,
    nearZeroVoxelDelta:next.nearZeroNonzero-old.nearZeroNonzero,
    scalarVolumeIntegralDelta:next.scalarVolumeIntegral-old.scalarVolumeIntegral,
    litMeanDelta:delta(next.lit.mean,old.lit.mean),
    litP95Delta:delta(next.lit.percentiles["0.95"]?.scalar??null,old.lit.percentiles["0.95"]?.scalar??null),
    // Bins are raw count changes, not voxel correspondence, especially when a new grid is authored.
    alphaCountDeltas:next.histogramAlpha.map((n,i)=>n-old.histogramAlpha[i])};
  })};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const args=process.argv.slice(2),files=args.filter(a=>!a.startsWith("--")),opts=args.filter(a=>a.startsWith("--"));
 if(files.length>2||opts.length>1||opts.some(a=>a!=="--compare")||(opts.includes("--compare")&&files.length!==2)||(!opts.length&&files.length>1))
  throw Error("Usage: node scripts/check-probe-energy.mjs [archive.bin] | --compare reference.bin candidate.bin");
 const report=inspectProbeArchive(readFileSync(files[0]??"src/assets/mansion-lighting.bin"));
 const candidate=opts.length?inspectProbeArchive(readFileSync(files[1])):null;
 console.log(JSON.stringify(candidate?{reference:report,candidate,comparison:compareProbeReports(report,candidate)}:report,null,2));
}
