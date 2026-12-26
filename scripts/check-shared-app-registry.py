"""Mount every lazy shared Phone/TV application against an offline fixture.

Requires an existing loopback Vite instance and Python Playwright. All API
requests are stubbed and remote image/iframe requests blocked: verifies
local registration, lazy imports, mount and cleanup, not external services.
"""
import json,os
from playwright.sync_api import sync_playwright
from world_regression_tools import local_origin

url=local_origin(os.getenv("BIRTHDAY_TEST_URL","http://127.0.0.1:4296"))
with sync_playwright() as p:
    executable=os.getenv("BIRTHDAY_CHROME")
    browser=p.chromium.launch(headless=True,args=["--no-sandbox","--disable-background-networking"],
        **({"executable_path":executable} if executable else {}))
    context=browser.new_context(viewport={"width":800,"height":600},timezone_id="UTC")
    blank=url+"/__verify_shared_app_registry"
    def route(req):
        if req.request.url==blank:
            req.fulfill(status=200,content_type="text/html",body="<!doctype html><title>Offline registry verification</title><main></main>")
        elif req.request.url.startswith(url+"/") or req.request.url.startswith(("blob:","data:")):req.continue_()
        else:req.abort()
    context.route("**/*",route)
    page=context.new_page();errors=[]
    page.on("pageerror",lambda _:errors.append("uncaught-app-error"))
    page.goto(blank)
    result=page.evaluate("""async()=>{
      const {sharedApps,sharedTVApp}=await import('/src/tvos/shared-apps.ts');
      const ctx={
       doc:document,win:window,$:selector=>document.querySelector(selector),
       get:selector=>document.querySelector(selector),getFrom:(root,selector)=>root.querySelector(selector),
       esc:value=>{const node=document.createElement('span');node.textContent=String(value);return node.innerHTML},
       on:(root,selector,action)=>root.addEventListener('click',event=>{const target=event.target.closest(selector);if(target)action(target)}),
       bindSearch:(root,search)=>root.querySelector('form')?.addEventListener('submit',event=>{event.preventDefault();search(root.querySelector('input')?.value??'')}),
       jget:async()=>{throw Error('offline fixture')}
      };
      const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),results=[];
      for(const [id,entry] of Object.entries(sharedApps)){
       const body=document.createElement('section');document.querySelector('main').append(body);
       let dispose;
       try{
        const app=sharedTVApp(entry,ctx);
        if(!app.n||!app.bg||!app.ic)throw Error('missing metadata');
        dispose=app.run(body);
        await entry.load(); // exact lazy entry must resolve
        for(let i=0;i<30&&body.textContent==='Loading…';i++)await wait(40);
        if(body.textContent==='Loading…'||body.textContent==='Couldn’t open this app.'||!body.childNodes.length)throw Error('mount failed');
        dispose?.();dispose=undefined;body.remove();
        // An early close during an already cached lazy import must not
        // resurrect the closed application's UI.
        const closed=document.createElement('section');
        const cancel=app.run(closed);cancel?.();await entry.load();await wait(40);
        if(closed.textContent!=='Loading…')throw Error('late mount after close');
        results.push({id,pass:true});
       }catch{results.push({id,pass:false})}
       finally{dispose?.();body.remove()}
      }
      await wait(100);
      return results;
    }""")
    print(json.dumps({"apps":result,"errors":errors},indent=2))
    assert result and all(app["pass"] for app in result) and not errors
    browser.close()
