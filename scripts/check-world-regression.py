"""Actual game regression and metrics from an isolated loopback Vite instance.

Use --all to cover every room fixture; the default is a small smoke subset.
Cold checks use fresh saved-game restore contexts. Warm checks enter through the
shipping movement/collision handlers from a saved approach, using the same
local synchronized door command as multiplayer. No camera teleportation.
The gallery cannot be saved directly and is always checked through its door.
"""
import argparse, json, os, statistics, sys, time
from datetime import datetime, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright, TimeoutError as BrowserTimeout, Error as BrowserError
from world_regression_tools import local_origin, load_cases, summarize, regressions, screenshot_difference,parse_world_diagnostic,world_failure_trace

ROOT=Path(__file__).resolve().parent
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--url",default=os.getenv("BIRTHDAY_TEST_URL","http://127.0.0.1:4296"))
p.add_argument("--backend",choices=("webgl2","webgpu"),default="webgl2")
p.add_argument("--hardware",action="store_true",help="Do not force SwiftShader. A hardware run is only representative on the intended real device.")
p.add_argument("--profile",choices=("desktop","android","iphone"),default="android")
p.add_argument("--quality",choices=("low","med","high","ultra"),default="low")
p.add_argument("--rooms",default="foyer,L2,auditorium")
p.add_argument("--all",action="store_true")
p.add_argument("--mode",choices=("cold","warm","both"),default="both")
p.add_argument("--simulated-walk-clock",action="store_true",help="For software renderers only; affects movement, never recorded benchmark frames.")
p.add_argument("--samples",type=int,default=5)
p.add_argument("--output",type=Path,required=True,help="Directory for report JSON and optional actual canvas screenshots.")
p.add_argument("--screenshots",action="store_true")
p.add_argument("--golden-dir",type=Path,help="Compare against previously approved same-profile canvas images.")
p.add_argument("--baseline",type=Path,help="Compare metrics to a previous report from the same profile/backend/device.")
p.add_argument("--relative-tolerance",type=float,default=.20)
p.add_argument("--mean-image-error",type=float,default=8)
p.add_argument("--changed-pixel-fraction",type=float,default=.08)
p.add_argument("--target-fps",type=float,help="Optional real-hardware FPS gate. Software rendering should report only, not enforce.")
p.add_argument("--allow-recovery",action="store_true")
p.add_argument("--timeout",type=int,default=180000)
args=p.parse_args()
url=local_origin(args.url)
if args.samples<2 or args.timeout<1000 or args.relative_tolerance<0:raise SystemExit("Invalid verification parameters.")
if args.target_fps and (not args.hardware or args.target_fps<=0):raise SystemExit("FPS gating requires --hardware and a positive target.")
cases=load_cases(ROOT/"world-regression-cases.json")
chosen={x.strip() for x in args.rooms.split(",") if x.strip()}
if not args.all and chosen-{case["id"] for case in cases}:raise SystemExit("Unknown fixture in --rooms.")
selected=[case for case in cases if args.all or case["id"] in chosen]
args.output.mkdir(parents=True,exist_ok=True)
profile={
 "desktop":{"viewport":{"width":1280,"height":720},"device_scale_factor":1,"reduced_motion":"reduce"},
 "android":{"viewport":{"width":460,"height":320},"device_scale_factor":2,"is_mobile":True,"has_touch":True,
            "user_agent":"Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36","reduced_motion":"reduce"},
 "iphone":{"viewport":{"width":390,"height":844},"device_scale_factor":2,"is_mobile":True,"has_touch":True,
            "user_agent":"Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1","reduced_motion":"reduce"},
}[args.profile]
graphics={
 "low":{"res":"0.75","an":"2","md":0,"reflections":"off"},
 "med":{"res":"auto","an":"4","md":0,"reflections":"baked"},
 "high":{"res":"auto","an":"8","md":1,"reflections":"baked"},
 "ultra":{"res":"auto" if args.profile!="desktop" else "1.5","an":"16","md":1,"reflections":"high"},
}[args.quality]
graphics.update(q=args.quality,fps="30" if args.profile!="desktop" else "60",drs=1,meter=1,scaleVersion=1)
meta={"schema":2,"profile":args.profile,"backend":args.backend,"quality":args.quality,"graphics":graphics,
      "viewport":profile["viewport"],"dpr":profile["device_scale_factor"],"rendererMode":"hardware-requested" if args.hardware else "software","simulatedWalkClock":args.simulated_walk_clock}
baseline=None
if args.baseline:
    baseline=json.loads(args.baseline.read_text())
    for key in ("schema","profile","backend","quality","graphics","viewport","dpr","rendererMode"):
        if baseline["metadata"].get(key)!=meta[key]:raise SystemExit(f"Baseline profile mismatch: {key}")
