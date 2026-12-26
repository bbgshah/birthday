import { spawn,execFileSync } from "node:child_process";
import { mkdtemp,rm,writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";

const profile=await mkdtemp(join(tmpdir(),"birthday-hall-light-view-check-"));
let finish,fail,browser,timeout;
const before=process.argv.includes("--before"),studio=process.argv.includes("--studio");
const oldProbe=before?execFileSync("git",["show","HEAD:src/assets/mansion-lighting.bin"],{maxBuffer:8*1024*1024}):null;
const completed=new Promise((resolve,reject)=>{finish=resolve;fail=reject;});
const server=await createServer({
 server:{host:"127.0.0.1",port:0,hmr:false},
 plugins:[{name:"birthday-hall-light-view-check",configureServer(vite){
  vite.middlewares.use("/__old_hall_probe",(_request,response)=>{
    if(!oldProbe){response.statusCode=404;response.end();return;}
    response.setHeader("Content-Type","application/octet-stream");response.end(oldProbe);
  });
  vite.middlewares.use("/__hall_light_view/result",(request,response)=>{
   const chunks=[];
   request.on("data",chunk=>chunks.push(chunk));
   request.on("end",()=>{
    response.end();
    try{const result=JSON.parse(Buffer.concat(chunks).toString());result.error?fail(new Error(result.error)):finish(result);}
    catch(error){fail(error);}
   });
  });
  vite.middlewares.use("/__hall_light_view",(_request,response)=>{
   response.setHeader("Content-Type","text/html");
   response.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hall light view check</title><script type="module">
    if(${before}){const original=window.fetch.bind(window);window.fetch=(input,options)=>typeof input==="string"&&input.includes("mansion-lighting.bin")?original("/__old_hall_probe",options):original(input,options);}
    let result;
    try{const {checkHallLightView}=await import("/scripts/check-hall-light-view.ts");result=await checkHallLightView(${studio});}
    catch(error){result={error:error.stack||String(error)};}
    await fetch("/__hall_light_view/result",{method:"POST",body:JSON.stringify(result)});
   </script>`);
  });
 }}],
});
try{
 await server.listen();
 const {port}=server.httpServer.address();
 const args=["--headless","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader",`--user-data-dir=${profile}`,`http://127.0.0.1:${port}/__hall_light_view`];
 if(process.env.BIRTHDAY_CHROME_NO_SANDBOX==="1")args.unshift("--no-sandbox");
 browser=spawn(process.env.BIRTHDAY_CHROME||"chromium",args,{stdio:["ignore","ignore","pipe"]});
 let tail="";browser.stderr.setEncoding("utf8");browser.stderr.on("data",line=>{tail=(tail+line).slice(-4000);});
 browser.once("error",fail);browser.once("exit",code=>fail(new Error("Chromium exited "+code+": "+tail)));
 timeout=setTimeout(()=>fail(new Error("Hall light view check timed out")),180000);
 const result=await completed;
 if(process.env.BIRTHDAY_HALL_CHART&&result.image)await writeFile(process.env.BIRTHDAY_HALL_CHART,Buffer.from(result.image.split(",")[1],"base64"));
 delete result.image;console.log("Actual hall lighting visual check:",JSON.stringify(result));
}finally{
 clearTimeout(timeout);
 if(browser?.pid&&browser.exitCode===null){const exited=new Promise(resolve=>browser.once("exit",resolve));browser.kill();await exited;}
 await server.close();await rm(profile,{recursive:true,force:true});
}
