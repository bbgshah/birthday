"""Isolated entry-point regression: saved basement -> actual gallery doorway.
Requires Python Playwright and a Chromium executable (BIRTHDAY_CHROME).
Runs Vite itself, so do not run another Vite/build in the checkout concurrently.
Default checks the loading race; BIRTHDAY_TEST_TRAVERSE=1 enables physical
door navigation, and BIRTHDAY_TEST_LIFT=1 enables the G-to-B lift route.
"""
import json, os, subprocess, time, urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

port=int(os.environ.get("BIRTHDAY_TEST_PORT","4292"))
url=f"http://127.0.0.1:{port}"
repo=Path(__file__).resolve().parent.parent
walk=os.environ.get("BIRTHDAY_TEST_TRAVERSE","0")=="1"
mobile=os.environ.get("BIRTHDAY_TEST_MOBILE","1")!="0"
via_lift=os.environ.get("BIRTHDAY_TEST_LIFT","0")=="1"
proc=subprocess.Popen(["npm","run","dev","--","--host","127.0.0.1","--port",str(port),"--strictPort"],cwd=repo)
try:
    for i in range(40):
        try:
            urllib.request.urlopen(url,timeout=1).close()
            break
        except OSError:
            time.sleep(.3)
    else:
        raise RuntimeError("Vite failed to listen")
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=os.environ.get("BIRTHDAY_CHROME","/tmp/chromium"),headless=True,
            args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
        opts=dict(viewport={"width":460,"height":320},reduced_motion="reduce")
        if mobile:
            opts.update(is_mobile=True,has_touch=True,user_agent="Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36")
        ctx=browser.new_context(**opts)
        ctx.route("**/*",lambda route:route.continue_() if route.request.url.startswith((url,"blob:","data:")) else route.abort())
        ctx.add_init_script("""
        Object.defineProperty(navigator,'gpu',{value:undefined,configurable:true});
        const Original=window.WebSocket;window.WebSocket=class extends Original{constructor(u,...a){if(!String(u).startsWith('ws://127.0.0.1:PORT'))throw new DOMException('isolated test','SecurityError');super(u,...a)}};
        localStorage.setItem('birthday-party',JSON.stringify({verified:true,name:'@basementtest'}));
        localStorage.setItem('birthday-save1',JSON.stringify({v:1,avConfigured:true,st:{a:{k:'stereo'},d:{k:'sdr'}},room:TEST_ROOM}));
        localStorage.setItem('birthday-gfx5',JSON.stringify({q:'low',res:'0.75',an:'4',md:0,drs:0,reflections:'baked',fps:'0'}));
        """.replace("PORT",str(port)).replace("TEST_ROOM", "{version:5,x:18,z:-4.3,floor:0,yaw:Math.PI}" if via_lift else "{version:5,x:9.3,z:.35,floor:-14,yaw:Math.PI/2}"))
        # SwiftShader in CI can take more than a second per frame; the game's
        # stalled-frame safety intentionally suppresses walking in that case.
        # Offer simulated 100 ms frame increments for navigation only, not
        # renderer or resource loading, so collision and floor transitions
        # still execute through the shipping movement handler.
        if (walk or via_lift) and os.environ.get("BIRTHDAY_TEST_SIMULATE_WALK_DT","1")=="1":
            ctx.add_init_script("""const raf=window.requestAnimationFrame.bind(window);let last=0,sim=0,enabled=false;
            window.requestAnimationFrame=cb=>raf(now=>{if(cb.name!=='tick'){cb(now);return;}if(window.__walkClock){if(!enabled){enabled=true;sim=last||now;}sim=Math.min(now,sim+100);last=sim;cb(sim)}else{enabled=false;last=now;cb(now)}});""")
        held=[]
        if os.environ.get("BIRTHDAY_TEST_DELAY_GALLERY","1")=="1" and not via_lift:
            ctx.route("**/speaker-gallery.ts*",lambda route:held.append(route))
        pending_maps=[]
        if os.environ.get("BIRTHDAY_TEST_DELAY_TEXTURE","1")=="1" and not via_lift:
            ctx.route("**/brushed-silver.png",lambda route:pending_maps.append(route))
        page=ctx.new_page();errors=[]
        def capture(name):
            folder=os.environ.get("BIRTHDAY_SCREENSHOT_DIR")
            if not folder:return
            Path(folder).mkdir(parents=True,exist_ok=True)
            try:page.screenshot(path=str(Path(folder)/f"{name}.png"),timeout=15000)
            except Exception as e:print("Screenshot unavailable:",str(e),flush=True)
        page.on("pageerror",lambda e:errors.append(str(e)))
        page.on("console",lambda m:errors.append(m.text) if m.type=="error" and any(x in m.text.lower() for x in ["shader","startup","rendering failed","gallery load"]) else None)
        snap="""()=>{const scene=Room.scene,group=n=>scene.getObjectByName(n), hall=group('Underground auditorium'),gallery=group('B • Speaker gallery'),estate=group('Glass mansion');
            return {zone:Room.rooms.current(),camera:Room.camera.position.toArray(),hall:hall?.visible,estate:estate?.visible,hasGallery:!!gallery,galleryVisible:gallery?.visible,galleryLighting:gallery?.userData.galleryLighting,
            hallContents:group('AUD contents')?.visible,control:group('Auditorium upper control level')?.visible,frames:Room.frameStats()};}"""
        page.goto(url,wait_until="domcontentloaded")
        page.wait_for_function("window.Room&&window.SyncShared",timeout=150000)
        page.wait_for_function("document.querySelector('#black')?.style.opacity==='0'",timeout=180000)
        if via_lift:
            print("G cabin",json.dumps(page.evaluate(snap)),flush=True)
            page.evaluate("SyncShared.lift.set({stop:-14,rearOpen:false})")
            page.wait_for_function("Math.abs(Room.camera.position.y+12.4)<.04&&Room.scene.getObjectByName('Underground auditorium')?.visible",timeout=90000)
            page.wait_for_timeout(2000)
            print("B cabin",json.dumps(page.evaluate(snap)),flush=True)
            page.evaluate("window.__walkClock=true")
            page.keyboard.down("w")
            try:page.wait_for_function("Room.rooms.current()==='auditorium'",timeout=120000)
            finally:page.keyboard.up("w")
        page.wait_for_function("Room.rooms.current()==='auditorium'&&Room.scene.getObjectByName('Underground auditorium')?.visible===true",timeout=60000)
        initial=page.evaluate(snap);print("B actual room",json.dumps(initial),flush=True);capture("basement")
        assert initial["hall"] and not initial["estate"] and initial["camera"][1]<-10,initial
        if via_lift:
            print("B lift exit",json.dumps(initial),"errors",json.dumps(errors),flush=True)
            assert not errors,errors
            browser.close()
        else:
            # Use the real shared-state door channel, then movement through the opening,
            # not direct camera teleportation.
            page.evaluate("""async()=>{const {access}=await import('/src/rooms/auditorium/service-route.ts');const {AUDITORIUM,WALL}=await import('/src/rooms/auditorium/layout.ts');const {cinemaDoorKey}=await import('/src/rooms/door-hold.ts');
                const key=cinemaDoorKey(access,AUDITORIUM.z1-WALL/2,0);const channel=SyncShared[key];if(!channel)throw Error('missing service door channel: '+key);channel.set({open:true});}""")
            if os.environ.get("BIRTHDAY_TEST_DELAY_GALLERY","1")=="1":
                page.wait_for_timeout(2500)
                before=page.evaluate("""()=>{const l=Room.scene.getObjectByName('Speaker gallery 1'),r=Room.scene.getObjectByName('Speaker gallery 2');return {gap:r.position.x-l.position.x,loaded:!!Room.scene.getObjectByName('B • Speaker gallery')};}""")
                print("Door while loading",json.dumps(before),"held requests",len(held),flush=True)
                assert abs(before["gap"]-.84)<.01 and not before["loaded"] and held,before
                ctx.unroute("**/speaker-gallery.ts*")
                for route in held:route.continue_()
            page.wait_for_function("Room.scene.getObjectByName('B • Speaker gallery')!==undefined",timeout=180000)
            page.wait_for_function("(()=>{const l=Room.scene.getObjectByName('Speaker gallery 1'),r=Room.scene.getObjectByName('Speaker gallery 2');return r.position.x-l.position.x>2.3})()",timeout=60000)
            print("Door opened after readiness",flush=True)
            gallery_snapshot=page.evaluate(snap)
            assert gallery_snapshot["hall"] and gallery_snapshot["galleryVisible"] and gallery_snapshot["hallContents"],gallery_snapshot
            if os.environ.get("BIRTHDAY_TEST_DELAY_TEXTURE","1")=="1":
                assert pending_maps,"Expected pending brushed-silver image request"
                print("Gallery render with brushed map still pending",json.dumps(gallery_snapshot),"errors",json.dumps(errors),flush=True)
                assert not errors,errors
                for route in pending_maps:route.continue_()
            page.wait_for_timeout(1500)
            if not walk:
                assert not errors,errors
                print("B/gallery load/texture regression passed",flush=True)
                browser.close()
                raise SystemExit(0)
            page.evaluate("window.__walkClock=true")
            page.keyboard.down("w")
            try:
                page.wait_for_function("Room.rooms.current()==='speaker-gallery'",timeout=120000)
            finally:
                page.keyboard.up("w")
            page.wait_for_function("Room.scene.getObjectByName('B • Speaker gallery')?.visible===true",timeout=60000)
            entered=page.evaluate(snap);print("Gallery actual room",json.dumps(entered),"errors",json.dumps(errors),flush=True);capture("speaker-gallery")
            assert entered["hall"] and not entered["estate"] and entered["galleryVisible"] and entered["camera"][1]<-10,entered
            assert not entered["hallContents"] and not entered["control"],entered
            page.evaluate("window.__walkClock=true")
            page.keyboard.down("s")
            try:
                page.wait_for_function("Room.rooms.current()==='auditorium'",timeout=120000)
            finally:
                page.keyboard.up("s")
            page.wait_for_function("Room.scene.getObjectByName('AUD contents')?.visible===true",timeout=60000)
            exited=page.evaluate(snap);print("B after gallery exit",json.dumps(exited),"errors",json.dumps(errors),flush=True);capture("basement-exit")
            assert exited["hall"] and not exited["estate"] and exited["hallContents"] and exited["control"],exited
            assert not errors,errors
            browser.close()
finally:
    proc.terminate()
    try:proc.wait(timeout=4)
    except subprocess.TimeoutExpired:proc.kill()
