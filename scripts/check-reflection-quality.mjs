import {readFile,writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {REFLECTION_ROOMS,DETAILED_REFLECTION_ROOMS} from "../src/rooms/mansion/reflection-probes.ts";
import {validateCubeRow,compactFile,highFile} from "./bake-validation.mjs";
import {cubeFaces,measureReflectionCube,compareReflectionTiers} from "./reflection-quality.mjs";

const VERSION=1;
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
function roundReport(v){
 if(typeof v==="number")return Number.isFinite(v)?Number(v.toFixed(8)):null;
 if(Array.isArray(v))return v.map(roundReport);
 if(v&&typeof v==="object")return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,roundReport(x)]));
 return v;
}
async function readRow(root,name,face){
 const bytes=await readFile(join(root,"src/assets",name)),image=validateCubeRow(bytes,face);
 return {image,sha256:sha(bytes),bytes:bytes.length,metrics:measureReflectionCube(image)};
}
// Sequential room processing avoids retaining all decompressed HD images.
export async function reflectionQualityReport(root=process.cwd()){
 const compact={},hd={},paired={};
 for(const room of REFLECTION_ROOMS){
  const a=await readRow(root,compactFile(room),128),b=await readRow(root,highFile(room),256);
  const ma=a.metrics.energy.meanLuminance,mb=b.metrics.energy.meanLuminance;
  paired[room]={...compareReflectionTiers(a.image,b.image),meanLuminanceDelta:ma-mb,relativeLuminanceDelta:mb>1e-12?(ma-mb)/mb:null};
  const {image:ai,...am}=a,{image:bi,...bm}=b;
  compact[room]=am;hd[room]=bm;
 }
 for(const room of DETAILED_REFLECTION_ROOMS){
  const {image,...value}=await readRow(root,highFile(room),256);hd[room]=value;
 }
 return roundReport({version:VERSION,method:{faces:cubeFaces.map(f=>f.name),colorSpace:"linear sRGB from native SDR PNG",edges:"12 per cube paired through actual camera directions; RMS RGB jump minus max inward/along local gradient, clamped to zero",energy:"exact per-texel solid angle, sums to 4π",convolution:"normalized cosine hemisphere on exact angular mean 8x8 cells per face; reference only, not renderer PMREM",tiers:"actual compact versus 2x2 solid-angle linear HD reduction; diagnostic only"},compact,hd,paired});
}
// A concise, calibrated baseline has one row per asset and enough edge
// metrics for later comparisons. Full reports retain all local gradients,
// convolution channels, and detailed edge statistics when requested.
export function qualityBaseline(report){
 const shrink=rows=>Object.fromEntries(Object.entries(rows).map(([room,row])=>{
  const {seams,energy,faceSize}=row.metrics;
  return [room,{sha256:row.sha256,bytes:row.bytes,metrics:{faceSize,
   seams:{jump:seams.jump,localGradient:seams.localGradient,excess:seams.excess,cornerJump:seams.cornerJump,worstEdge:seams.worstEdge,
    edges:seams.edges.map(e=>({edge:e.edge,excess:{mean:e.excess.mean,p95:e.excess.p95}}))},
   energy:{meanRGB:energy.meanRGB,integratedRGB:energy.integratedRGB,meanLuminance:energy.meanLuminance,solidAngle:energy.solidAngle,
    convolution:{relativeLuminanceDrift:energy.convolution.relativeLuminanceDrift,luminanceContrastRatio:energy.convolution.luminanceContrastRatio,rangeOverrun:energy.convolution.rangeOverrun}}}}];
 }));
 return {...report,compact:shrink(report.compact),hd:shrink(report.hd)};
}
export function formatQualityBaseline(report){
 const b=qualityBaseline(report),sections=[];
 for(const [key,value] of Object.entries(b)){
  if(["compact","hd","paired"].includes(key))sections.push("  "+JSON.stringify(key)+": {\n"+Object.entries(value).map(([id,row])=>"    "+JSON.stringify(id)+": "+JSON.stringify(row)).join(",\n")+"\n  }");
  else sections.push("  "+JSON.stringify(key)+": "+JSON.stringify(value));
 }
 return "{\n"+sections.join(",\n")+"\n}\n";
}
export function compareQualityReports(previous,current){
 if(previous?.version!==VERSION||current?.version!==VERSION)throw Error("Reflection quality report schema mismatch");
 const changed=[],added=[],removed=[];
 for(const tier of ["compact","hd"]){
  const before=previous[tier]??{},after=current[tier]??{};
  for(const [room,row] of Object.entries(after)){
   const prior=before[room];if(!prior){added.push({tier,room});continue;}
   if(prior.sha256===row.sha256)continue;
   const old=prior.metrics,newMetrics=row.metrics;
   const priorEdges=new Map(old.seams.edges.map(e=>[e.edge,e]));
   const edge=newMetrics.seams.edges.map(e=>({edge:e.edge,excessMeanDelta:e.excess.mean-(priorEdges.get(e.edge)?.excess.mean??0)})).sort((a,b)=>b.excessMeanDelta-a.excessMeanDelta)[0];
   changed.push({tier,room,excessMeanDelta:newMetrics.seams.excess.mean-old.seams.excess.mean,
    excessP95Delta:newMetrics.seams.excess.p95-old.seams.excess.p95,worstEdgeChange:edge,
    meanLuminanceDelta:newMetrics.energy.meanLuminance-old.energy.meanLuminance,
    convolutionDriftDelta:(newMetrics.energy.convolution.relativeLuminanceDrift??0)-(old.energy.convolution.relativeLuminanceDrift??0)});
  }
  for(const room of Object.keys(before))if(!after[room])removed.push({tier,room});
 }
 changed.sort((a,b)=>b.excessMeanDelta-a.excessMeanDelta);
 return roundReport({changed,added,removed});
}
const brief=(room,row)=>({room,lum:row.metrics.energy.meanLuminance.toFixed(4),seamP95:row.metrics.seams.jump.p95.toFixed(4),
 excessP95:row.metrics.seams.excess.p95.toFixed(4),excessMean:row.metrics.seams.excess.mean.toFixed(4),edge:row.metrics.seams.worstEdge,
 filterDriftPct:(100*(row.metrics.energy.convolution.relativeLuminanceDrift??0)).toFixed(3)});
