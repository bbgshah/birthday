from playwright.sync_api import sync_playwright
from datetime import datetime,timezone
import os,subprocess,time,urllib.request
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
URL='http://127.0.0.1:4283'
server=subprocess.Popen(['npm','run','dev','--','--host','127.0.0.1','--port','4283','--strictPort'],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
import atexit
atexit.register(server.terminate)
for _ in range(40):
 try:
  urllib.request.urlopen(URL,timeout=1).close();break
 except Exception:
  if server.poll() is not None:raise RuntimeError('Vite exited before phone check')
  time.sleep(.5)
else:raise RuntimeError('Vite unavailable')

with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('BIRTHDAY_CHROME','chromium'),headless=True,args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 ctx=b.new_context(viewport={'width':390,'height':844},device_scale_factor=2,is_mobile=True,has_touch=True,user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.4 Mobile/15E148 Safari/604.1',timezone_id='Asia/Kolkata',reduced_motion='reduce')
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith((URL,'blob:','data:')) else r.abort())
 ctx.add_init_script("""
Object.defineProperty(navigator,'gpu',{value:undefined,configurable:true});
const Base=window.WebSocket;window.WebSocket=class extends Base{constructor(u,...a){if(!String(u).startsWith('ws://127.0.0.1:4283'))throw new DOMException('isolated test','SecurityError');super(u,...a)}};
localStorage.setItem('birthday-party',JSON.stringify({verified:true,name:'@phonetest'}));
localStorage.setItem('birthday-save1',JSON.stringify({v:1,avConfigured:true,st:{a:{k:'stereo'},d:{k:'sdr'}},room:{version:5,x:18,z:29,floor:0,yaw:0}}));
localStorage.setItem('birthday-gfx5',JSON.stringify({q:'med',res:'0.75',an:'4',md:0,drs:0,reflections:'baked',fps:'0'}));
""")
 page=ctx.new_page();errors=[];losses=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' and any(x in m.text.lower() for x in ['shader','startup','rendering failed','phone']) else None)
 page.on('crash',lambda _:losses.append('page crash'))
 page.clock.set_fixed_time(datetime(2026,12,26,6,30,tzinfo=timezone.utc))
 page.goto(URL,wait_until='domcontentloaded')
 page.wait_for_function("window.Room&&window.PHN&&window.PhoneIntro&&document.querySelector('#black')?.style.opacity==='0'",timeout=180000)
 state="""()=>{const ms=[];PHN.root.traverse(o=>{if(o.isMesh)ms.push(o)});return {held:PHN.held,visible:PHN.root.visible,active:PhoneIntro.active(),draws:ms.length,vertices:ms.reduce((n,o)=>n+o.geometry.getAttribute('position').count,0),drawVertices:ms.reduce((n,o)=>n+(o.geometry.index?.count??o.geometry.getAttribute('position').count),0),transform:document.querySelector('#phdev').style.transform,screenVisible:document.querySelector('#phdev').style.visibility,hint:document.querySelector('#phmsg span').textContent,contextLost:document.querySelector('#gl').getContext('webgl2')?.isContextLost()??false}}"""
 print('before',page.evaluate(state),flush=True)
 page.keyboard.press('p')
 page.wait_for_function("PHN.held&&PhoneIntro.active()&&document.querySelector('#phdev').style.visibility==='visible'&&document.querySelector('#phscr').classList.contains('lit')",timeout=75000)
 print('opened',page.evaluate(state),'errors',errors,'losses',losses,flush=True)
 page.keyboard.press('p')
 page.wait_for_function("!PHN.held&&!PhoneIntro.active()&&!PHN.root.visible",timeout=60000)
 page.keyboard.press('p')
 page.wait_for_function("PHN.held&&PhoneIntro.active()&&document.querySelector('#phdev').style.visibility==='visible'",timeout=75000)
 print('reopened',page.evaluate(state),'errors',errors,'losses',losses,flush=True)
 assert not errors and not losses
 value=page.evaluate(state)
 assert 'PIN' not in value['hint'] and value['draws']<=2 and value['transform'].startswith('matrix(') and not value['contextLost'],value
 b.close()
