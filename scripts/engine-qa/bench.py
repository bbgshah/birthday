"""Run only against a local production build in a disposable context."""
import argparse, hashlib, json, os, re, threading, time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument("dist",type=Path)
parser.add_argument("out",type=Path)
parser.add_argument("--mode",choices=["city","estate","failure","touch","soak"],default="city")
parser.add_argument("--ranges",action="store_true")
parser.add_argument("--hardware",action="store_true")
parser.add_argument("--build",type=Path,required=True)
parser.add_argument("--walk-clock",action="store_true",help="Limit Mansion tick deltas during the gate step only")
parser.add_argument("--loops",type=int,default=2)
args = parser.parse_args()
build=json.loads(args.build.read_text())
digest=hashlib.sha256()
for path in sorted(args.dist.rglob('*'),key=lambda q:q.as_posix()):
    if path.is_file():
        digest.update((path.relative_to(args.dist).as_posix()+'\0'+hashlib.sha256(path.read_bytes()).hexdigest()+'\n').encode())
if digest.hexdigest()!=build['sha256'] or not 1<=args.loops<=10:
    raise ValueError('Unexpected build or loop count')
args.out.mkdir(parents=True,exist_ok=True)
assert (args.dist/"nyc.html").is_file()
report = dict(revision=build["revision"],distSha256=digest.hexdigest(),walkClock=args.walk_clock,mode=args.mode,ranges=args.ranges,hardwareRequested=args.hardware,
              stages={},errors=[],shots={},checks={},complete=False)
def save():
    (args.out/"results.json").write_text(json.dumps(report,sort_keys=True,indent=1)+'\n')
def check(key, condition):
    report["checks"][key]=bool(condition)
    save()
    if not condition: raise RuntimeError(key)
class Local(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):
        super().__init__(*a,directory=str(args.dist),**kw)
    def log_message(self,*a):pass
    def do_GET(self):
        path=urlsplit(self.path).path
        if path.endswith(".bin") and "row-" in path:
            time.sleep(.06)
            span=re.fullmatch(r"bytes=(\d+)-(\d+)",self.headers.get("Range",""))
            if args.ranges and span:
                data=Path(self.translate_path(path)).read_bytes()
                i,j=map(int,span.groups())
                if not 0<=i<=j<len(data):return self.send_error(416)
                self.send_response(206)
                self.send_header("Content-Range",f"bytes {i}-{j}/{len(data)}")
                self.send_header("Content-Length",str(j-i+1))
                self.end_headers()
                self.wfile.write(data[i:j+1])
                return
        super().do_GET()

