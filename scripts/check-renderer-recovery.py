"""Entry-point regression for real WebGL context loss during open-phone use.

Run against a separately managed Vite instance (BIRTHDAY_TEST_URL, default
http://127.0.0.1:4296), using a local synthetic saved game and no external
network. BIRTHDAY_TEST_GPU=1 instead injects a rejected WebGPU queue fence; that
tests the native recovery path but is NOT a physical GPU device-loss test.
"""
import json, os
from playwright.sync_api import sync_playwright

url = os.getenv("BIRTHDAY_TEST_URL", "http://127.0.0.1:4296")
native = os.getenv("BIRTHDAY_TEST_GPU", "0") == "1"
mobile = os.getenv("BIRTHDAY_TEST_MOBILE", "1") != "0"
with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path=os.getenv("BIRTHDAY_CHROME", "/tmp/chromium"), headless=True,
        args=["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-dev-shm-usage"],
    )
    options = dict(viewport={"width":390,"height":844}, reduced_motion="reduce")
    if mobile:
        options.update(is_mobile=True, has_touch=True, device_scale_factor=2,
                       user_agent="Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36")
    context = browser.new_context(**options)
    context.route("**/*",lambda route: route.continue_() if route.request.url.startswith((url,"blob:","data:")) else route.abort())
    context.add_init_script("""
    const original=window.WebSocket;
    window.WebSocket=class extends original { constructor(u,...a) {
      if(!String(u).startsWith(location.origin.replace('http','ws')))throw new DOMException('isolated test','SecurityError');
      super(u,...a);
    }};
    localStorage.setItem("birthday-party",JSON.stringify({verified:true,name:"@recovery-test"}));
    localStorage.setItem("birthday-save1",JSON.stringify({v:1,avConfigured:true,st:{a:{k:"stereo"},d:{k:"sdr"}},
      room:{version:5,x:18,z:29,floor:0,yaw:0}}));
    localStorage.setItem("birthday-gfx5",JSON.stringify({q:"low",res:"0.75",an:"4",md:0,drs:1,reflections:"baked",fps:"30"}));
    """)
    if not native:
        context.add_init_script("Object.defineProperty(navigator,'gpu',{value:undefined,configurable:true});")
    else:
        context.add_init_script("""
        window.__queueFault=false;
        if(typeof GPUQueue!=="undefined"){
          const fence=GPUQueue.prototype.onSubmittedWorkDone;
          GPUQueue.prototype.onSubmittedWorkDone=function(){
            if(window.__queueFault){window.__queueFault=false;return Promise.reject(new Error("injected queue fence failure"));}
            return fence.call(this);
          };
        }
        """)
    page = context.new_page()
    errors, crashes, console = [], [], []
    page.on("pageerror",lambda error:errors.append(str(error)))
    page.on("crash",lambda _:crashes.append("page crashed"))
    page.on("console",lambda msg:console.append(msg.text) if msg.type in ("error","warning") else None)
    page.goto(url,wait_until="domcontentloaded")
    expected_backend = "webgpu" if native else "webgl2"
    try:
        page.wait_for_function("""backend=>window.Room?.graphicsDiagnostics&&window.PHN&&window.PhoneIntro&&
          document.querySelector('#black')?.style.opacity==='0'&&
          document.querySelector('#gl')?.dataset.renderer===backend""",arg=expected_backend,timeout=240000)
    except Exception:
        try:
            details=page.evaluate("""()=>({hint:document.querySelector('#hint')?.textContent, black:document.querySelector('#black')?.style.opacity,
              startup:document.querySelector('.startup-status')?.textContent,canvas:[...document.querySelectorAll('canvas')].slice(0,12).map(c=>({id:c.id,backend:c.dataset.renderer,width:c.width,height:c.height})),
              room:typeof window.Room,phone:typeof window.PHN,metrics:window.Room?.graphicsDiagnostics?.()})""")
        except Exception as info_error:
            details={"diagnostic_error":str(info_error)}
        print(json.dumps({"startupFailure":details,"pageErrors":errors[-10:],"console":console[-15:],"crashes":crashes},indent=2),flush=True)
        raise
    # The first rendered view may enter recovery immediately on memory
    # pressure. Check the actual connected canvas again rather than
    # assuming a locator from a prior frame can never detach.
    try:
        page.wait_for_function("backend=>document.querySelector('#gl')?.dataset.renderer===backend&&!Room.graphicsDiagnostics().recovering",arg=expected_backend,timeout=90000)
    except Exception:
        print(json.dumps({"canvasRecoveryFailure":page.evaluate("""()=>({hint:document.querySelector('#hint')?.textContent,
          canvas:[...document.querySelectorAll('canvas')].slice(0,12).map(c=>({id:c.id,backend:c.dataset.renderer})),
          metrics:Room.graphicsDiagnostics()})"""),"pageErrors":errors[-10:],"console":console[-15:]},indent=2),flush=True)
        raise
    page.keyboard.press("p")
    page.wait_for_function("PHN.held&&PhoneIntro.active()&&document.querySelector('#phdev').style.visibility==='visible'",timeout=90000)
    snapshot = """()=>({position:Room.camera.position.toArray(),rotation:Room.camera.rotation.toArray().slice(0,3),
      zone:Room.rooms.current(),held:!!PHN.held,active:PhoneIntro.active(),metrics:Room.graphicsDiagnostics()})"""
    before=page.evaluate(snapshot)
    page.evaluate("window.__lostCanvas=document.querySelector('#gl')")
    if native:
        page.evaluate("window.__queueFault=true")
    else:
        page.evaluate("""()=>{const gl=document.querySelector('#gl').getContext('webgl2');
          const extension=gl?.getExtension('WEBGL_lose_context');if(!extension)throw Error('WEBGL_lose_context unavailable');
          extension.loseContext();}""")
    # Orientation changes during recovery must not resurrect the discarded
    # canvas or turn the selected phone app into a second scene renderer.
    page.set_viewport_size({"width":844,"height":390})
    page.wait_for_function("""document.querySelector('#gl')!==window.__lostCanvas&&
      Room.graphicsDiagnostics().restored>=1&&!Room.graphicsDiagnostics().recovering&&
      PHN.held&&PhoneIntro.active()&&document.querySelector('#phdev').style.visibility==='visible'""",timeout=180000)
    after=page.evaluate(snapshot)
    assert after["zone"]==before["zone"] and after["held"] and after["active"], (before,after)
    assert abs(after["position"][0]-before["position"][0])<.005 and abs(after["position"][2]-before["position"][2])<.005,(before,after)
    assert abs(after["position"][1]-before["position"][1])<.08,(before,after)
    assert after["metrics"]["lastReason"]==("queue-failed" if native else "device-lost"),after
    page.keyboard.press("p")
    page.wait_for_function("!PHN.held&&!PhoneIntro.active()&&!PHN.root.visible",timeout=60000)
    page.keyboard.press("p")
    page.wait_for_function("PHN.held&&PhoneIntro.active()",timeout=90000)
    assert not errors and not crashes,(errors,crashes)
    print(json.dumps({"fault":"native queue rejection" if native else "real WebGL context loss",
                      "before":before,"after":after,"errors":errors},indent=2))
    browser.close()