report={"metadata":meta,"results":[]}
save_report=lambda: (args.output/"world-report.json").write_text(json.dumps(report,indent=2)+"\n")
fatal_console=("room rendering failed","renderer initialization failed","graphics recovery failed","control room update failed","gallery load failed")

snapshot="""()=>({
 zone:Room.rooms.current(),position:Room.camera.position.toArray(),
 backend:document.querySelector('#gl')?.dataset.renderer,
 quality:{range:document.querySelector('#gl')?.dataset.dynamicRange,tone:document.querySelector('#gl')?.dataset.toneMapping,
   postEffects:document.querySelector('#gl')?.dataset.postEffects,width:document.querySelector('#gl')?.width,height:document.querySelector('#gl')?.height},
 diagnostics:Room.graphicsDiagnostics(),
 galleryLighting:Room.scene.getObjectByName('B • Speaker gallery')?.userData.galleryLighting??null,
 estateVisible:Room.scene.getObjectByName('Glass mansion')?.visible??false,
 cinemaVisible:Room.scene.getObjectByName('Underground auditorium')?.visible??false
})"""

def open_context(browser,seed,trace):
    context=browser.new_context(**profile,timezone_id="UTC",locale="en-US")
    # Routing disables HTTP caching. Warm scenarios deliberately describe
    # an already assembled world and physical traversal, not HTTP cache speed.
    context.route("**/*",lambda route:route.continue_() if route.request.url.startswith((url+"/","blob:","data:")) else route.abort())
    state={"v":1,"avConfigured":True,"st":{"a":{"k":"stereo"},"d":{"k":"sdr"}},"room":{"version":5,**seed}}
    init=f"""
    if(window.top===window){{
      localStorage.setItem('birthday-party',{json.dumps(json.dumps({"verified":True,"name":"@world-verification"}))});
      localStorage.setItem('birthday-save1',{json.dumps(json.dumps(state))});
      localStorage.setItem('birthday-gfx5',{json.dumps(json.dumps(graphics))});
      // Deterministic procedural decorations only in this isolated fixture.
      let seed=0x6ba7f201;
      Math.random=()=>{{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}};
    
    }}
    const OriginalSocket=window.WebSocket;
    window.WebSocket=class extends OriginalSocket{{constructor(u,...a){{if(!String(u).startsWith({json.dumps(url.replace("http","ws",1)+"/")}))throw new DOMException('isolated verification','SecurityError');super(u,...a)}}}};
    """
    if args.backend=="webgl2":init+="Object.defineProperty(navigator,'gpu',{value:undefined,configurable:true});"
    if args.simulated_walk_clock:
        init+="""
        const raf=window.requestAnimationFrame.bind(window);
        let previous=0,sim=0,active=false;
        window.requestAnimationFrame=cb=>raf(now=>{
          if(cb.name!=='tick'){cb(now);return}
          if(window.__walkClock){if(!active){active=true;sim=previous||now}sim=Math.min(now,sim+100);previous=sim;cb(sim)}
          else{active=false;previous=now;cb(now)}
        });
        """
    # Periodic bounded diagnostic breadcrumbs are visible even when a later
    # wait_for_function never resolves. No usernames, localStorage, paths,
    # coordinates, text content, media URLs or frames are logged.
    init+="""
    if(window.top===window){
      let started=performance.now();
      setInterval(()=>{
        try{
          const room=window.Room,gl=document.querySelector('#gl'),d=room?.graphicsDiagnostics?.()??{};
          console.debug('__birthday_world_diag__'+JSON.stringify({
            elapsedMs:performance.now()-started,dom:document.readyState!=='loading',room:!!room,
            shared:!!window.SyncShared,canvas:!!gl,blackCleared:document.querySelector('#black')?.style.opacity==='0',
            recovering:!!d.recovering,backend:gl?.dataset.renderer,drawSerial:d.drawSerial,fps:d.fps
          }));
        }catch{}
      },2000);
    }
    """
    context.add_init_script(init)
    page=context.new_page()
    errors=trace.setdefault("errors",[])
    page.on("pageerror",lambda _:errors.append("uncaught-page-error"))
    page.on("crash",lambda _:errors.append("page-crash"))
    def console(msg):
        if msg.type=="error" and any(term in msg.text.lower() for term in fatal_console):errors.append("renderer-console-error")
        data=parse_world_diagnostic(msg.text)
        if data is not None:trace["last"]=data
    page.on("console",console)
    try:
        page.clock.set_fixed_time(datetime(2026,6,15,12,0,tzinfo=timezone.utc))
        start=time.monotonic()
        trace["stage"]="navigation"
        page.goto(url,wait_until="domcontentloaded",timeout=args.timeout)
        trace["stage"]="runtime-ready"
        page.wait_for_function("window.Room?.graphicsDiagnostics&&window.SyncShared&&document.querySelector('#black')?.style.opacity==='0'",timeout=args.timeout)
        trace["stage"]="renderer-identity"
        if page.locator("#gl").get_attribute("data-renderer",timeout=args.timeout)!=args.backend:
            raise RuntimeError("Requested renderer is unavailable; no fallback result is labeled as native.")
        return context,page,errors,start
    except BaseException:
        context.close()
        raise

