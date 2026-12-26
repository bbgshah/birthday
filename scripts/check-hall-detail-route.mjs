import { spawn } from "node:child_process";
import { mkdtemp,rm,writeFile,mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";

const profile=await mkdtemp(join(tmpdir(),"birthday-hall-detail-route-"));
let finish,fail,browser,timeout;
const completed=new Promise((resolve,reject)=>{finish=resolve;fail=reject;});
const server=await createServer({
 cacheDir:join(profile,"vite-cache"),server:{host:"127.0.0.1",port:0,hmr:false},
 plugins:[{name:"birthday-hall-detail-route",configureServer(vite){
  vite.middlewares.use("/__hall_detail_route/result",(request,response)=>{
   const chunks=[];
   request.on("data",chunk=>chunks.push(chunk));
   request.on("end",()=>{
    response.end();
    try{const result=JSON.parse(Buffer.concat(chunks).toString());result.error?fail(new Error(result.error)):finish(result);}
    catch(error){fail(error);}
   });
  });
  vite.middlewares.use("/__hall_detail_route",(_request,response)=>{
   response.setHeader("Content-Type","text/html");
   response.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hall detail route check</title><script type="module">
    let result;
    try{const {checkHallDetailRoute}=await import("/scripts/check-hall-detail-route.ts");result=await checkHallDetailRoute();}
    catch(error){result={error:error.stack||String(error)};}
    await fetch("/__hall_detail_route/result",{method:"POST",body:JSON.stringify(result)});
   </script>`);
  });
 }}],
});
try{
 await server.listen();
 const {port}=server.httpServer.address();
 const args=["--headless","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader",`--user-data-dir=${profile}`,`http://127.0.0.1:${port}/__hall_detail_route`];
 if(process.argv.includes("--mobile"))args.unshift("--user-agent=Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36");
 if(process.env.BIRTHDAY_CHROME_NO_SANDBOX==="1")args.unshift("--no-sandbox");
 browser=spawn(process.env.BIRTHDAY_CHROME||"chromium",args,{stdio:["ignore","ignore","pipe"]});
 let tail="";browser.stderr.setEncoding("utf8");browser.stderr.on("data",line=>{tail=(tail+line).slice(-4000);});
 browser.once("error",fail);browser.once("exit",code=>fail(new Error("Chromium exited "+code+": "+tail)));
 timeout=setTimeout(()=>fail(new Error("Hall detail route check timed out")),180000);
 const result=await completed;
 const folder=process.env.BIRTHDAY_HALL_ROUTE_CHARTS;
 if(folder)await mkdir(folder,{recursive:true});
 for(const view of result){if(folder)await writeFile(join(folder,view.id+".png"),Buffer.from(view.image.split(",")[1],"base64"));delete view.image;}
 console.log("Actual hall detail route:",JSON.stringify(result));
}finally{
 clearTimeout(timeout);
 if(browser?.pid&&browser.exitCode===null){const exited=new Promise(resolve=>browser.once("exit",resolve));browser.kill();await exited;}
 await server.close();await rm(profile,{recursive:true,force:true});
}
