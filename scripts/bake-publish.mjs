// All outputs are validated before touching the live asset directory. Atomic
// per-file replacement + a receipt-last commit marker is crash recoverable;
// a multi-file directory cannot be atomically exchanged on every platform.
import {randomUUID} from "node:crypto";
import {mkdir,readdir,readFile,rm} from "node:fs/promises";
import {join} from "node:path";
import {collectBakeReceipt,compareReceipt} from "./bake-receipt.mjs";
import {CACHE,RECEIPT,generatedAsset,artifactMeta,atomicWrite,readOptional} from "./bake-checkpoint.mjs";
import {validateCompleteBake} from "./bake-validation.mjs";

const assetDir=root=>join(root,"src/assets");
const journalPath=root=>join(root,CACHE,"publish-journal.json");
const validName=name=>typeof name==="string"&&(name===RECEIPT||generatedAsset(name));
const sameMeta=(data,meta)=>{const actual=artifactMeta(data);return actual.bytes===meta?.bytes&&actual.sha256===meta?.sha256;};
async function liveNames(root){return (await readdir(assetDir(root))).filter(validName).sort();}
async function cleanTempFiles(root){
 for(const file of await readdir(assetDir(root)))if(/^\.bake-tmp-[a-f0-9-]{36}$/.test(file))await rm(join(assetDir(root),file),{force:true});
}
function validateJournal(j){
 if(j?.version!==1||!/^publish-[a-f0-9-]{36}$/.test(j.transaction)||!j.before||!j.after||!Object.keys(j.before).every(validName)||!Object.keys(j.after).every(validName)||!j.after[RECEIPT])throw Error("Invalid bake publication journal; manual recovery required");
 for(const m of [...Object.values(j.before),...Object.values(j.after)])if(!Number.isSafeInteger(m?.bytes)||m.bytes<0||!/^[a-f0-9]{64}$/.test(m.sha256))throw Error("Invalid bake journal checksums");
}
async function matchingLive(root,target){
 const names=await liveNames(root),expected=Object.keys(target).sort();
 if(JSON.stringify(names)!==JSON.stringify(expected))return false;
 for(const name of expected){const data=await readOptional(join(assetDir(root),name));if(!data||!sameMeta(data,target[name]))return false;}
 return true;
}
async function finishJournal(root,j){
 await rm(journalPath(root),{force:true});await cleanTempFiles(root);
 await rm(join(root,CACHE,j.transaction),{recursive:true,force:true});
}
export async function recoverBakePublication(root){
 const raw=await readOptional(journalPath(root));if(!raw)return null;
 const j=JSON.parse(raw.toString());validateJournal(j);
 if(await matchingLive(root,j.after)){await finishJournal(root,j);return "committed";}
 // Verify every backup before making any changes during rollback. A lost
 // backup never produces a guessed/"best effort" receipt.
 const backups=new Map();
 for(const [name,meta] of Object.entries(j.before)){
  const data=await readFile(join(root,CACHE,j.transaction,"backup",name));
  if(!sameMeta(data,meta))throw Error("Bake recovery backup checksum mismatch: "+name);
  backups.set(name,data);
 }
 await rm(join(assetDir(root),RECEIPT),{force:true});
 for(const name of await liveNames(root))if(!backups.has(name))await rm(join(assetDir(root),name),{force:true});
 for(const [name,data] of backups)if(name!==RECEIPT)await atomicWrite(join(assetDir(root),name),data);
 if(backups.has(RECEIPT))await atomicWrite(join(assetDir(root),RECEIPT),backups.get(RECEIPT));
 if(!await matchingLive(root,j.before))throw Error("Bake rollback verification failed");
 await finishJournal(root,j);return "rolled back";
}
export async function publishCompleteBake(root,artifacts,registry,{verifyInputs=async()=>{},onStep=async()=>{}}={}){
 // Testable validation seam also protects callers that skip checkpoints.
 const names=validateCompleteBake(artifacts,registry);
 if(await readOptional(journalPath(root)))throw Error("Recover unfinished bake publication first");
 await verifyInputs();
 const base=await collectBakeReceipt(root);
 const receipt={...base,outputs:names.map(name=>({path:"src/assets/"+name,...artifactMeta(artifacts.get(name))}))};
 const receiptBytes=Buffer.from(JSON.stringify(receipt,null,2)+"\n");
 const next=new Map(artifacts);next.set(RECEIPT,receiptBytes);
 const transaction="publish-"+randomUUID(),dir=join(root,CACHE,transaction);
 await mkdir(join(dir,"backup"),{recursive:true});await mkdir(join(dir,"staged"),{recursive:true});
 const j={version:1,transaction,before:{},after:{}};
 try{
  for(const name of await liveNames(root)){
   const data=await readFile(join(assetDir(root),name));
   j.before[name]=artifactMeta(data);await atomicWrite(join(dir,"backup",name),data);
  }
  for(const [name,data] of next){j.after[name]=artifactMeta(data);await atomicWrite(join(dir,"staged",name),data);}
  // Re-read staged files before installing any live output.
  for(const [name,meta] of Object.entries(j.after))if(!sameMeta(await readFile(join(dir,"staged",name)),meta))throw Error("Staged bake checksum mismatch: "+name);
  await verifyInputs();
  await atomicWrite(journalPath(root),JSON.stringify(j,null,2)+"\n");
  await rm(join(assetDir(root),RECEIPT),{force:true});await onStep("receipt-removed");
  for(const name of names){await atomicWrite(join(assetDir(root),name),await readFile(join(dir,"staged",name)));await onStep(name);}
  for(const name of Object.keys(j.before))if(name!==RECEIPT&&!next.has(name))await rm(join(assetDir(root),name),{force:true});
  await verifyInputs();
  // Validate the actual replaced output bytes before installing receipt.
  const actual=await collectBakeReceipt(root),differences=compareReceipt(receipt,actual);
  if(differences.length)throw Error("Final baked output mismatch:\n"+differences.join("\n"));
  await atomicWrite(join(assetDir(root),RECEIPT),receiptBytes);await onStep("receipt-written");
  if(!await matchingLive(root,j.after))throw Error("Final receipt/output checksum mismatch");
  await verifyInputs();
  await finishJournal(root,j);
  return receipt;
 }catch(error){
  // Recovery on the next invocation also handles hard OS/process termination.
  if(await readOptional(journalPath(root))){
   try{
    // A complete receipt is a commit marker. If sources changed during the
    // final verification, keep a fully valid publication, but it is stale
    // against the newly edited source and the command still reports failure.
    const status=await recoverBakePublication(root);console.warn("Bake publication "+status);
   }catch(recovery){throw new AggregateError([error,recovery],"Bake publication failed and recovery requires attention");}
  }else await rm(dir,{recursive:true,force:true});
  throw error;
 }
}
