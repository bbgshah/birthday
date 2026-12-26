// Compile selected fixture circuits, retaining untouched directional and
// gallery bytes. Full architecture changes still require appropriate
// reflection capture rebakes; use this for targeted fixture iterations.
import {spawn} from "node:child_process";
import {mkdtemp,rm,readFile,writeFile,rename} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {gunzipSync,gzipSync} from "node:zlib";
import {createServer} from "vite";
import {parseProbeArchive,replaceProbeLayers,probeStats} from "./probe-archive.mjs";
const archive="src/assets/mansion-lighting.bin";
const selected=process.argv.slice(2).filter(a=>a!=="--dry-run").flatMap(a=>a.split(",")).filter(Boolean);
const dry=process.argv.includes("--dry-run");
const raw=gunzipSync(await readFile(archive)),before=parseProbeArchive(raw);
if(!selected.length||selected.length!==new Set(selected).size||selected.some(l=>!before.volumes.some(v=>v.layout.layer===l)))throw Error("Usage: node scripts/bake-probe-layers.mjs studioCeiling,studioStrip [--dry-run]");
const profile=await mkdtemp(join(tmpdir(),"birthday-layer-bake-"));
let finish,fail,browser,timer;
const done=new Promise((res,rej)=>{finish=res;fail=rej;});
const server=await createServer({server:{host:"127.0.0.1",port:0,hmr:false},plugins:[{
 name:"birthday-selective-bake",configureServer(vite){
  vite.middlewares.use("/__probe_layer/result",(req,res)=>{
   const chunks=[];req.on("data",c=>chunks.push(c));req.on("end",()=>{res.end();try{const r=JSON.parse(Buffer.concat(chunks).toString());r.error?fail(Error(r.error)):finish(r.volumes);}catch(e){fail(e);}});
  });
  vite.middlewares.use("/__probe_layer",(_req,res)=>{
   res.setHeader("Content-Type","text/html");
   res.end(`<!doctype html><title>Selective lighting bake</title><script type="module">
    let result;
    try{
     const {bakeMansionLayers}=await import("/scripts/compile-light-probes.ts");
     const volumes=bakeMansionLayers(${JSON.stringify(selected)});
     result={volumes:volumes.map(({layout,data})=>{const chunks=[];for(let i=0;i<data.length;i+=0x8000)chunks.push(String.fromCharCode(...data.subarray(i,i+0x8000)));return {layout,data:btoa(chunks.join(""))};})};
    }catch(e){result={error:e.stack||String(e)};}
    await fetch("/__probe_layer/result",{method:"POST",body:JSON.stringify(result)});
   </script>`);
  });
 }
}]});
try{
 await server.listen();
 const args=["--headless","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader",`--user-data-dir=${profile}`,`http://127.0.0.1:${server.httpServer.address().port}/__probe_layer`];
 if(process.env.BIRTHDAY_CHROME_NO_SANDBOX==="1")args.unshift("--no-sandbox");
 browser=spawn(process.env.BIRTHDAY_CHROME||"chromium",args,{stdio:["ignore","ignore","pipe"]});
 let tail="";browser.stderr.setEncoding("utf8");browser.stderr.on("data",s=>tail=(tail+s).slice(-4000));
 browser.once("error",fail);browser.once("exit",code=>fail(Error("Chromium exited "+code+": "+tail)));
 timer=setTimeout(()=>fail(Error("Selective probe bake timed out")),300000);
 const result=await done;
 if(!Array.isArray(result)||result.length!==selected.length||selected.some(l=>!result.some(v=>v.layout.layer===l)))throw Error("Compiler returned wrong layers");
 const updates=result.map(v=>({layout:v.layout,data:Buffer.from(v.data,"base64")}));
 const merged=replaceProbeLayers(raw,updates),after=parseProbeArchive(merged);
 if(!before.gallery.equals(after.gallery)||before.volumes.some((v,i)=>!selected.includes(v.layout.layer)&&(!v.data.equals(after.volumes[i].data)||JSON.stringify(v.layout)!==JSON.stringify(after.volumes[i].layout))))throw Error("Unrelated bake byte mismatch");
 if(!dry){const temp=archive+".partial";await writeFile(temp,gzipSync(merged,{level:9}));await rename(temp,archive);}
 console.log(JSON.stringify({dry,layers:selected,unrelatedLayers:before.volumes.length-selected.length,galleryBytes:before.gallery.length,stats:updates.map(probeStats)},null,2));
}finally{
 clearTimeout(timer);
 if(browser?.pid&&browser.exitCode===null){const exited=new Promise(res=>browser.once("exit",res));browser.kill();await exited;}
 await server.close();await rm(profile,{recursive:true,force:true});
}
