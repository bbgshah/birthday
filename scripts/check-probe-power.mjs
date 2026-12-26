import { spawn } from "node:child_process";
import { mkdtemp,rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";

const profile=await mkdtemp(join(tmpdir(),"birthday-power-check-"));
let finish,fail,browser,timeout;
const completed=new Promise((resolve,reject)=>{finish=resolve;fail=reject;});
const server=await createServer({
 server:{host:"127.0.0.1",port:0,hmr:false},
 plugins:[{name:"birthday-probe-power-check",configureServer(vite){
  vite.middlewares.use("/__power_check/result",(request,response)=>{
   const chunks=[];
   request.on("data",chunk=>chunks.push(chunk));
   request.on("end",()=>{
    response.end();
    try{const result=JSON.parse(Buffer.concat(chunks).toString());result.error?fail(new Error(result.error)):finish(result);}
    catch(error){fail(error);}
   });
  });
  vite.middlewares.use("/__power_check",(_request,response)=>{
   response.setHeader("Content-Type","text/html");
   response.end(`<!doctype html><title>Probe power check</title><script type="module">
    let result;
    try{const {checkProbePower}=await import("/scripts/check-probe-power.ts");result=await checkProbePower();}
    catch(error){result={error:error.stack||String(error)};}
    await fetch("/__power_check/result",{method:"POST",body:JSON.stringify(result)});
   </script>`);
  });
 }}],
});
try{
 await server.listen();
 const {port}=server.httpServer.address();
 const args=["--headless","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader",`--user-data-dir=${profile}`,`http://127.0.0.1:${port}/__power_check`];
 if(process.env.BIRTHDAY_CHROME_NO_SANDBOX==="1")args.unshift("--no-sandbox");
 browser=spawn(process.env.BIRTHDAY_CHROME||"chromium",args,{stdio:["ignore","ignore","pipe"]});
 let tail="";browser.stderr.setEncoding("utf8");browser.stderr.on("data",line=>{tail=(tail+line).slice(-4000);});
 browser.once("error",fail);browser.once("exit",code=>fail(new Error("Chromium exited "+code+": "+tail)));
 timeout=setTimeout(()=>fail(new Error("Probe power check timed out")),90_000);
 console.log("Actual WebGL baked probe circuit check:",JSON.stringify(await completed));
}finally{
 clearTimeout(timeout);
 if(browser?.pid&&browser.exitCode===null){const exited=new Promise(resolve=>browser.once("exit",resolve));browser.kill();await exited;}
 await server.close();await rm(profile,{recursive:true,force:true});
}
