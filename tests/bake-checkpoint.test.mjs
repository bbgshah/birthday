import test from "node:test";
import assert from "node:assert/strict";
import {mkdtemp,mkdir,writeFile,readFile,rm,readdir} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {gzipSync} from "node:zlib";
import {spawnSync} from "node:child_process";
import {CACHE,RECEIPT,BakeCheckpoint,bakeInputFingerprint,acquireBakeLock,sha256,fingerprintDifferences,normalizeBakeEnvironment} from "../scripts/bake-checkpoint.mjs";
import {PROBES,GALLERY,ATLAS,compactFile,highFile,validateCompleteBake,validateCubeRow,assembleValidatedAtlas,validateReflectionResult} from "../scripts/bake-validation.mjs";
import {publishCompleteBake,recoverBakePublication} from "../scripts/bake-publish.mjs";
import {packProbeArchive} from "../scripts/probe-archive.mjs";
import {encodeReflectionPng} from "../scripts/png-optimize.mjs";
import {verifyBakeReceipt} from "../scripts/bake-receipt.mjs";

async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),"bake-resume-test-"));t.after(()=>rm(root,{recursive:true,force:true}));
 for(const name of ["src/rooms","src/assets","scripts","public"])await mkdir(join(root,name),{recursive:true});
 for(const [name,data] of Object.entries({"src/house.ts":"house","src/rooms/source.ts":"room","src/assets/authored.png":"authored","src/audio.ts":"audio","public/asset.svg":"public","scripts/bake-lighting.mjs":"bake","scripts/helper.mjs":"helper","package-lock.json":"{}","package.json":"{}","vite.config.ts":"vite","index.html":"html"}))await writeFile(join(root,name),data);
 return root;
}
const registry={compact:["estate","campus"],detailed:["suite-l2"],layers:["fixed"]};
function row(face,seed=22,blackFace=-1){
 const width=face*6,height=face,rgba=Buffer.alloc(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const i=4*(x+y*width),s=Math.floor(x/face);rgba[i]=s===blackFace?0:seed+s;rgba[i+1]=s===blackFace?0:seed+y%9;rgba[i+2]=s===blackFace?0:seed+x%11;rgba[i+3]=255;}
 return encodeReflectionPng({width,height,rgba});
}
function bake(){
 const full=33*65+100,small=33*65+50,gallery=Buffer.alloc(12+full+small,128);gallery.writeUInt32LE(0x324c4147,0);gallery.writeUInt32LE(full,4);gallery.writeUInt32LE(small,8);
 const layout={layer:"fixed",origin:[0,0,0],size:[1,1,1],step:.8,colors:[1,.8,.7],bytes:4};
 const probes=gzipSync(packProbeArchive([{layout,data:Buffer.from([128,128,128,25])}],gallery));
 const assets=new Map([[PROBES,probes],[GALLERY,row(128,13)]]);
 for(const [i,name] of registry.compact.entries()){assets.set(compactFile(name),row(128,23+i));assets.set(highFile(name),row(256,23+i));}
 for(const name of registry.detailed)assets.set(highFile(name),row(256,38));
 assets.set(ATLAS,assembleValidatedAtlas(assets,registry.compact));return assets;
}
const baked=bake();
test("fingerprint covers complete source inputs and renderer identity, ignores generated binaries/receipt/checkpoints",async t=>{
 const root=await fixture(t),renderer={version:"Chromium A",launcher:{sha256:"test"}};
 const base=await bakeInputFingerprint(root,renderer);
 await writeFile(join(root,"src/assets",PROBES),"generated");await writeFile(join(root,"src/assets",RECEIPT),"receipt");
 await writeFile(join(root,"src/assets",compactFile("campus")),"generated");
 await mkdir(join(root,CACHE));await writeFile(join(root,CACHE,"artifact"),"checkpoint");
 await mkdir(join(root,"node_modules/.vite-temp"),{recursive:true});
 await writeFile(join(root,"node_modules/.vite-temp/vite.config.tmp.mjs"),"transpiled config");
 await mkdir(join(root,"node_modules/.vite/deps"),{recursive:true});
 await writeFile(join(root,"node_modules/.vite/deps/_metadata.json"),"generated Vite cache");
 assert.equal((await bakeInputFingerprint(root,renderer)).fingerprint,base.fingerprint);
 for(const file of ["src/audio.ts","scripts/helper.mjs","public/asset.svg","src/assets/authored.png","vite.config.ts"]){
  const before=await readFile(join(root,file));await writeFile(join(root,file),"changed");
  assert.notEqual((await bakeInputFingerprint(root,renderer)).fingerprint,base.fingerprint);
  await writeFile(join(root,file),before);
 }
 assert.notEqual((await bakeInputFingerprint(root,{...renderer,version:"Chromium B"})).fingerprint,base.fingerprint);
});
test("checkpoint groups are checksummed, corrupt artifact recaptured independently and input changes invalidate all",async t=>{
 const root=await fixture(t),source=await bakeInputFingerprint(root,{version:"demo"});
 const first=await BakeCheckpoint.open(root,source);
 await first.save(new Map([["probe.bin",Buffer.from("probe")],["row-a.png",Buffer.from("row a")]]));
 await first.save(new Map([["row-b.png",Buffer.from("row b")]]));
 const next=await BakeCheckpoint.open(root,source);
 assert.equal((await next.read("probe.bin")).toString(),"probe");
 await writeFile(join(next.directory,"row-a.png"),"garbage");
 assert.equal(await next.read("row-a.png"),null);
 assert.equal((await next.read("row-b.png")).toString(),"row b");
 await assert.rejects(next.save(new Map([["row-c.png",Buffer.from("bad")],["row-d.png",Buffer.from("also bad")]]),()=>{throw Error("invalid phase");}));
 assert.equal(await next.read("row-c.png"),null);
 await writeFile(join(root,"src/rooms/source.ts"),"changed source");
 const changed=await BakeCheckpoint.open(root,await bakeInputFingerprint(root,{version:"demo"}));
 assert.equal(await changed.read("probe.bin"),null);
});
test("PNG validation rejects a black face, missing rows and mismatched atlas pixels",()=>{
 assert.throws(()=>validateCubeRow(row(128,33,2),128),/Empty cubemap face 2/);
 assert.doesNotThrow(()=>validateCompleteBake(baked,registry));
 const missing=new Map(baked);missing.delete(highFile("suite-l2"));assert.throws(()=>validateCompleteBake(missing,registry),/Incomplete/);
 const wrong=new Map(baked);wrong.set(compactFile("estate"),row(128,99));assert.throws(()=>validateCompleteBake(wrong,registry),/pixels differ/);
 assert.throws(()=>validateReflectionResult({compactNames:registry.compact,high:{estate:baked.get(highFile("estate")).toString("base64")},compactRows:{}},["estate"],registry.compact),/incomplete/);
});
test("publication validates before touching live files; interrupted installation rolls back exact original bytes",async t=>{
 const root=await fixture(t),assets=join(root,"src/assets");
 await writeFile(join(assets,PROBES),"old probe");await writeFile(join(assets,RECEIPT),"old receipt");await writeFile(join(assets,highFile("previous")),"old row");
 const missing=new Map(baked);missing.delete(GALLERY);
 await assert.rejects(publishCompleteBake(root,missing,registry),/Incomplete/);
 assert.equal((await readFile(join(assets,PROBES))).toString(),"old probe");
 assert.equal((await readFile(join(assets,RECEIPT))).toString(),"old receipt");
 await assert.rejects(publishCompleteBake(root,baked,registry,{onStep:step=>{if(step===PROBES)throw Error("simulated interruption");}}),/simulated interruption/);
 assert.equal((await readFile(join(assets,PROBES))).toString(),"old probe");
 assert.equal((await readFile(join(assets,RECEIPT))).toString(),"old receipt");
 assert.equal((await readFile(join(assets,highFile("previous")))).toString(),"old row");
 assert.equal(await recoverBakePublication(root),null);
});
test("successful publication writes exact expected assets, verifies receipt and removes stale rows",async t=>{
 const root=await fixture(t),assets=join(root,"src/assets");
 await writeFile(join(assets,highFile("previous")),"old");
 const receipt=await publishCompleteBake(root,baked,registry);
 assert.equal(receipt.outputs.length,baked.size);
 assert.ok(!(await readdir(assets)).includes(highFile("previous")));
 const verified=await verifyBakeReceipt(root);assert.equal(verified.outputs,baked.size);
 assert.equal(await recoverBakePublication(root),null);
});
test("publication lock excludes another full bake and releases cleanly",async t=>{
 const root=await fixture(t),unlock=await acquireBakeLock(root);
 try{await assert.rejects(acquireBakeLock(root),/already running/);}finally{await unlock();}
 const again=await acquireBakeLock(root);await again();
});
test("abrupt process termination leaves a journal and restart recovers exact previous assets",async t=>{
 const root=await fixture(t),assets=join(root,"src/assets");
 await writeFile(join(assets,PROBES),"old input");await writeFile(join(assets,RECEIPT),"old receipt");
 const bundle=join(root,CACHE);await mkdir(bundle,{recursive:true});
 const file=join(bundle,"fixture.json");
 await writeFile(file,JSON.stringify({registry,artifacts:[...baked].map(([k,v])=>[k,v.toString("base64")])}));
 const script=`import {readFile} from "node:fs/promises";import {publishCompleteBake} from ${JSON.stringify(new URL("../scripts/bake-publish.mjs",import.meta.url).href)};
 const root=process.argv[1],fixture=JSON.parse(await readFile(process.argv[2],"utf8"));const data=new Map(fixture.artifacts.map(([n,v])=>[n,Buffer.from(v,"base64")]));
 await publishCompleteBake(root,data,fixture.registry,{onStep(step){if(step==="mansion-lighting.bin")process.exit(42);}});`;
 const child=spawnSync(process.execPath,["--input-type=module","-e",script,root,file],{encoding:"utf8",timeout:30000});
 assert.equal(child.status,42,child.stderr);
 assert.equal(await recoverBakePublication(root),"rolled back");
 assert.equal((await readFile(join(assets,PROBES))).toString(),"old input");assert.equal((await readFile(join(assets,RECEIPT))).toString(),"old receipt");
});
test("hard exit after receipt commit marker is recognized as complete, not rolled back",async t=>{
 const root=await fixture(t),assets=join(root,"src/assets");
 await writeFile(join(assets,RECEIPT),"old receipt");await mkdir(join(root,CACHE),{recursive:true});
 const file=join(root,CACHE,"fixture.json");
 await writeFile(file,JSON.stringify({registry,artifacts:[...baked].map(([k,v])=>[k,v.toString("base64")])}));
 const script=`import {readFile} from "node:fs/promises";import {publishCompleteBake} from ${JSON.stringify(new URL("../scripts/bake-publish.mjs",import.meta.url).href)};
 const root=process.argv[1],fixture=JSON.parse(await readFile(process.argv[2],"utf8"));const data=new Map(fixture.artifacts.map(([n,v])=>[n,Buffer.from(v,"base64")]));
 await publishCompleteBake(root,data,fixture.registry,{onStep(step){if(step==="receipt-written")process.exit(43);}});`;
 const child=spawnSync(process.execPath,["--input-type=module","-e",script,root,file],{encoding:"utf8",timeout:30000});
 assert.equal(child.status,43,child.stderr);assert.equal(await recoverBakePublication(root),"committed");
 assert.equal((await verifyBakeReceipt(root)).outputs,baked.size);
});

