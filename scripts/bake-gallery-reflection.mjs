// Bake the gallery cubemap without recalculating the estate. Material changes
// reuse the shipped vertex streams; --geometry rebuilds the two gallery LOD
// streams and reflection together, preserving every mansion probe byte.
import {spawn} from "node:child_process";
import {mkdtemp,rm,readFile,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {gunzipSync,gzipSync} from "node:zlib";
import {createServer} from "vite";
import {optimizeReflectionPng} from "./png-optimize.mjs";

const rebuild=process.argv.includes("--geometry");
const raw=gunzipSync(await readFile("src/assets/mansion-lighting.bin"));
const n=raw.readUInt32LE(0);
if(!n||4+n>raw.length)throw Error("Invalid lighting header");
const layers=JSON.parse(raw.subarray(4,4+n).toString());
if(!Array.isArray(layers)||layers.some(l=>!Number.isSafeInteger(l.bytes)||l.bytes<0))throw Error("Invalid lighting volume lengths");
const start=layers.reduce((offset,layer)=>offset+layer.bytes,4+n);
if(start>=raw.length)throw Error("Missing gallery lighting stream");
const galleryData=raw.subarray(start);
const profile=await mkdtemp(join(tmpdir(),"gallery-reflection-bake-"));
let finish,fail,browser,timeout;
const completed=new Promise((resolve,reject)=>{finish=resolve;fail=reject;});
const server=await createServer({
 server:{host:"127.0.0.1",port:0,hmr:false},
 plugins:[{name:"gallery-reflection-bake",configureServer(vite){
  vite.middlewares.use("/__gallery_reflection/data",(_request,response)=>{
   response.setHeader("Content-Type","application/octet-stream");response.end(galleryData);
  });
  vite.middlewares.use("/__gallery_reflection/result",(request,response)=>{
   const chunks=[];request.on("data",chunk=>chunks.push(chunk));request.on("end",()=>{
    response.end();
    try{const result=JSON.parse(Buffer.concat(chunks).toString());result.error?fail(new Error(result.error)):finish(result);}catch(error){fail(error);}
   });
  });
  vite.middlewares.use("/__gallery_reflection",(_request,response)=>{
   response.setHeader("Content-Type","text/html");
   response.end(`<!doctype html><title>Gallery reflection bake</title><script type="module">
     let result;
     try{
       const {bakePlant}=await import("/scripts/bake-plant.ts");
       let data;
       if(${rebuild}){
         const {bakeGallery}=await import("/scripts/bake-gallery.ts");
         data=bakeGallery();
       }else{
         const response=await fetch("/__gallery_reflection/data");if(!response.ok)throw Error("Gallery lighting unavailable");
         data=new Uint8Array(await response.arrayBuffer());
       }
       const chunks=[];if(${rebuild})for(let i=0;i<data.length;i+=0x8000)chunks.push(String.fromCharCode(...data.subarray(i,i+0x8000)));
       result={plant:await bakePlant(data),gallery:${rebuild}?btoa(chunks.join("")):null};
     }catch(error){result={error:error.stack||String(error)};}
     await fetch("/__gallery_reflection/result",{method:"POST",body:JSON.stringify(result)});
   </script>`);
  });
 }}],
});
try{
 await server.listen();const {port}=server.httpServer.address();
 const args=["--headless","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader",`--user-data-dir=${profile}`,`http://127.0.0.1:${port}/__gallery_reflection`];
 if(process.env.BIRTHDAY_CHROME_NO_SANDBOX==="1")args.unshift("--no-sandbox");
 browser=spawn(process.env.BIRTHDAY_CHROME||"chromium",args,{stdio:["ignore","ignore","pipe"]});
 let tail="";browser.stderr.setEncoding("utf8");browser.stderr.on("data",line=>{tail=(tail+line).slice(-4000);});
 browser.once("error",fail);browser.once("exit",code=>fail(new Error("Chromium exited "+code+": "+tail)));
 timeout=setTimeout(()=>fail(new Error("Gallery reflection bake timed out")),rebuild?300000:120000);
 const result=await completed;
 const png=Buffer.from(result.plant,"base64");
 if(png.length<24||png.readUInt32BE(16)!==768||png.readUInt32BE(20)!==128)throw Error("Invalid gallery cubemap");
 const optimized=optimizeReflectionPng(png);
 if(rebuild){
   const next=Buffer.from(result.gallery,"base64");
   if(next.length<12||next.readUInt32LE(4)+next.readUInt32LE(8)+12!==next.length)throw Error("Invalid gallery streams");
   await writeFile("src/assets/mansion-lighting.bin",gzipSync(Buffer.concat([raw.subarray(0,start),next]),{level:9}));
   console.log(`Rebuilt ${next.length} gallery bytes; preserved ${start} estate probe bytes`);
 }
 await writeFile("src/assets/gallery-reflection.png",optimized);
 console.log(`Baked gallery reflection: ${optimized.length} bytes`);
}finally{
 clearTimeout(timeout);
 if(browser?.pid&&browser.exitCode===null){const exited=new Promise(resolve=>browser.once("exit",resolve));browser.kill();await exited;}
 await server.close();await rm(profile,{recursive:true,force:true});
}
