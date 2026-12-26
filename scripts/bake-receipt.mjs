// Reproducible source/asset receipt for a FULL verified bake. Selective
// compilers intentionally do not refresh the global receipt: a final full
// bake, plus real visual checks, is the release gate.
import {createHash} from "node:crypto";
import {readFile,readdir,writeFile,rename} from "node:fs/promises";
import {join} from "node:path";
import {fileURLToPath} from "node:url";

const receiptPath="src/assets/mansion-bake-receipt.json";
const hash=buffer=>createHash("sha256").update(buffer).digest("hex");
const ignoredNames=new Set(["mansion-bake-receipt.json"]);
const isGenerated=name=>name==="mansion-lighting.bin"||name==="gallery-reflection.png"||/^mansion-reflections(?:-.+)?\.png$/.test(name);
const bakeScripts=/^(?:bake-|compile-light-probes|png-optimize)/;
async function tree(root,path,include){
 const entries=await readdir(join(root,path),{withFileTypes:true});
 let result=[];
 for(const e of entries){
  const file=path+"/"+e.name;
  if(e.isDirectory())result=result.concat(await tree(root,file,include));
  else if(e.isFile()&&include(e.name,file))result.push(file);
 }
 return result.sort();
}
async function manifest(root,paths){
 const entries=await Promise.all(paths.sort().map(async path=>{
  const data=await readFile(join(root,path));return {path,bytes:data.length,sha256:hash(data)};
 }));
 return entries;
}
export function compareReceipt(record,actual){
 if(record?.version!==actual.version)return ["receipt version"];
 const diffs=[];
 for(const kind of ["inputs","outputs"]){
  const old=new Map((record[kind]??[]).map(x=>[x.path,x]));
  const next=new Map(actual[kind].map(x=>[x.path,x]));
  for(const [path,entry] of next)if(old.get(path)?.sha256!==entry.sha256||old.get(path)?.bytes!==entry.bytes)diffs.push(kind+": "+path);
  for(const path of old.keys())if(!next.has(path))diffs.push(kind+": removed "+path);
 }
 return diffs;
}
export async function collectBakeReceipt(root=process.cwd()){
 // Conservative input boundary includes house assembly and every room
 // geometry/material/helper module, even if a particular code change is
 // runtime-only. This prevents silently trusting stale procedural assets.
 const sources=await tree(root,"src/rooms",name=>/\.ts$/.test(name));
 const scripts=await tree(root,"scripts",name=>bakeScripts.test(name)&&/\.(?:mjs|ts)$/.test(name));
 const textures=await tree(root,"src/assets",name=>!isGenerated(name)&&!ignoredNames.has(name)&&/\.(?:jpg|jpeg|png|webp|svg|hdr|ktx2|bin)$/i.test(name));
 const outputs=await tree(root,"src/assets",name=>isGenerated(name));
 const geometrySource=["src/house.ts","package-lock.json"];
 return {version:1,inputs:await manifest(root,[...sources,...scripts,...textures,...geometrySource]),outputs:await manifest(root,outputs)};
}
export async function writeBakeReceipt(root=process.cwd()){
 const receipt=await collectBakeReceipt(root);
 if(!receipt.outputs.some(x=>x.path.endsWith("mansion-lighting.bin"))||!receipt.outputs.some(x=>x.path.endsWith("gallery-reflection.png")))throw Error("Incomplete bake output");
 const path=join(root,receiptPath),temp=path+".tmp";
 await writeFile(temp,JSON.stringify(receipt,null,2)+"\n");await rename(temp,path);
 return receipt;
}
export async function verifyBakeReceipt(root=process.cwd()){
 const record=JSON.parse(await readFile(join(root,receiptPath),"utf8"));
 const actual=await collectBakeReceipt(root);
 const differences=compareReceipt(record,actual);
 if(differences.length)throw Error("Stale baked assets or source receipt:\n"+differences.join("\n"));
 return {inputs:actual.inputs.length,outputs:actual.outputs.length};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 if(process.argv[2]!=="--verify")throw Error("Run the full bake to write a receipt, then node scripts/bake-receipt.mjs --verify");
 console.log("Baked asset receipt verified",await verifyBakeReceipt());
}
