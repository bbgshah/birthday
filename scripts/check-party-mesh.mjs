import {spawn} from "node:child_process";
import {mkdtemp,rm,readFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {createServer} from "vite";
import {instrumentPartySource} from "./party-mesh-adapter.mjs";

const profile=await mkdtemp(join(tmpdir(),"birthday-party-mesh-check-"));
let finish,fail,browser,timer;
const completed=new Promise((resolve,reject)=>{finish=resolve;fail=reject;});
const clientHtml=`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Isolated party fixture</title>
<style>
#ph{display:none}#ph.on{display:block}#phdev,#phscr{width:393px;height:846px;background:#304457;position:relative;color:#fff;overflow:hidden}
#phscr .fixture-public{position:absolute;top:80px;left:25px;width:343px;height:145px;background:#237269;padding:8px}
#phpc,#pho-toast,#phisl .mt{position:absolute;left:15px;top:280px;width:240px;height:48px;background:#ff0000;color:#000}
#pho-toast{top:350px}#phisl .mt{top:420px}#phscr input{position:absolute;top:490px;left:15px}
</style>
<dialog class="party-dialog"><span data-party-name></span><span data-party-status></span></dialog><div id="party-notices"></div><div id="win" data-s="dsk"><button type="button">Fixture PC control</button></div>
<div id="ph"><div id="phdev"><div id="phscr" class="os"><div id="phos"><div class="fixture-public">PUBLIC SCREEN</div></div>
<div id="phlk"><div id="phtime">10:42</div></div><div id="phpc">PRIVATE PIN</div><div id="pho-toast">PRIVATE TOAST</div>
<div id="phisl"><div class="mt">PRIVATE MEDIA TITLE</div></div><input value="PRIVATE TYPED VALUE"></div></div></div>
<script type="module">
try{await import("/scripts/check-party-mesh-client.ts");}
catch(e){parent.__partyClientReady(new URLSearchParams(location.search).get("id"),e.stack||String(e));}
</script>`;
const server=await createServer({
 cacheDir:"/tmp/birthday-party-mesh-vite-cache",server:{host:"127.0.0.1",port:0,hmr:false},
 plugins:[{name:"birthday-native-party-fixture",enforce:"pre",
  async load(id){
   if(id.split("?")[0].replaceAll("\\","/").endsWith("/src/net.ts")&&new URLSearchParams(id.split("?")[1]??"").has("party-harness")){
    const filename=id.split("?")[0],source=await readFile(filename,"utf8");
    return instrumentPartySource(source);
   }
  },
  configureServer(vite){
   vite.middlewares.use("/__party_mesh_check/result",(request,response)=>{
    const chunks=[];request.on("data",chunk=>chunks.push(chunk));request.on("end",()=>{
     response.end();try{const value=JSON.parse(Buffer.concat(chunks).toString());value.error?fail(new Error(value.error)):finish(value);}catch(e){fail(e);}
    });
   });
   vite.middlewares.use("/__party_mesh_check/client",(_request,response)=>{
    response.setHeader("Content-Type","text/html");response.end(clientHtml);
   });
   vite.middlewares.use("/__party_mesh_check",(_request,response)=>{
    response.setHeader("Content-Type","text/html");response.end(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>Native party mesh regression</title><script type="module">
    let result;try{const {checkPartyMesh}=await import("/scripts/check-party-mesh.ts");result=await checkPartyMesh();}
    catch(e){result={error:e.stack||String(e)};}
    await fetch("/__party_mesh_check/result",{method:"POST",body:JSON.stringify(result)});
    </script>`);
   });
  }
 }],
});
try{
 await server.listen();const {port}=server.httpServer.address();
 const args=["--headless","--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader",`--user-data-dir=${profile}`,`http://127.0.0.1:${port}/__party_mesh_check`];
 if(process.env.BIRTHDAY_CHROME_NO_SANDBOX==="1")args.unshift("--no-sandbox");
 if(process.argv.includes("--mobile"))args.unshift("--user-agent=Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36");
 browser=spawn(process.env.BIRTHDAY_CHROME||"chromium",args,{stdio:["ignore","ignore","pipe"]});
 let tail="";browser.stderr.setEncoding("utf8");browser.stderr.on("data",line=>{tail=(tail+line).slice(-6000);});
 browser.once("error",fail);browser.once("exit",code=>fail(new Error("Chromium exited "+code+": "+tail)));
 timer=setTimeout(()=>fail(Error("Native three-context party test timed out")),240000);
 console.log("Native party mesh regression:",JSON.stringify(await completed));
}finally{
 clearTimeout(timer);
 if(browser?.pid&&browser.exitCode===null){const exited=new Promise(resolve=>browser.once("exit",resolve));browser.kill();await exited;}
 await server.close();await rm(profile,{recursive:true,force:true});
}
