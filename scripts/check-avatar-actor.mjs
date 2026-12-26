import {spawn} from "node:child_process";
import {mkdtemp,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createServer} from "vite";
const profile=await mkdtemp(join(tmpdir(),"birthday-avatar-actor-"));
let finish,fail,browser,timer;
const complete=new Promise((resolve,reject)=>{finish=resolve;fail=reject;});
const server=await createServer({
 cacheDir:join(profile,"vite-cache"),server:{host:"127.0.0.1",port:0,hmr:false},
 plugins:[{name:"birthday-native-avatar-actor",configureServer(vite){
  vite.middlewares.use("/__avatar_actor/result",(req,res)=>{
   const chunks=[];req.on("data",c=>chunks.push(c));req.on("end",()=>{
    res.end();try{const v=JSON.parse(Buffer.concat(chunks).toString());v.error?fail(Error(v.error)):finish(v);}catch(e){fail(e);}
   });
  });
  vite.middlewares.use("/__avatar_actor",(_req,res)=>{
   res.setHeader("Content-Type","text/html");
   res.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Native avatar actor check</title><script type="module">
   let result;try{const {checkAvatarActor}=await import("/scripts/check-avatar-actor.ts");result=await checkAvatarActor();}catch(e){result={error:e.stack||String(e)};}
   await fetch("/__avatar_actor/result",{method:"POST",body:JSON.stringify(result)});
   </script>`);
  });
 }}],
});
try{
 await server.listen();const {port}=server.httpServer.address();
 const args=["--headless","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader",`--user-data-dir=${profile}`,`http://127.0.0.1:${port}/__avatar_actor`];
 if(process.argv.includes("--mobile"))args.unshift("--user-agent=Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36");
 if(process.env.BIRTHDAY_CHROME_NO_SANDBOX==="1")args.unshift("--no-sandbox");
 browser=spawn(process.env.BIRTHDAY_CHROME||"chromium",args,{stdio:["ignore","ignore","pipe"]});
 let tail="";browser.stderr.setEncoding("utf8");browser.stderr.on("data",line=>{tail=(tail+line).slice(-5000);});
 browser.once("error",fail);browser.once("exit",code=>fail(Error("Chromium exited "+code+": "+tail)));
 timer=setTimeout(()=>fail(Error("Native avatar actor check timed out")),150000);
 console.log("Actual native avatar actor WebGL/JPEG regression:",JSON.stringify(await complete));
}finally{
 clearTimeout(timer);
 if(browser?.pid&&browser.exitCode===null){const exit=new Promise(resolve=>browser.once("exit",resolve));browser.kill();await exit;}
 await server.close();await rm(profile,{recursive:true,force:true});
}
