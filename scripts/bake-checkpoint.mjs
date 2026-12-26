// Content-addressed, local-only offline bake checkpoints. Nothing in this
// directory is a runtime asset. Invalid checkpoint artifacts are recaptured.
import {createHash,randomUUID} from "node:crypto";
import {createReadStream} from "node:fs";
import {mkdir,readdir,readFile,rename,rm,open,stat,realpath} from "node:fs/promises";
import {join,dirname} from "node:path";

export const CACHE=".bake-cache";
export const RECEIPT="mansion-bake-receipt.json";
export const generatedAsset=name=>name==="mansion-lighting.bin"||name==="gallery-reflection.png"||/^mansion-reflections(?:-[a-z0-9-]+)?\.png$/.test(name);
export const sha256=bytes=>createHash("sha256").update(bytes).digest("hex");
export async function hashFile(path){
 const hash=createHash("sha256");let bytes=0;
 for await(const chunk of createReadStream(path)){hash.update(chunk);bytes+=chunk.length;}
 return {bytes,sha256:hash.digest("hex")};
}
export async function readOptional(file){try{return await readFile(file);}catch(e){if(e.code==="ENOENT")return null;throw e;}}
export async function atomicWrite(file,data){
 await mkdir(dirname(file),{recursive:true});
 const temp=join(dirname(file),".bake-tmp-"+randomUUID());
 try{
  const handle=await open(temp,"wx",0o644);
  try{await handle.writeFile(data);await handle.sync();}finally{await handle.close();}
  await rename(temp,file);
 }finally{await rm(temp,{force:true});}
}
async function files(root,path,exclude){
 let entries;
 try{entries=await readdir(join(root,path),{withFileTypes:true});}
 catch(e){if(e.code==="ENOENT")return [];throw e;}
 const result=[];
 for(const e of entries){
  const name=path+"/"+e.name;
  if(exclude(name,e.name))continue;
  if(e.isDirectory())result.push(...await files(root,name,exclude));
  else if(e.isFile())result.push(name);
  else if(e.isSymbolicLink())throw Error("Bake input symlink needs an explicit source: "+name);
 }
 return result;
}
async function hashPaths(root,paths){
 const manifest=[];for(let offset=0;offset<paths.length;offset+=16)manifest.push(...await Promise.all(paths.slice(offset,offset+16).map(async path=>({path,...await hashFile(join(root,path))}))));return manifest;
}
const ignore=(path,name)=>path.startsWith("src/assets/")&&(generatedAsset(name)||name===RECEIPT||/^\.bake-tmp-[a-f0-9-]{36}$/.test(name)||
  /^(?:mansion-lighting\.bin|gallery-reflection\.png|mansion-reflections(?:-[a-z0-9-]+)?\.png|mansion-bake-receipt\.json)\.(?:tmp|partial)$/.test(name));
