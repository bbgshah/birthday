"""Actual game PNG export and local-only photo-camera independence check.

Start a separate loopback Vite instance before running. Use --mobile for
Android input emulation or --map-entry to enter through the real House Map
button after a local synthetic handset unlock. No external network or
personal account/media content is accessed.
"""
import argparse,json,os,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
from world_regression_tools import local_origin

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--url",default=os.getenv("BIRTHDAY_TEST_URL","http://127.0.0.1:4296"))
p.add_argument("--mobile",action="store_true")
p.add_argument("--map-entry",action="store_true")
p.add_argument("--native",action="store_true",help="Require WebGPU rather than WebGL2.")
p.add_argument("--output",type=Path,help="Optional test PNG path; uses temporary storage otherwise.")
args=p.parse_args();url=local_origin(args.url)
with sync_playwright() as p:
    executable=os.getenv("BIRTHDAY_CHROME")
    browser=p.chromium.launch(headless=True,args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader",
      "--disable-background-networking","--disable-dev-shm-usage"],**({"executable_path":executable} if executable else {}))
    opts={"viewport":{"width":760,"height":440},"reduced_motion":"reduce","timezone_id":"UTC","accept_downloads":True}
    if args.mobile:opts.update(viewport={"width":390,"height":844},device_scale_factor=2,is_mobile=True,has_touch=True,
      user_agent="Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36")
    context=browser.new_context(**opts)
    context.route("**/*",lambda route:route.continue_() if route.request.url.startswith((url+"/","blob:","data:")) else route.abort())
    context.add_init_script(f"""
    if(window.top===window){{
      localStorage.setItem('birthday-party',JSON.stringify({{verified:true,name:'@photo-verification'}}));
      localStorage.setItem('birthday-save1',JSON.stringify({{v:1,avConfigured:true,st:{{a:{{k:'stereo'}},d:{{k:'sdr'}}}},
         room:{{version:5,x:18,z:25,floor:0,yaw:0}}}}));
      localStorage.setItem('birthday-gfx5',JSON.stringify({{q:'low',res:'0.75',an:'2',md:0,drs:0,reflections:'baked',fps:'30'}}));
    }}
    const Original=window.WebSocket;
    window.WebSocket=class extends Original{{constructor(u,...a){{if(!String(u).startsWith({json.dumps(url.replace("http","ws",1)+"/")}))throw new DOMException('isolated photo test','SecurityError');super(u,...a)}}}};
    """)
    if not args.native:context.add_init_script("Object.defineProperty(navigator,'gpu',{value:undefined,configurable:true});")
    page=context.new_page();errors=[]
    page.on("pageerror",lambda error:errors.append("uncaught-page-error: "+str(error)))
    page.on("crash",lambda _:errors.append("page-crash"))
    def ready():
        try:
            page.wait_for_function("window.Room?.photo&&window.PHN&&document.querySelector('#gl')?.dataset.renderer&&document.querySelector('#black')?.style.opacity==='0'",timeout=180000)
        except Exception:
            print("Startup diagnostic",page.evaluate("""()=>({ready:!!window.Room?.photo,renderer:document.querySelector('#gl')?.dataset.renderer,status:document.querySelector('.startup-status')?.textContent,notice:document.querySelector('#toast')?.textContent,black:document.querySelector('#black')?.style.opacity})"""),errors,flush=True)
            raise
        assert page.locator("#gl").get_attribute("data-renderer")==("webgpu" if args.native else "webgl2")
    page.goto(url,wait_until="domcontentloaded");ready()
    if args.map_entry:
        page.keyboard.press("p")
        page.wait_for_function("PHN.held&&PhoneIntro.active()",timeout=90000)
        page.evaluate("""()=>{const el=document.querySelector('#pho-hb'),r=el.getBoundingClientRect();
          const x=r.left+r.width/2,y=r.top+r.height/2;
          for(const [type,py] of [['pointerdown',y],['pointermove',y-140],['pointerup',y-140]])
            el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:42,isPrimary:true,pointerType:'touch',button:0,clientX:x,clientY:py}));}""")
        page.wait_for_function("document.querySelector('#phscr').classList.contains('pc')",timeout=30000)
        for digit in "0201":page.locator(f'#phpc [data-d="{digit}"]').click()
        page.wait_for_function("document.querySelector('#phscr').classList.contains('os')",timeout=30000)
        page.locator('.ic[data-id="house-map"]').click()
        page.locator(".map-photo-mode").click(timeout=30000)
    else:page.keyboard.press("F8")
    page.wait_for_function("Room.photo.state().active&&!PHN.held&&!PhoneIntro.active()",timeout=90000)
    original=page.evaluate("({position:Room.camera.position.toArray(),quaternion:Room.camera.quaternion.toArray(),zone:Room.rooms.current(),party:Room.partyPose()})")
    initial=page.evaluate("Room.photo.state().pose")
    page.keyboard.down("w")
    try:
        page.wait_for_function("start=>Math.hypot(Room.photo.state().pose.x-start.x,Room.photo.state().pose.z-start.z)>.2",arg=initial,timeout=90000)
    finally:page.keyboard.up("w")
    page.locator("#photo-focal").select_option("50")
    page.locator("#photo-exposure").evaluate("(input)=>{input.value='1';input.dispatchEvent(new Event('input',{bubbles:true}));}")
    page.wait_for_function("Room.photo.state().pose.focal===50&&Room.photo.state().pose.exposure===1",timeout=30000)
    during=page.evaluate("({position:Room.camera.position.toArray(),quaternion:Room.camera.quaternion.toArray(),zone:Room.rooms.current(),party:Room.partyPose()})")
    assert original["zone"]==during["zone"] and all(original["party"].get(k)==during["party"].get(k) for k in ("seated","seat")),(original,during)
    assert max(abs(a-b) for a,b in zip(original["position"],during["position"]))<.01,(original,during)
    assert max(abs(a-b) for a,b in zip(original["quaternion"],during["quaternion"]))<.001,(original,during)
    page.locator("#photo-bookmark").click()
    bookmark=page.evaluate("""()=>{const p=Room.photo.state().pose,v=JSON.parse(localStorage.getItem('birthday-exploration-v1')).views[0];return {p,v}}""")
    for axis in ("x","y","z","yaw","pitch"):
        assert abs(bookmark["p"][axis]-bookmark["v"][axis])<.02,bookmark
    assert bookmark["v"]["kind"]=="photo" and bookmark["v"]["fov"]<67,bookmark
    page.locator("#photo-shutter").click()
    page.wait_for_function("!Room.photo.state().busy&&Room.photo.state().localCount===1",timeout=90000)
    page.locator("#photo-count").click()
    page.wait_for_function("document.querySelector('#photo-preview').naturalWidth>0",timeout=30000)
    with page.expect_download(timeout=30000) as download:
        page.locator("#photo-download").click()
    file=download.value
    with tempfile.TemporaryDirectory() as folder:
        path=args.output or Path(folder)/"verification.png"
        path.parent.mkdir(parents=True,exist_ok=True)
        file.save_as(path)
        with Image.open(path) as png:
            assert png.format=="PNG" and png.width>100 and png.height>100
            assert any(lo!=hi for lo,hi in png.convert("RGB").getextrema()),"Readback was a blank canvas"
            dimensions=png.size
    page.locator("#photo-album-back").click()
    page.locator("#photo-exit").click()
    page.wait_for_function("!Room.photo.state().active",timeout=30000)
    after=page.evaluate("({position:Room.camera.position.toArray(),zone:Room.rooms.current(),party:Room.partyPose()})")
    assert after["zone"]==original["zone"] and all(after["party"].get(k)==original["party"].get(k) for k in ("seated","seat"))
    assert max(abs(a-b) for a,b in zip(original["position"],after["position"]))<.04,(original,after)
    # Explicit persistence check in the same isolated browser storage.
    page.reload(wait_until="domcontentloaded");ready();page.keyboard.press("F8")
    page.wait_for_function("Room.photo.state().active",timeout=90000)
    page.locator("#photo-count").click()
    page.wait_for_function("Room.photo.state().localCount===1&&document.querySelector('#photo-preview').naturalWidth>0",timeout=30000)
    assert not errors,errors
    print(json.dumps({"backend":"webgpu" if args.native else "webgl2","pngDimensions":dimensions,
                      "realPlayerPreserved":True,"savedViewpoint":True,"storedAfterReload":True,"mapEntry":args.map_entry}))
    browser.close()