def ready_room(page,expected,trace):
    trace["stage"]="room-zone"
    page.wait_for_function("room=>Room.rooms.current()===room",arg=expected,timeout=args.timeout)
    trace["stage"]="room-geometry"
    if expected=="speaker-gallery":
        page.wait_for_function("Room.scene.getObjectByName('B • Speaker gallery')?.visible===true&&Room.scene.getObjectByName('B • Speaker gallery')?.userData.galleryLighting==='file'",timeout=args.timeout)
    if expected=="L1":
        page.wait_for_function("!!Room.scene.getObjectByName('Original L1 interior')",timeout=args.timeout)
    trace["stage"]="room-first-frame"
    page.wait_for_function("Room.graphicsDiagnostics().drawSerial>0&&!Room.graphicsDiagnostics().recovering",timeout=args.timeout)

def enter_warm(page,case,trace):
    route=case["warm"]
    ready_room(page,route["from"],trace)
    if "lift" in route:
        trace["stage"]="lift-arrival"
        page.evaluate("floor=>SyncShared.lift.set({stop:floor,rearOpen:false})",route["lift"])
        page.wait_for_function("floor=>Math.abs(Room.camera.position.y-(floor+1.6))<.07",arg=route["lift"],timeout=args.timeout)
    trace["stage"]="door-clearance"
    if route.get("door")=="service":
        page.evaluate("""async()=>{const {access}=await import('/src/rooms/auditorium/service-route.ts');
        const {AUDITORIUM,WALL}=await import('/src/rooms/auditorium/layout.ts');
        const {cinemaDoorKey}=await import('/src/rooms/door-hold.ts');
        const ch=SyncShared[cinemaDoorKey(access,AUDITORIUM.z1-WALL/2,0)];
        if(!ch)throw Error('Missing installed service door');ch.set({open:true});}""")
        page.wait_for_function("""()=>{const l=Room.scene.getObjectByName('Speaker gallery 1'),r=Room.scene.getObjectByName('Speaker gallery 2');
          return l&&r&&r.position.x-l.position.x>2.3}""",timeout=args.timeout)
    elif route.get("door"):
        page.evaluate("key=>{const door=SyncShared[key];if(!door)throw Error('Missing fixture door channel');door.set({open:true});}",route["door"])
    if args.simulated_walk_clock:page.evaluate("window.__walkClock=true")
    trace["stage"]="warm-movement"
    before=page.evaluate("Room.camera.position.toArray()")
    page.keyboard.down(route["key"])
    try:
        # More than zone classification: require actual motion through the
        # registered collision route, from the opposite side of its doorway.
        page.wait_for_function("""({room,before})=>Room.rooms.current()===room&&
          Math.hypot(Room.camera.position.x-before[0],Room.camera.position.z-before[2])>.65""",
          arg={"room":case["id"],"before":before},timeout=args.timeout)
    finally:
        page.keyboard.up(route["key"])
        if args.simulated_walk_clock:page.evaluate("window.__walkClock=false")
    ready_room(page,case["id"],trace)