async function main(){
 let reportPath,baselinePath,baselineOutput,verbose=false;
 const args=process.argv.slice(2);
 for(let i=0;i<args.length;i++){
  if(args[i]==="--report"&&args[i+1])reportPath=args[++i];
  else if(args[i]==="--baseline"&&args[i+1])baselinePath=args[++i];
  else if(args[i]==="--baseline-report"&&args[i+1])baselineOutput=args[++i];
  else if(args[i]==="--verbose")verbose=true;
  else throw Error("Usage: node scripts/check-reflection-quality.mjs [--report FILE] [--baseline FILE] [--baseline-report FILE] [--verbose]");
 }
 const report=await reflectionQualityReport();
 console.log("Validated",Object.keys(report.compact).length,"compact /",Object.keys(report.hd).length,"HD cube rows. Linear-light metrics; no arbitrary seam pass/fail threshold.");
 for(const tier of ["compact","hd"]){
  const rows=Object.entries(report[tier]).sort((a,b)=>b[1].metrics.seams.excess.mean-a[1].metrics.seams.excess.mean);
  console.log(tier+" largest edge excess over local gradient ("+(verbose?rows.length:Math.min(rows.length,8))+" rows)");console.table((verbose?rows:rows.slice(0,8)).map(([room,row])=>brief(room,row)));
  const worstDrift=rows.slice().sort((a,b)=>Math.abs(b[1].metrics.energy.convolution.relativeLuminanceDrift??0)-Math.abs(a[1].metrics.energy.convolution.relativeLuminanceDrift??0))[0];
  console.log(tier+" max absolute reference mean-luminance drift",worstDrift[0],worstDrift[1].metrics.energy.convolution.relativeLuminanceDrift,"(not PMREM)");
 }
 const paired=Object.entries(report.paired).sort((a,b)=>b[1].linearReductionError.mean-a[1].linearReductionError.mean);
 console.log("Largest compact vs linear 2x2 HD reduction error");console.table(paired.slice(0,8).map(([room,p])=>({room,mean:p.linearReductionError.mean,p95:p.linearReductionError.p95,relativeLuminanceDelta:p.relativeLuminanceDelta})));
 if(baselinePath){
  const comparison=compareQualityReports(JSON.parse(await readFile(baselinePath,"utf8")),report);
  console.log("Baseline asset changes (review largest edge excess increases; legitimate geometry/light changes can produce them):",JSON.stringify(comparison,null,2));
 }
 if(reportPath){await writeFile(reportPath,JSON.stringify(report,null,2)+"\n");console.log("Saved full metrics report",reportPath);}
 if(baselineOutput){await writeFile(baselineOutput,formatQualityBaseline(report));console.log("Saved concise calibrated baseline",baselineOutput);}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1])await main();
