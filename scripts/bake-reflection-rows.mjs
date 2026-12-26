// Targeted capture for completed room/fixture/material work. The main
// bake still supports all rows; this command preserves all other exact
// images and reconstructs the combined atlas from the separate rows.
import {spawn} from "node:child_process";
import {mkdtemp,rm,readFile,writeFile,rename} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createServer} from "vite";
import {decodeReflectionPng,optimizeReflectionPng} from "./png-optimize.mjs";
import {assembleReflectionAtlas} from "./reflection-atlas.mjs";

const selected=process.argv.slice(2).flatMap(x=>x.split(",")).filter(Boolean);
if(!selected.length||selected.length!==new Set(selected).size||selected.some(s=>!/^[a-z0-9-]+$/.test(s)))throw Error("Usage: node scripts/bake-reflection-rows.mjs campus,arcade,garden");
const profile=await mkdtemp(join(tmpdir(),"birthday-selective-reflections-"));
let finish,fail,browser,timer;
const done=new Promise((res,rej)=>{finish=res;fail=rej;});
const server=await createServer({server:{host:"127.0.0.1",port:0,hmr:false},plugins:[{
 name:"birthday-reflection-row-bake",configureServer(vite){
  vite.middlewares.use("/__reflection_rows/result",(req,res)=>{
   const chunks=[];req.on("data",c=>chunks.push(c));req.on("end",()=>{res.end();try{const r=JSON.parse(Buffer.concat(chunks).toString());r.error?fail(Error(r.error)):finish(r);}catch(e){fail(e);}});
  });
  vite.middlewares.use("/__reflection_rows",(_req,res)=>{
   res.setHeader("Content-Type","text/html");
   res.end(`<!doctype html><title>Selected cubemap capture</title><script type="module">
    let result;
    try{const {bakeReflections}=await import("/scripts/bake-reflections.ts");result=bakeReflections(${JSON.stringify(selected)});}
    catch(e){result={error:e.stack||String(e)};}
    await fetch("/__reflection_rows/result",{method:"POST",body:JSON.stringify(result)});
   </script>`);
  });
 }
}]});
try{
 await server.listen();
 const args=["--headless","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader",`--user-data-dir=${profile}`,`http://127.0.0.1:${server.httpServer.address().port}/__reflection_rows`];
 if(process.env.BIRTHDAY_CHROME_NO_SANDBOX==="1")args.unshift("--no-sandbox");
 browser=spawn(process.env.BIRTHDAY_CHROME||"chromium",args,{stdio:["ignore","ignore","pipe"]});
 let tail="";browser.stderr.setEncoding("utf8");browser.stderr.on("data",s=>tail=(tail+s).slice(-4000));browser.once("error",fail);browser.once("exit",code=>fail(Error("Chromium exited "+code+": "+tail)));
 timer=setTimeout(()=>fail(Error("Selective reflection bake timed out")),600000);
 const result=await done;if(!Array.isArray(result.compactNames)||!result.high||!result.compactRows)throw Error("Invalid capture result");
 const updated=new Map();
 function add(room,tier,img){
  if(!selected.includes(room))throw Error("Unrequested reflection "+room);
  const data=optimizeReflectionPng(Buffer.from(img,"base64")),decoded=decodeReflectionPng(data),face=tier==="compact"?128:256;
  if(decoded.width!==6*face||decoded.height!==face||!decoded.rgba.subarray(0,decoded.rgba.length).some((v,i)=>i%4!==3&&v>0))throw Error("Invalid "+tier+" row for "+room);
  updated.set(`src/assets/mansion-reflections-${room}-${tier}.png`,data);
 }
 for(const [room,img] of Object.entries(result.high))add(room,"hd",img);
 for(const [room,img] of Object.entries(result.compactRows))add(room,"compact",img);
 for(const room of selected){
  if(!updated.has(`src/assets/mansion-reflections-${room}-hd.png`))throw Error("No HD capture for "+room);
  if(result.compactNames.includes(room)&&!updated.has(`src/assets/mansion-reflections-${room}-compact.png`))throw Error("No compact capture for "+room);
 }
 const rows=await Promise.all(result.compactNames.map(room=>{
  const p=`src/assets/mansion-reflections-${room}-compact.png`;
  return updated.get(p)??readFile(p);
 }));
 const atlas=assembleReflectionAtlas(rows);
 updated.set("src/assets/mansion-reflections.png",atlas);
 // Complete all validation before replacing any outputs.
 for(const [p,data] of updated){const temp=p+".partial";await writeFile(temp,data);await rename(temp,p);}
 console.log("Captured",selected,"; preserved other rows; compact atlas",atlas.length,"bytes,",result.compactNames.length,"rows");
}finally{
 clearTimeout(timer);if(browser?.pid&&browser.exitCode===null){const exited=new Promise(res=>browser.once("exit",res));browser.kill();await exited;}await server.close();await rm(profile,{recursive:true,force:true});
}
