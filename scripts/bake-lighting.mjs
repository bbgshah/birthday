// Full resumable bake. Probe compilation, plant capture and independent
// reflection row groups are checked and checkpointed before continuing.
// Runtime assets are installed only when the complete bake validates.
import {spawn,spawnSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {mkdtemp,rm,realpath,mkdir} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {createServer,loadEnv} from "vite";
import {appendFileSync} from "node:fs";
import {REFLECTION_ROOMS,DETAILED_REFLECTION_ROOMS} from "../src/rooms/mansion/reflection-probes.ts";
import {LIGHT_LAYERS} from "../src/rooms/mansion/light-fixtures.ts";
import {optimizeReflectionPng} from "./png-optimize.mjs";
import {CACHE,BakeCheckpoint,acquireBakeLock,bakeInputFingerprint,fingerprintDifferences,normalizeBakeEnvironment,hashFile} from "./bake-checkpoint.mjs";
import {PROBES,GALLERY,ATLAS,compactFile,highFile,compressedProbes,validateProbes,validateCubeRow,validateReflectionResult,assembleValidatedAtlas,validateCompleteBake} from "./bake-validation.mjs";
import {recoverBakePublication,publishCompleteBake} from "./bake-publish.mjs";

const root=process.cwd(),chrome=process.env.BIRTHDAY_CHROME||"chromium";
const bounded=(value,fallback,min,max)=>Number.isFinite(Number(value))&&Number(value)>0?Math.max(min,Math.min(max,Math.floor(Number(value)))):fallback;
const phaseTimeout=bounded(process.env.BIRTHDAY_BAKE_TIMEOUT_MS,60*60*1000,60*1000,2*60*60*1000);
const rowGroupSize=bounded(process.env.BIRTHDAY_BAKE_REFLECTION_GROUP_SIZE,4,1,8);
const registry={compact:[...REFLECTION_ROOMS],detailed:[...DETAILED_REFLECTION_ROOMS],layers:[...LIGHT_LAYERS]};
const flags=["--headless","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"];
if(process.env.BIRTHDAY_CHROME_NO_SANDBOX==="1")flags.unshift("--no-sandbox");
let persistentLog;
const log=message=>{const line=`[${new Date().toISOString()}] ${message}`;console.log(line);if(persistentLog)appendFileSync(persistentLog,line+"\n");};
function query(req){return new URL(req.url??"/","http://localhost").searchParams;}
async function rendererIdentity(){
 const version=spawnSync(chrome,["--version"],{encoding:"utf8",timeout:30000});
 if(version.error||version.status!==0)throw Error("Cannot identify Chromium: "+(version.error?.message||version.stderr));
 let executable;
 for(const path of chrome.includes("/")?[resolve(chrome)]:(process.env.PATH??"").split(":").filter(Boolean).map(p=>join(p,chrome))){
  try{executable=await realpath(path);break;}catch{}
 }
 if(!executable)throw Error("Chromium executable not found");
 return {version:version.stdout.trim(),launcher:await hashFile(executable),flags};
}
let active=null;
const phasePage=phase=>{
 let script;
 if(phase.kind==="probes")script=`
    const {bakeMansion}=await import("/scripts/compile-light-probes.ts");
    const raw=bakeMansion();
    await send(raw,"application/octet-stream");`;
 else if(phase.kind==="gallery")script=`
    const {bakePlant}=await import("/scripts/bake-plant.ts");
    const source=await fetch("/__mansion_bake/gallery?token="+token);
    if(!source.ok)throw Error("Missing gallery checkpoint");
    const plant=await bakePlant(new Uint8Array(await source.arrayBuffer()));
    await send(JSON.stringify({plant}),"application/json");`;
 else script=`
    const {bakeReflections}=await import("/scripts/bake-reflections.ts");
    const result=bakeReflections(${JSON.stringify(phase.rooms)});
    await send(JSON.stringify(result),"application/json");`;
 return `<!doctype html><title>Mansion bake ${phase.kind}</title><script type="module">
   const token=${JSON.stringify(phase.token)};
   // Each isolated reflection group starts at the same procedural random
   // phase, as did the one-scene compiler. Only the bake page is affected.
   let seed=0x5eeda11;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
   async function send(body,type){const response=await fetch("/__mansion_bake/result?token="+token,{method:"POST",headers:{"Content-Type":type},body});if(!response.ok)throw Error("Bake result rejected");}
   try{${script}}catch(error){await send(JSON.stringify({error:error.stack||String(error)}),"application/json");}
 </script>`;
};
function plugin(){return {name:"resumable-mansion-bake",configureServer(vite){
 vite.middlewares.use("/__mansion_bake/result",(req,res)=>{
  const phase=active;
  if(!phase||query(req).get("token")!==phase.token||phase.settled||req.method!=="POST"){res.statusCode=409;res.end();return;}
  let length=0,tooLarge=false;const chunks=[];
  req.on("data",chunk=>{length+=chunk.length;if(length>256*1024*1024){tooLarge=true;}else if(!tooLarge)chunks.push(chunk);});
  req.on("end",()=>{
   if(phase.settled){res.statusCode=409;res.end();return;}
   if(tooLarge){res.statusCode=413;res.end();phase.fail(Error("Bake phase response exceeded 256 MiB"));return;}
   res.end();
   try{
    const bytes=Buffer.concat(chunks),type=req.headers["content-type"]??"";
    if(type==="application/octet-stream"&&phase.kind==="probes")phase.finish(bytes);
    else{
     const result=JSON.parse(bytes.toString());if(result.error)phase.fail(Error(result.error));
     else if(phase.kind==="probes")phase.fail(Error("Expected binary probes"));
     else phase.finish(result);
    }
   }catch(error){phase.fail(error);}
  });
  req.on("error",error=>phase.fail(error));
 });
 vite.middlewares.use("/__mansion_bake/gallery",(req,res)=>{
  if(!active||active.kind!=="gallery"||query(req).get("token")!==active.token){res.statusCode=404;res.end();return;}
  res.setHeader("Content-Type","application/octet-stream");res.end(active.gallery);
 });
 vite.middlewares.use("/__mansion_bake",(req,res)=>{
  if(!active||query(req).get("token")!==active.token){res.statusCode=404;res.end();return;}
  res.setHeader("Content-Type","text/html");res.end(phasePage(active));
 });
}};}
async function runPhase(server,kind,{rooms,gallery}={}){
 if(active)throw Error("Bake phases must be sequential");
 const profile=await mkdtemp(join(tmpdir(),"mansion-bake-"+kind+"-"));
 let timer,browser,tail="";
 const token=randomUUID(),phase={kind,rooms,gallery,token,settled:false};
 const done=new Promise((resolve,reject)=>{
  phase.finish=value=>{if(!phase.settled){phase.settled=true;resolve(value);}};
  phase.fail=error=>{if(!phase.settled){phase.settled=true;reject(error);}};
 });
 active=phase;
 try{
  const port=server.httpServer.address().port,url=`http://127.0.0.1:${port}/__mansion_bake?token=${token}`;
  log("Starting "+kind+(rooms?" "+rooms.join(", "):""));
  browser=spawn(chrome,[...flags,"--user-data-dir="+profile,url],{stdio:["ignore","ignore","pipe"]});
  browser.stderr.setEncoding("utf8");browser.stderr.on("data",line=>{tail=(tail+line).slice(-6000);});
  browser.once("error",phase.fail);browser.once("exit",code=>phase.fail(Error("Chromium exited ("+code+"): "+tail)));
  timer=setTimeout(()=>phase.fail(Error(kind+" phase timed out after "+Math.round(phaseTimeout/60000)+" minutes; completed checkpoints retained. "+tail)),phaseTimeout);
  return await done;
 }finally{
  clearTimeout(timer);
  if(browser?.pid&&browser.exitCode===null){
   const exited=new Promise(resolve=>browser.once("exit",resolve));browser.kill();
   const force=setTimeout(()=>browser.kill("SIGKILL"),5000);try{await exited;}finally{clearTimeout(force);}
  }
  active=null;await rm(profile,{recursive:true,force:true});
 }
}
async function main(){
 const unlock=await acquireBakeLock(root);let server,cacheDir;
 try{
  const recovered=await recoverBakePublication(root);if(recovered)log("Recovered prior publication: "+recovered);
  // Vite's dev server fills in NODE_ENV (and VITE_USER_NODE_ENV from
  // dotenv) on first creation. Stabilize those effects before fingerprinting
  // even when all checkpoints are reusable and a server is never needed.
  normalizeBakeEnvironment(root,loadEnv);
  const renderer=await rendererIdentity(),source=await bakeInputFingerprint(root,renderer);
  await mkdir(join(root,CACHE,source.fingerprint),{recursive:true});
  persistentLog=join(root,CACHE,source.fingerprint,"run.log");
  log("Bake fingerprint "+source.fingerprint);
  const checkpoint=await BakeCheckpoint.open(root,source);
  const verifyInputs=async()=>{const current=await bakeInputFingerprint(root,await rendererIdentity());if(current.fingerprint!==source.fingerprint){
   const changes=fingerprintDifferences(source.identity,current.identity);
   const diagnostic=changes.slice(0,20).join("; ")+(changes.length>20?"; +"+(changes.length-20)+" more":"");
   throw Error("Bake inputs changed during this run; restart with new fingerprint. Prior checkpoints retained. "+(diagnostic||"Identity digest differs"));
  }};
  // One temporary Vite transform cache per full run and one fresh browser
  // profile per phase. A closed phase cannot retain GPU resources.
  const phase=async(kind,options)=>{
    if(!server){
      cacheDir=await mkdtemp(join(tmpdir(),"mansion-bake-vite-"));
      server=await createServer({root,cacheDir,server:{host:"127.0.0.1",port:0,hmr:false},optimizeDeps:{noDiscovery:true,include:["three","three/tsl","three/webgpu","three/addons/utils/BufferGeometryUtils.js"]},plugins:[plugin()]});
      await server.listen();
    }
    return runPhase(server,kind,options);
  };
  const artifacts=new Map();
  let probes=await checkpoint.read(PROBES,data=>validateProbes(data,registry.layers));
  if(!probes){const raw=await phase("probes");probes=compressedProbes(raw,registry.layers);await verifyInputs();await checkpoint.save(new Map([[PROBES,probes]]));log("Checkpointed directional probes ("+probes.length+" bytes)");}
  else log("Reusing verified directional probes");
  artifacts.set(PROBES,probes);
  let plant=await checkpoint.read(GALLERY,data=>validateCubeRow(data,128));
  if(!plant){
   const gallery=validateProbes(probes,registry.layers).gallery,result=await phase("gallery",{gallery});
   plant=optimizeReflectionPng(Buffer.from(result.plant,"base64"));validateCubeRow(plant,128);
   await verifyInputs();await checkpoint.save(new Map([[GALLERY,plant]]));log("Checkpointed gallery reflection");
  }else log("Reusing verified gallery reflection");
  artifacts.set(GALLERY,plant);
  const missing=[];
  for(const room of [...registry.compact,...registry.detailed]){
   const high=await checkpoint.read(highFile(room),data=>validateCubeRow(data,256));
   const compact=registry.compact.includes(room)?await checkpoint.read(compactFile(room),data=>validateCubeRow(data,128)):null;
   if(high&&(!registry.compact.includes(room)||compact)){
    artifacts.set(highFile(room),high);if(compact)artifacts.set(compactFile(room),compact);
   }else missing.push(room);
  }
  log("Reusing "+(registry.compact.length+registry.detailed.length-missing.length)+" reflection rows, "+missing.length+" remaining");
  for(let i=0;i<missing.length;i+=rowGroupSize){
   const rooms=missing.slice(i,i+rowGroupSize);
   const result=await phase("reflections",{rooms});
   const group=validateReflectionResult(result,rooms,registry.compact);
   await verifyInputs();await checkpoint.save(group);for(const [name,data] of group)artifacts.set(name,data);
   log("Checkpointed reflection rows "+rooms.join(", "));
  }
  const atlas=assembleValidatedAtlas(artifacts,registry.compact);artifacts.set(ATLAS,atlas);
  validateCompleteBake(artifacts,registry);
  await verifyInputs();
  const receipt=await publishCompleteBake(root,artifacts,registry,{verifyInputs});
  log(`Verified bake receipt: ${receipt.inputs.length} input files, ${receipt.outputs.length} asset files`);
  log(`Baked ${probes.length} bytes of directional probes and ${atlas.length} bytes of reflection captures`);
  log("Reusable checkpoints retained in "+join(root,CACHE,source.fingerprint));
 }catch(error){log("Bake failed: "+error.message);throw error;}finally{try{if(server)await server.close();}finally{try{if(cacheDir)await rm(cacheDir,{recursive:true,force:true});}finally{await unlock();}}}
}
await main();