test("Vite's automatic dev environment is normalized before the first fingerprint",async t=>{
 const root=await fixture(t);
 // Exercise real Vite config resolution without listening or launching a browser.
 // Preserve the test runner's environment for other fixtures.
 const old=process.env.NODE_ENV,oldUser=process.env.VITE_USER_NODE_ENV;
 try{
  delete process.env.NODE_ENV;delete process.env.VITE_USER_NODE_ENV;
  await writeFile(join(root,".env"),"NODE_ENV=development\nVITE_BAKE_FIXTURE=true\n");
  const {createServer,loadEnv}=await import("vite");
  normalizeBakeEnvironment(root,loadEnv);
  const before=await bakeInputFingerprint(root,{version:"mock"});
  const server=await createServer({root,configFile:false,cacheDir:join(root,CACHE,"vite-test"),server:{hmr:false},optimizeDeps:{noDiscovery:true,include:[]}});
  try{
   const after=await bakeInputFingerprint(root,{version:"mock"});
   assert.equal(after.fingerprint,before.fingerprint);
   assert.deepEqual(fingerprintDifferences(before.identity,after.identity),[]);
   await writeFile(join(root,"src/rooms/source.ts"),"new real source");
   const changed=await bakeInputFingerprint(root,{version:"mock"});
   assert.notEqual(changed.fingerprint,before.fingerprint);
   assert.deepEqual(fingerprintDifferences(before.identity,changed.identity),["input: changed src/rooms/source.ts"]);
   const altered={...changed.identity,env:[...changed.identity.env,["VITE_FAKE","digest-only"]]};
   assert.ok(fingerprintDifferences(changed.identity,altered).includes("environment: added VITE_FAKE"));
  }finally{await server.close();}
 }finally{
  if(old===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=old;
  if(oldUser===undefined)delete process.env.VITE_USER_NODE_ENV;else process.env.VITE_USER_NODE_ENV=oldUser;
 }
});
