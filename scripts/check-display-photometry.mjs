import { spawn } from "node:child_process";
import { mkdtemp,rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";

const profile=await mkdtemp(join(tmpdir(),"birthday-photometry-check-"));
let finish,fail,browser,timeout;
const completed=new Promise((resolve,reject)=>{finish=resolve;fail=reject;});
const server=await createServer({
 cacheDir:join(profile,"vite-cache"),
 server:{host:"127.0.0.1",port:0,hmr:false},
 plugins:[{name:"birthday-display-photometry-check",configureServer(vite){
  vite.middlewares.use("/__photometry_check/result",(request,response)=>{
   const chunks=[];
   request.on("data",chunk=>chunks.push(chunk));
   request.on("end",()=>{
    response.end();
    try{const result=JSON.parse(Buffer.concat(chunks).toString());result.error?fail(new Error(result.error)):finish(result);}
    catch(error){fail(error);}
   });
  });
  vite.middlewares.use("/__photometry_check",(_request,response)=>{
   response.setHeader("Content-Type","text/html");
   response.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Display photometry check</title><script type="module">
    let result;
    try{const {checkDisplayPhotometry}=await import("/scripts/check-display-photometry.ts");result=await checkDisplayPhotometry();}
    catch(error){result={error:error.stack||String(error)};}
    await fetch("/__photometry_check/result",{method:"POST",body:JSON.stringify(result)});
   </script>`);
  });
 }}],
});
try{
 await server.listen();
 const {port}=server.httpServer.address();
 const flags=new URLSearchParams();if(process.env.BIRTHDAY_PHOTOMETRY_NATIVE==="1")flags.set("native","1");if(process.env.BIRTHDAY_PHOTOMETRY_MOBILE==="1")flags.set("mobile","1");
 const args=["--headless","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader",`--user-data-dir=${profile}`,`http://127.0.0.1:${port}/__photometry_check?${flags}`];
 if(process.env.BIRTHDAY_CHROME_NO_SANDBOX==="1")args.unshift("--no-sandbox");
 browser=spawn(process.env.BIRTHDAY_CHROME||"chromium",args,{stdio:["ignore","ignore","pipe"]});
 let tail="";browser.stderr.setEncoding("utf8");browser.stderr.on("data",line=>{tail=(tail+line).slice(-4000);});
 browser.once("error",fail);browser.once("exit",code=>fail(new Error("Chromium exited "+code+": "+tail)));
 timeout=setTimeout(()=>fail(new Error("Display photometry check timed out")),120000);
 console.log("Actual display photometry check:",JSON.stringify(await completed));
}finally{
 clearTimeout(timeout);
 if(browser?.pid&&browser.exitCode===null){const exited=new Promise(resolve=>browser.once("exit",resolve));browser.kill();await exited;}
 await server.close();await rm(profile,{recursive:true,force:true});
}
