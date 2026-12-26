import { spawn } from "node:child_process";
import { mkdtemp,rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";

const profile=await mkdtemp(join(tmpdir(),"birthday-reflection-check-"));
let finish,fail,browser,timeout;
const completed=new Promise((resolve,reject)=>{finish=resolve;fail=reject;});
const counts={};
const server=await createServer({
 server:{host:"127.0.0.1",port:0,hmr:false},
 plugins:[{name:"birthday-reflection-retry-check",configureServer(vite){
  vite.middlewares.use((request,response,next)=>{
   const file=request.url?.match(/\/(mansion-reflections(?:-[\w-]+)?\.png)(?:\?.*)?$/)?.[1];
   if(!file||request.headers["sec-fetch-dest"]!=="image")return next();
   const count=counts[file]=(counts[file]??0)+1;
   const failCount=file==="mansion-reflections-estate-compact.png"?2:file==="mansion-reflections-suite-l2-hd.png"||file==="mansion-reflections-garden-compact.png"?1:0;
   if(count>failCount)return next();
   response.statusCode=503;response.setHeader("Cache-Control","no-store");response.end("simulated failed image");
  });
  vite.middlewares.use("/__reflection_check/result",(request,response)=>{
   const chunks=[];
   request.on("data",chunk=>chunks.push(chunk));
   request.on("end",()=>{
    response.end();
    try{
     const result=JSON.parse(Buffer.concat(chunks).toString());
     result.error?fail(new Error(result.error)):finish(result);
    }catch(error){fail(error);}
   });
  });
  vite.middlewares.use("/__reflection_check",(_request,response)=>{
   response.setHeader("Content-Type","text/html");
   response.end(`<!doctype html><title>Reflection retry test</title><script type="module">
    let result;
    try{
     const {bakedReflection,whenBakedReflectionsReady,requestHighReflection}=await import("/src/rooms/mansion/baked-reflections.ts");
     const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
     const resolution=room=>bakedReflection(room).userData.reflectionResolution;
     const check=(condition,message)=>{if(!condition)throw Error(message);};
     await whenBakedReflectionsReady();
     check(resolution("estate")===1,"Neutral fallback missing");
     requestHighReflection("estate");
     requestHighReflection("suite-l2");
     resolution("garden");
     const deadline=performance.now()+22000;
     while(resolution("estate")!==256&&performance.now()<deadline)await sleep(50);
     check(resolution("estate")===256,"An HD room should recover independently of a failed compact row");
     check(bakedReflection("suite-l2")===bakedReflection("upper"),"Failed HD room must retain its compact parent");
     while(performance.now()<deadline){
       check(resolution("estate")===256,"Compact retry downgraded a loaded HD map");
       requestHighReflection("estate");
       requestHighReflection("suite-l2");
       if(resolution("suite-l2")===256&&resolution("upper")===128&&resolution("garden")===128)break;
       await sleep(50);
     }
     check(resolution("suite-l2")===256,"Suite HD did not retry");
     check(resolution("upper")===128,"Compact parent did not load independently");
     check(resolution("garden")===128,"Failed garden compact row did not retry");
     check(resolution("estate")===256,"HD capture was overwritten");
     Object.defineProperty(navigator,"userAgent",{value:"Android Mobile",configurable:true});
     for(let i=0;i<20;i++)requestHighReflection("wellness");
     const mobileEnd=performance.now()+10000;
     while(resolution("wellness")!==128&&performance.now()<mobileEnd)await sleep(50);
     check(resolution("wellness")===128,"Mobile compact row did not load");
     // Merely retaining placeholder handles must not request unvisited rooms.
     const cinema=bakedReflection("cinema",false),studio=bakedReflection("studio",false),library=bakedReflection("library",false);
     check(cinema.userData.reflectionResolution===1&&studio.userData.reflectionResolution===1&&library.userData.reflectionResolution===1,"Unvisited room was eagerly decoded");
     result={estate:resolution("estate"),suite:resolution("suite-l2"),upper:resolution("upper"),garden:resolution("garden"),mobile:resolution("wellness"),unvisited:cinema.userData.reflectionResolution};
    }catch(error){result={error:error.stack||String(error)};}
    await fetch("/__reflection_check/result",{method:"POST",body:JSON.stringify(result)});
   </script>`);
  });
 }}],
});
try{
 await server.listen();
 const {port}=server.httpServer.address();
 const args=["--headless",`--user-data-dir=${profile}`,`http://127.0.0.1:${port}/__reflection_check`];
 if(process.env.BIRTHDAY_CHROME_NO_SANDBOX==="1")args.unshift("--no-sandbox");
 browser=spawn(process.env.BIRTHDAY_CHROME||"chromium",args,{stdio:["ignore","ignore","pipe"]});
 let tail="";browser.stderr.setEncoding("utf8");browser.stderr.on("data",line=>{tail=(tail+line).slice(-4000);});
 browser.once("error",fail);browser.once("exit",code=>fail(new Error("Chromium exited "+code+": "+tail)));
 timeout=setTimeout(()=>fail(new Error("Reflection check timed out")),60000);
 const result=await completed;
 const estateAttempts=counts["mansion-reflections-estate-compact.png"];
 const expected={"mansion-reflections-estate-compact.png":estateAttempts,"mansion-reflections-estate-hd.png":1,"mansion-reflections-suite-l2-hd.png":2,"mansion-reflections-upper-compact.png":1,"mansion-reflections-garden-compact.png":2,"mansion-reflections-wellness-compact.png":1};
 if(!(estateAttempts>=1&&estateAttempts<=2)||Object.keys(counts).length!==Object.keys(expected).length||Object.entries(expected).some(([key,n])=>counts[key]!==n))throw Error("Unexpected image requests: "+JSON.stringify(counts));
 console.log("Actual browser reflection recovery:",JSON.stringify({result,counts}));
}finally{
 clearTimeout(timeout);
 if(browser?.pid&&browser.exitCode===null){const exited=new Promise(resolve=>browser.once("exit",resolve));browser.kill();await exited;}
 await server.close();await rm(profile,{recursive:true,force:true});
}