def run(browser,url):
    touch=args.mode=='touch'
    report["browser"]=browser.version
    ctx=browser.new_context(viewport=dict(width=480 if touch else 640,height=360),device_scale_factor=1,
        has_touch=touch,is_mobile=touch,timezone_id="UTC",reduced_motion="reduce",service_workers="block")
    ctx.add_init_script("window.WebSocket=class extends WebSocket{constructor(){throw new DOMException('isolated','SecurityError')}}")
    fault=None
    def route(r):
        target=r.request.url
        if not target.startswith((url,"blob:","data:")):return r.abort()
        path=urlsplit(target).path
        if (fault=="code" and path.startswith("/assets/main-") and path.endswith(".js")) or (
            fault=="inventory" and path.endswith("/nyc-data/manifest.json")) or (
            fault=="optional" and "coverage-manifest" in path):
            report.setdefault("injected",{}).setdefault(fault,0)
            report["injected"][fault]+=1
            return r.abort()
        return r.continue_()
    ctx.route("**/*",route)
    if args.mode=="failure":
        direct=ctx.new_page()
        direct.goto(url+"nyc.html",wait_until="commit")
        direct.wait_for_url(url,wait_until="commit")
        check("direct_redirect",direct.url==url)
        direct.close()
    ctx.add_init_script(path=HERE/"probe.js")
    ctx.add_init_script("""if(location.hostname==='127.0.0.1' && window===top){
      sessionStorage.setItem('manhattan-weather-profile-v1',JSON.stringify({condition:'clear',time:'day'}));
      """+("" if args.hardware else "Object.defineProperty(navigator,'gpu',{value:undefined,configurable:true});")+
      ("""if(!sessionStorage.getItem('seeded')){
       sessionStorage.setItem('seeded','1');
       localStorage.setItem('birthday-party',JSON.stringify({verified:true,name:'@world-verification'}));
       localStorage.setItem('birthday-save1',JSON.stringify({v:1,avConfigured:true,st:{a:{k:'stereo'},d:{k:'sdr'}},room:{version:5,x:18,z:27.64,floor:0,yaw:0}}));
       localStorage.setItem('birthday-gfx5',JSON.stringify({res:'auto',an:'8',md:1,reflections:'baked',q:'high',fps:'60',drs:1,meter:1,scaleVersion:1}));
      }""" if args.mode=="estate" else "sessionStorage.setItem('birthday-nyc-gate-entry-v1','entered');")+"}")
    if args.walk_clock and args.mode=="estate":
        ctx.add_init_script("""if(location.pathname==='/'){
          const raf=requestAnimationFrame.bind(window);
          let previous=0;
          window.requestAnimationFrame=cb=>raf(t=>{
            if(cb.name==='tick'||window.gateStep){
              if(window.gateStep && previous)t=Math.min(t,previous+100);
              previous=t;
            }
            cb(t)
          });
        }""")
    p=ctx.new_page()
    cdp=ctx.new_cdp_session(p)
    workers=set()
    def worker(w):
        workers.add(w)
        w.on('close',lambda *_:workers.discard(w))
    p.on('worker',worker)
    p.on('crash',lambda *_:report['errors'].append('crash'))
    if args.mode!="estate": p.add_init_script("const NativeDate=Date, start=Date.now();window.Date=class extends NativeDate{constructor(...a){super(...(a.length?a:[Date.now()]))}static now(){return 1781524800000+NativeDate.now()-start}}")
    p.on("framenavigated",lambda f:print("navigation",urlsplit(f.url).path[:35],flush=True) if f==p.main_frame else None)
    p.on("pageerror",lambda e:report["errors"].append(e.name))
    p.set_default_timeout(90000)
    def wait(expr):p.wait_for_function(expr,polling=200)
    def stage(name,shot=False):
        result=p.evaluate("measureGame()")
        result["workers"]=len(workers)
        report["stages"][name]=result
        print(name,result['now'],(result.get('city') or {}).get('drawSerial'),result['rows'],result['live'],flush=True)
        save()
        if shot:
            data=p.screenshot(path=args.out/(name+'.png'),animations="disabled",timeout=90000)
            report["shots"][name]=hashlib.sha256(data).hexdigest()
            save()
        return result
    def click(id):p.evaluate("(id)=>document.getElementById(id).click()",id)
    def settle():
        wait("()=>{const s=NYC.stats();return !s.pending && s.loaded>=5 && s.drawSerial>2 && !s.sidecarPending}")
        serial=p.evaluate("NYC.stats().drawSerial")
        wait(f"NYC.stats().drawSerial>={serial+2}")
    def move(place, x):
        p.evaluate("""i=>{const el=document.querySelector('#places');el.value=i;el.dispatchEvent(new Event('change'))}""",str(place))
        wait(f"Math.abs(NYC.stats().position.x-{x})<60")
        settle()
    if args.mode=="estate":
        p.goto(url,wait_until="domcontentloaded")
        wait("window.Room?.camera && document.querySelector('#black')?.style.opacity==='0'")
        stage('mansion',True)
        if args.walk_clock:p.evaluate("window.gateStep=true")
        p.keyboard.down("s")
        p.wait_for_url('**/nyc.html?from=estate',wait_until='domcontentloaded')
        p.keyboard.up("s")
    else:
        target=url+'nyc.html?from=estate'
        if args.mode=='failure':
            for fault in ['code','inventory']:
                p.goto(target,wait_until='domcontentloaded')
                p.wait_for_selector('#reload-city:visible')
                check('retry_'+fault,report['injected'][fault]>0)
            fault="optional"
            p.add_init_script("Object.defineProperty(navigator,'gpu',{configurable:true,value:{requestAdapter:async()=>{window.adapterRejected=true;throw Error('QA adapter')}}})")
            with p.expect_navigation(wait_until="domcontentloaded"):click('reload-city')
        else:
            p.goto(target,wait_until='domcontentloaded')
    wait("window.NYC?.stats().drawSerial>0")
    stage("first")
    click("start-walk")
    if args.mode=="estate":
        click('estate-return')
        p.wait_for_url(url+"?from=nyc",wait_until="domcontentloaded")
        wait("window.Room?.camera && document.querySelector('#black')?.style.opacity==='0'")
        r=stage('returned')
        check('return', abs(r['room'][2]-25)<1 and p.evaluate("!sessionStorage.getItem('birthday-nyc-gate-entry-v1')"))
        ctx.close()
        return
    click("quality-toggle")
    settle()
    a=stage("detail",args.mode in ('city','soak'))
    check('detail',a['city']['quality']=='Detail' and a['city']['detailTiles']>0)
    if args.mode=='failure':
        check('optional_missing',report['injected'].get('optional',0)>0 and a['city']['sidecarFailed']>0)
        check('adapter_fallback',p.evaluate("!!window.adapterRejected") and a['city']['backend']=='webgl2')
        p.evaluate("document.querySelector('#city-canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
        p.wait_for_selector('#reload-city:visible')
        check('context_loss',p.evaluate("document.querySelector('#start-walk').disabled"))
        ctx.close()
        return
    if touch:
        box=p.locator('#walk-stick').bounding_box()
        xy=dict(x=box['x']+box['width']*.5,y=box['y']+box['height']*.2)
        cdp.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[xy]))
        wait(f"NYC.stats().position.z!=={a['city']['position']['z']}")
        cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        p.set_viewport_size(dict(width=360,height=480))
        settle()
        b=stage('portrait')
        check('touch_walk',a['city']['position']!=b['city']['position'])
        check('resize',p.evaluate("document.querySelector('#city-canvas').height>document.querySelector('#city-canvas').width"))
        cdp.send('Page.setWebLifecycleState',{'state':'frozen'})
        p.wait_for_timeout(500)
        cdp.send('Page.setWebLifecycleState',{'state':'active'})
        settle()
        resumed=stage('resumed')
        check('resume',resumed['city']['quality']=='Detail' and resumed['city']['drawSerial']>b['city']['drawSerial'])
        ctx.close()
        return
    click('quality-toggle')
    settle()
    check('performance',stage('performance')['city']['reduced'])
    click('map-toggle')
    wait("!document.querySelector('#city-map-panel').hidden")
    wait("performance.getEntriesByType('resource').some(e=>e.name.endsWith('/map.json.gz') && e.encodedBodySize>0)")
    p.wait_for_timeout(350)
    move(1,5633)
    stage('midtown',True)
    initial=p.evaluate('NYC.stats().position')
    p.keyboard.down('w')
    wait(f"NYC.stats().position.z!=={initial['z']}")
    p.wait_for_timeout(900)
    p.keyboard.up('w')
    walk=stage('walk')
    check('movement',walk['city']['position']!=initial)
    click("weather-toggle")
    settle()
    check('weather',stage('weather')['city']['weather']!=a['city']['weather'])
    move(0,3784)
    stage('back')
    if args.mode=='soak':
        for i in range(args.loops):
            move(1,5633)
            stage('dense'+str(i))
            move(0,3784)
            stage('repeat'+str(i))
        check('settled',all(not s['city']['pending'] and s['city']['loaded']<=7 for k,s in report['stages'].items() if k.startswith(('repeat','dense'))))
        cdp.send('HeapProfiler.collectGarbage')
        report['postGcHeap']=cdp.send('Runtime.getHeapUsage')['usedSize']
    # After the matched cameras, exercise fast mouse yaw and reset.
    p.mouse.move(320,180)
    p.mouse.down()
    for x in [580,30,530,45]:
        p.mouse.move(x,185)
        p.wait_for_timeout(80)
    p.mouse.up()
    p.evaluate('document.exitPointerLock()')
    click('view-toggle')
    settle()
    check('after_turns',stage('turned')['city']['drawSerial']>walk['city']['drawSerial'])
    ctx.close()

with ThreadingHTTPServer(("127.0.0.1",0),Local) as server,sync_playwright() as pw:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    b=pw.chromium.launch(executable_path=os.getenv("CHROME"),args=["--disable-dev-shm-usage","--enable-precise-memory-info"]+
        ([] if args.hardware else ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"]))
    try:
        run(b,"http://127.0.0.1:%d/"%server.server_port)
        check("no_page_errors",not report["errors"])
        report["complete"]=True
    finally:
        save()
        b.close()
        server.shutdown()