export async function bakeInputFingerprint(root,renderer={}){
 const paths=[...await files(root,"src",ignore),...await files(root,"scripts",()=>false),...await files(root,"public",()=>false)];
 for(const path of ["package.json","package-lock.json","vite.config.ts","tsconfig.json","index.html",".env",".env.local",".env.development",".env.development.local"]){
  try{if((await stat(join(root,path))).isFile())paths.push(path);}catch(e){if(e.code!=="ENOENT")throw e;}
 }
 // Include local Vite environment overrides only by digest (never copy their
 // content or values into a log/cache manifest). Generated assets/receipt
 // cannot change the fingerprint; all source and authored assets can.
 const env=Object.keys(process.env).filter(k=>k.startsWith("VITE_")||k==="NODE_ENV").sort()
  .map(k=>[k,sha256(Buffer.from(process.env[k]??""))]);
 const inputs=await hashPaths(root,[...new Set(paths)].sort());
 // The lockfile pins dependencies; also digest the actual installed source
 // of the two geometry/asset-critical packages to detect a locally patched
 // library that has not updated package-lock.
 const installed=[];
 for(const name of ["three","vite"]){
  const path=join(root,"node_modules",name);
  let directory;try{directory=await realpath(path);}catch(e){if(e.code==="ENOENT")continue;throw e;}
  const entries=await files(directory,".",(_,entry)=>entry==="node_modules");
  const manifest=await hashPaths(directory,entries.sort());
  installed.push({name,files:manifest.length,sha256:sha256(Buffer.from(JSON.stringify(manifest)))});
 }
 const identity={version:1,renderer,node:process.version,platform:process.platform,arch:process.arch,env,installed,inputs};
 return {fingerprint:sha256(Buffer.from(JSON.stringify(identity))),identity};
}
// Match Vite's effective development environment before computing the
// source fingerprint, including dotenv's VITE_USER_NODE_ENV side effect.
export function normalizeBakeEnvironment(root,loadEnv){
 if(!process.env.NODE_ENV)process.env.NODE_ENV="development";
 loadEnv("development",root,"VITE_");
}
// Explain a changed fingerprint without printing environment values or
// authored file contents. Input paths, package names and component labels
// are sufficient to distinguish edits, renderer changes and env mutation.
export function fingerprintDifferences(before,after){
 const changes=[],different=(a,b)=>JSON.stringify(a)!==JSON.stringify(b);
 for(const key of ["version","node","platform","arch"]){
  if(different(before?.[key],after?.[key]))changes.push("identity: "+key);
 }
 for(const key of new Set([...Object.keys(before?.renderer??{}),...Object.keys(after?.renderer??{})])){
  if(different(before?.renderer?.[key],after?.renderer?.[key]))changes.push("renderer: "+key);
 }
 const compare=(kind,a,b,key)=>{
  const left=new Map((a??[]).map(v=>[key(v),v])),right=new Map((b??[]).map(v=>[key(v),v]));
  for(const name of new Set([...left.keys(),...right.keys()])){
   if(!left.has(name))changes.push(kind+": added "+name);
   else if(!right.has(name))changes.push(kind+": removed "+name);
   else if(different(left.get(name),right.get(name)))changes.push(kind+": changed "+name);
  }
 };
 compare("environment",before?.env,after?.env,v=>v[0]);
 compare("input",before?.inputs,after?.inputs,v=>v.path);
 compare("dependency",before?.installed,after?.installed,v=>v.name);
 return changes;
}
const safeName=name=>typeof name==="string"&&/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(name)&&name!=="checkpoint.json"&&name!==RECEIPT;
export const artifactMeta=data=>({bytes:data.length,sha256:sha256(data)});
export class BakeCheckpoint {
 constructor(root,fingerprint,identity){
  if(!/^[a-f0-9]{64}$/.test(fingerprint))throw Error("Invalid bake fingerprint");
  this.directory=join(root,CACHE,fingerprint);this.path=join(this.directory,"checkpoint.json");
  this.record={version:1,fingerprint,identity,artifacts:{}};
 }
 static async open(root,source){
  const cache=new BakeCheckpoint(root,source.fingerprint,source.identity);
  const file=await readOptional(cache.path);
  if(file){
   try{
    const parsed=JSON.parse(file.toString());
    if(parsed.version===1&&parsed.fingerprint===source.fingerprint&&sha256(Buffer.from(JSON.stringify(parsed.identity)))===source.fingerprint&&parsed.artifacts&&typeof parsed.artifacts==="object"&&!Array.isArray(parsed.artifacts)){
      cache.record=parsed;
    }
   }catch{/* Invalid checkpoint metadata is not a valid restart. */}
  }
  await atomicWrite(cache.path,JSON.stringify(cache.record,null,2)+"\n");
  return cache;
 }
 async read(name,validate=()=>{}){
  if(!safeName(name))throw Error("Invalid checkpoint artifact name");
  const meta=this.record.artifacts[name];if(!meta)return null;
  try{
   const data=await readFile(join(this.directory,name));
   const actual=artifactMeta(data);
   if(actual.bytes!==meta.bytes||actual.sha256!==meta.sha256)throw Error("Checksum mismatch");
   validate(data);return data;
  }catch(e){
   console.warn("Rebuild damaged checkpoint "+name+": "+e.message);
   delete this.record.artifacts[name];return null;
  }
 }
 async save(entries,validate=()=>{}){
  if(!(entries instanceof Map)||!entries.size)throw Error("Empty checkpoint phase");
  // Validate the entire phase before recording any artifact as reusable.
  for(const [name,data] of entries){
   if(!safeName(name)||!Buffer.isBuffer(data)||!data.length)throw Error("Invalid checkpoint artifact: "+name);
   validate(name,data);
  }
  const next={...this.record,artifacts:{...this.record.artifacts}};
  for(const [name,data] of entries){
   await atomicWrite(join(this.directory,name),data);next.artifacts[name]=artifactMeta(data);
  }
  await atomicWrite(this.path,JSON.stringify(next,null,2)+"\n");this.record=next;
 }
}
export async function acquireBakeLock(root){
 const dir=join(root,CACHE);await mkdir(dir,{recursive:true});
 const path=join(dir,"full-bake.lock");
 for(let i=0;i<2;i++){
  try{
   const handle=await open(path,"wx",0o600);
   try{await handle.writeFile(JSON.stringify({pid:process.pid,root,started:Date.now()}));await handle.sync();}
   finally{await handle.close();}
   return async()=>{await rm(path,{force:true});};
  }catch(e){
   if(e.code!=="EEXIST")throw e;
   let record;
   try{record=JSON.parse((await readFile(path)).toString());}catch{throw Error("Bake lock is unreadable; inspect "+path);}
   if(!Number.isSafeInteger(record.pid)||record.pid<=0||record.root!==root)throw Error("Unrecognized bake lock; inspect "+path);
   try{process.kill(record.pid,0);throw Error("A full bake is already running (PID "+record.pid+")");}
   catch(error){if(error.code!=="ESRCH")throw error;}
   const recovery=path+".recover";
   let claim;
   try{claim=await open(recovery,"wx",0o600);}
   catch(e){if(e.code==="EEXIST")throw Error("Another bake is recovering the stale lock");throw e;}
   try{
    const current=JSON.parse((await readFile(path)).toString());
    if(current.pid!==record.pid||current.started!==record.started)throw Error("Bake lock changed during recovery");
    await rm(path,{force:true});
   }finally{await claim.close();await rm(recovery,{force:true});}
  }
 }
 throw Error("Unable to acquire full-bake lock");
}