def run_case(browser,case,mode,trace):
    seed=case["cold"] if mode=="cold" else case["warm"]["save"]
    if seed is None:return {"room":case["id"],"mode":mode,"status":"not-directly-restorable"}
    context,page,errors,start=open_context(browser,seed,trace)
    try:
        trace["stage"]="registry"
        registry=page.evaluate("Room.rooms.ids")
        missing=set(registry)-{entry["id"] for entry in cases}
        if missing:raise RuntimeError("New registered room missing a test route: "+",".join(sorted(missing)))
        detail=page.evaluate("id=>Room.rooms.inspect(id)??null",case["id"])
        if detail and case["cold"] and all(key in detail for key in ("x1","x2","z1","z2")):
            cold=case["cold"]
            if not detail["x1"]<=cold["x"]<=detail["x2"] or not detail["z1"]<=cold["z"]<=detail["z2"]:
                raise RuntimeError("Saved fixture no longer lies within the registered room bounds.")
        if mode=="warm":enter_warm(page,case,trace)
        else:ready_room(page,case["id"],trace)
        ready_ms=round((time.monotonic()-start)*1000)
        # Reset to ordinary real frames after any synthetic walking clock.
        trace["stage"]="settle"
        page.wait_for_timeout(1800)
        if mode=="warm":ready_room(page,case["id"],trace)
        trace["stage"]="frame-sampling"
        samples=[]
        for _ in range(args.samples):
            page.wait_for_timeout(850)
            samples.append(page.evaluate("Room.graphicsDiagnostics()"))
        metrics=summarize(samples)
        trace["stage"]="snapshot"
        ending=page.evaluate(snapshot)
        if ending["zone"]!=case["id"]:raise RuntimeError("Room changed unexpectedly during stationary benchmark.")
        if errors:raise RuntimeError("Runtime errors: "+",".join(errors))
        if metrics["renderRecoveryCount"] and not args.allow_recovery:raise RuntimeError("Unexpected renderer recovery in ordinary navigation.")
        if metrics["fpsMedian"] is None or metrics["fpsMedian"]<=0 or len({sample.get("drawSerial") for sample in samples})<2:
            raise RuntimeError("No advancing completed frame timing samples.")
        if args.target_fps and metrics["fpsMedian"]<args.target_fps:raise RuntimeError("Measured FPS below explicitly requested target.")
        name=f"{case['id']}-{mode}.png"
        target=args.target_fps or (60 if args.profile=="desktop" else 30)
        result={"room":case["id"],"mode":mode,"status":"pass","readyMs":ready_ms,"metrics":metrics,
                "targetFps":target,"targetMet":metrics["fpsMedian"]>=target,
                "quality":ending["quality"],"ending":{k:ending[k] for k in ("zone","position","backend","galleryLighting","estateVisible","cinemaVisible")}}
        # Keep real completed frame measurements even if a separately
        # requested canvas screenshot or comparison misses its deadline.
        # A screenshot failure still fails the requested verification.
        trace["measured"]={"readyMs":ready_ms,"metrics":metrics.copy()}
        if args.screenshots or args.golden_dir:
            trace["stage"]="screenshot"
            path=args.output/name
            page.locator("#gl").screenshot(path=str(path),timeout=args.timeout)
            from PIL import Image
            with Image.open(path) as image:
                if all(lo==hi for lo,hi in image.convert("RGB").getextrema()):raise RuntimeError("Canvas image is a single color.")
            result["screenshot"]=name
            if args.golden_dir:
                diff=screenshot_difference(path,args.golden_dir/name)
                result["screenshotDifference"]=diff
                if diff["meanColorError"]>args.mean_image_error or diff["changedPixelFraction"]>args.changed_pixel_fraction:
                    result["status"]="regressed";result["regressions"]=["canvas image exceeded visual tolerance"]
        if baseline:
            trace["stage"]="baseline"
            old=next((r for r in baseline["results"] if r["room"]==case["id"] and r["mode"]==mode and r["status"]=="pass"),None)
            if old is None:raise RuntimeError("No matching approved baseline room/mode.")
            findings=regressions(metrics,old["metrics"],args.relative_tolerance)
            if findings:
                result["status"]="regressed";result.setdefault("regressions",[]).extend(findings)
        return result
    finally:context.close()

with sync_playwright() as playwright:
    launch_args=["--no-sandbox","--disable-dev-shm-usage","--disable-background-networking"]
    if not args.hardware:launch_args+=["--use-angle=swiftshader","--enable-unsafe-swiftshader"]
    executable=os.getenv("BIRTHDAY_CHROME")
    browser=playwright.chromium.launch(headless=True,args=launch_args,**({"executable_path":executable} if executable else {}))
    meta["browserVersion"]=browser.version
    try:
        for case in selected:
            for mode in (("cold","warm") if args.mode=="both" else (args.mode,)):
                trace={"stage":"context","errors":[]}
                try:result=run_case(browser,case,mode,trace)
                except BrowserTimeout:result={"room":case["id"],"mode":mode,"status":"fail","error":"room/route/frame deadline exceeded"}
                except BrowserError:result={"room":case["id"],"mode":mode,"status":"fail","error":"browser operation failed"}
                except (RuntimeError,ValueError,FileNotFoundError) as err:
                    result={"room":case["id"],"mode":mode,"status":"fail","error":str(err)}
                if result["status"]=="fail":result["failureTrace"]=world_failure_trace(trace)
                report["results"].append(result);save_report()
                print(json.dumps(result),flush=True)
    finally:browser.close();save_report()
rows=report["results"]
print(f"World verification: {sum(row['status']=='pass' for row in rows)}/{len(rows)} passed. Report: {args.output/'world-report.json'}")
sys.exit(1 if any(row["status"] in ("fail","regressed") for row in rows) else 0)
