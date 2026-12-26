import { spawn } from "node:child_process";
import { mkdtemp,rm,writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";

const profile=await mkdtemp(join(tmpdir(),"birthday-gallery-material-view-check-"));
let finish,fail,browser,timeout;
const completed=new Promise((resolve,reject)=>{finish=resolve;fail=reject;});
const server=await createServer({
 server:{host:"127.0.0.1",port:0,hmr:false},
 plugins:[{name:"birthday-gallery-material-view-check",configureServer(vite){
  vite.middlewares.use("/__gallery_material_view/result",(request,response)=>{
   const chunks=[];
   request.on("data",chunk=>chunks.push(chunk));
   request.on("end",()=>{
    response.end();
    try{const result=JSON.parse(Buffer.concat(chunks).toString());result.error?fail(new Error(result.error)):finish(result);}
    catch(error){fail(error);}
   });
  });
  vite.middlewares.use("/__gallery_material_view",(_request,response)=>{
   response.setHeader("Content-Type","text/html");
   response.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Gallery finishes check</title><script type="module">
    let result;
    try{const {checkGalleryMaterialView}=await import("/scripts/check-gallery-material-view.ts");result=await checkGalleryMaterialView();}
    catch(error){result={error:error.stack||String(error)};}
    await fetch("/__gallery_material_view/result",{method:"POST",body:JSON.stringify(result)});
   </script>`);
  });
 }}],
});
try{
 await server.listen();
 const {port}=server.httpServer.address();
 const args=["--headless","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader",`--user-data-dir=${profile}`,`http://127.0.0.1:${port}/__gallery_material_view`];
 if(process.argv.includes("--mobile"))args.unshift("--user-agent=Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36");
 if(process.env.BIRTHDAY_CHROME_NO_SANDBOX==="1")args.unshift("--no-sandbox");
 browser=spawn(process.env.BIRTHDAY_CHROME||"chromium",args,{stdio:["ignore","ignore","pipe"]});
 let tail="";browser.stderr.setEncoding("utf8");browser.stderr.on("data",line=>{tail=(tail+line).slice(-4000);});
 browser.once("error",fail);browser.once("exit",code=>fail(new Error("Chromium exited "+code+": "+tail)));
 timeout=setTimeout(()=>fail(new Error("Gallery finishes check timed out")),180000);
 const result=await completed;
 for(const [name,chart] of Object.entries(result.chart)){
  if(process.env.BIRTHDAY_GALLERY_CHART&&chart.image){
    const file=name==="rails"?process.env.BIRTHDAY_GALLERY_CHART:process.env.BIRTHDAY_GALLERY_CHART.replace(/\.png$/, "")+"-"+name+".png";
    await writeFile(file,Buffer.from(chart.image.split(",")[1],"base64"));
  }
  delete chart.image;
 }
 console.log("Actual gallery material and equipment view:",JSON.stringify(result));
}finally{
 clearTimeout(timeout);
 if(browser?.pid&&browser.exitCode===null){const exited=new Promise(resolve=>browser.once("exit",resolve));browser.kill();await exited;}
 await server.close();await rm(profile,{recursive:true,force:true});
}
