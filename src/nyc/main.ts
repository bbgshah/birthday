import * as THREE from "three";
import {CityWorld} from "./world.ts";
import {clearCityGate} from "./gate-route.ts";
import {openRoomRenderer,roomEffects} from "../rooms/renderer.ts";
import {createCityWeather} from "./weather.ts";
import {matches,weatherPresets} from "./weather-state.ts";
import {refreshCityGlass} from "./sky.ts";
import type {WebGPURenderer} from "three/webgpu";
import {CITY_SITE,cityStart,cityGateReturn} from "./site.ts";
import {createMansionPreview} from "./property.ts";
import {getOverview,type MapOverview} from "./data.ts";
import {CityStartupDetail,type CityQuality} from "./startup-detail.ts";
import {distanceToSegment,moveWithCollision,pixelRatioFor} from "./model.ts";
const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
let canvas=el<HTMLCanvasElement>("city-canvas");
const start=el<HTMLButtonElement>("start-walk"),status=el("city-status"),mapPanel=el("city-map-panel"),mapCanvas=el<HTMLCanvasElement>("city-map"),ret=el<HTMLAnchorElement>("estate-return"),place=el<HTMLSelectElement>("places"),mapToggle=el<HTMLButtonElement>("map-toggle");
const mobile=matchMedia("(pointer:coarse)").matches||navigator.maxTouchPoints>0;
document.body.classList.toggle("touch",mobile);
let effects:ReturnType<typeof roomEffects>|undefined;
let renderer:WebGPURenderer,world:CityWorld,output:Awaited<ReturnType<typeof openRoomRenderer>>["output"];
let quality:CityQuality="Auto",reduced=false,slowFrames=0;
const startupDetail=new CityStartupDetail();
let pos={...cityStart},returning=false,yaw=CITY_SITE.theta+Math.PI/2,pitch=0,ready=false,walking=false,teleporting=false,preview:THREE.Group|null=null;
if(new URLSearchParams(location.search).get("from")==="estate")yaw=CITY_SITE.theta+Math.PI;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(66,1,.11,5500);
camera.rotation.order="YXZ";
scene.background=new THREE.Color(0xb8d5e2);
scene.fog=new THREE.FogExp2(0xb8d5e2,.00038);
const hemi=new THREE.HemisphereLight(0xe9f5ff,0x8b8a78,2);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffebcb,2);sun.position.set(-250,340,200);scene.add(sun,sun.target);
sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=-50;sun.shadow.camera.right=50;sun.shadow.camera.top=50;sun.shadow.camera.bottom=-50;sun.shadow.camera.near=1;sun.shadow.camera.far=175;sun.shadow.normalBias=.08;sun.shadow.bias=-.00025;
let baseExposure=1;
let weather:ReturnType<typeof createCityWeather>|undefined;
function weatherLabel(){const p=weather?.profile;const q=p&&weatherPresets.find(([_,v])=>matches(v,p));el("weather-toggle").textContent="Sky: "+(q?.[0]??(p?.condition==="rain"?"Rain (local)":"Local sky"))}
el("weather-toggle").onclick=()=>{if(!weather)return;const p=weather.profile,i=weatherPresets.findIndex(([,v])=>matches(v,p));weather.set(weatherPresets[(i+1)%weatherPresets.length][1]);weatherLabel()};
const keys=new Set<string>();
let joy={x:0,z:0},fast=false,lastLook:{x:number;y:number}|null=null,overview:MapOverview|null=null;
const points=[["Charles Street · mansion",cityStart.x,cityStart.z],["Times Square",5633,-388],["Central Park South",6680,-1133],["Financial District",3518,5253],["Harlem",8829,-6344],["Inwood",10843,-12630],["Brooklyn Bridge",4737,5384],["Hudson riverfront",3528,2311]] as const;
for(let i=0;i<points.length;i++){const o=document.createElement("option");o.value=String(i);o.textContent=points[i][0];place.append(o)}
const estateURL=new URL(import.meta.env.BASE_URL,location.origin);estateURL.searchParams.set("from","nyc");ret.href=estateURL.href;
function resize(){if(!renderer)return;const w=innerWidth,h=innerHeight;renderer.setPixelRatio(pixelRatioFor(w,h,devicePixelRatio,mobile,reduced?.65:1));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
function setStatus(s:string){status.textContent=s}
function applyDetailPolicy(){const p=startupDetail.policy(quality,reduced);world?.setDetailPolicy(p.low,p.realism,p.near)}
function qualityMode(low:boolean){
  reduced=low;applyDetailPolicy();resize();
  el("quality-toggle").textContent="Quality: "+quality+(quality==="Auto"&&low?" (low)":"");
}
el("quality-toggle").onclick=()=>{
  quality=quality==="Auto"?"Detail":quality==="Detail"?"Performance":"Auto";
  slowFrames=0;qualityMode(quality==="Performance");
};
function updateCamera(dt:number){const y=world.height(pos.x,pos.z);if(y!==null){const target=y+1.67;camera.position.y+=Math.min(1,dt*12)*(target-camera.position.y)}camera.position.x=pos.x;camera.position.z=pos.z;camera.rotation.set(pitch,yaw,0)}
function look(dx:number,dy:number){yaw-=dx*.0032;pitch=Math.max(-1.35,Math.min(1.35,pitch-dy*.0032))}
function nearestOverview(x:number,z:number){let best:{x:number;z:number;distance:number}={x,z,distance:Infinity};if(!overview)return best;for(const [ax,az,r] of overview.roads)for(let i=2;i<r.length;i+=2){const p=distanceToSegment(x,z,ax*5+r[i-2]*5,az*5+r[i-1]*5,ax*5+r[i]*5,az*5+r[i+1]*5);if(p.distance<best.distance)best=p}return best}
async function moveTo(x:number,z:number){
  if(teleporting||!ready)return;teleporting=true;mapPanel.hidden=true;mapToggle.setAttribute("aria-expanded","false");setStatus("Loading mapped blocks…");
  try{
    const p=Math.hypot(x-cityStart.x,z-cityStart.z)<2?{x,z}:nearestOverview(x,z);
    await world.waitAt(p.x,p.z);
    let target:{x:number;z:number}|null=null;
    for(let r=0;r<=28&&!target;r+=2)for(let a=0;a<12;a++){const q={x:p.x+r*Math.cos(a*Math.PI/6),z:p.z+r*Math.sin(a*Math.PI/6)};if(world.walkable(q.x,q.z)){target=q;break}}
    if(!target)throw Error("No safe walkable ground at this location.");
    pos=target;camera.position.y=(world.height(pos.x,pos.z)??0)+1.67;updateCamera(1);
    setStatus("Ready to walk");
  }catch(e){world.update(pos.x,pos.z,true);setStatus(e instanceof Error?e.message:"Could not reach this street.");}
  finally{teleporting=false;}
}
function mapTransform(){const b=world.manifest!.bounds,w=mapCanvas.width,h=mapCanvas.height,k=Math.min((w-36)/(b[2]-b[0]),(h-36)/(b[3]-b[1]));return {k,ox:(w-(b[2]-b[0])*k)/2-b[0]*k,oz:(h-(b[3]-b[1])*k)/2-b[1]*k}}
function drawMap(){if(!overview||!world.manifest)return;const c=mapCanvas.getContext("2d");if(!c)return;const {k,ox,oz}=mapTransform();c.fillStyle="#18384c";c.fillRect(0,0,mapCanvas.width,mapCanvas.height);
  c.fillStyle="#c2c7aa";for(const poly of overview.land){c.beginPath();for(const r of poly){for(let i=0;i<r.length;i+=2){const x=r[i]/10*k+ox,y=r[i+1]/10*k+oz;if(i===0)c.moveTo(x,y);else c.lineTo(x,y)}c.closePath()}c.fill("evenodd")}
  c.strokeStyle="#71816e";c.lineWidth=.65;c.beginPath();for(const [ax,az,r] of overview.roads)for(let i=0;i<r.length;i+=2){const x=(ax*5+r[i]*5)*k+ox,z=(az*5+r[i+1]*5)*k+oz;if(i===0)c.moveTo(x,z);else c.lineTo(x,z)}c.stroke();
  c.fillStyle="#e9b459";c.beginPath();c.arc(cityStart.x*k+ox,cityStart.z*k+oz,4,0,Math.PI*2);c.fill();c.fillStyle="#e8f8ff";c.beginPath();c.arc(pos.x*k+ox,pos.z*k+oz,4,0,Math.PI*2);c.fill();
}
async function toggleMap(){if(!ready)return;if(!mapPanel.hidden){mapPanel.hidden=true;mapToggle.setAttribute("aria-expanded","false");return}if(document.pointerLockElement)document.exitPointerLock();mapPanel.hidden=false;mapToggle.setAttribute("aria-expanded","true");try{overview??=await getOverview();drawMap()}catch{setStatus("Map overview unavailable. Walking is still possible.")}}
mapToggle.onclick=()=>void toggleMap();el("map-close").onclick=()=>void toggleMap();
place.onchange=()=>{const p=points[Number(place.value)];if(p)void moveTo(p[1],p[2])};
mapCanvas.onclick=e=>{if(!overview||!world.manifest)return;const rect=mapCanvas.getBoundingClientRect(),{k,ox,oz}=mapTransform();void moveTo(((e.clientX-rect.left)*mapCanvas.width/rect.width-ox)/k,((e.clientY-rect.top)*mapCanvas.height/rect.height-oz)/k)};
ret.onclick=e=>{if(Math.hypot(pos.x-cityStart.x,pos.z-cityStart.z)>22){e.preventDefault();void moveTo(cityStart.x,cityStart.z)}else clearCityGate()};
el("view-toggle").onclick=()=>{pitch=0;yaw=CITY_SITE.theta+Math.PI/2};
el("view-toggle").textContent="Reset view";
function clear(){keys.clear();joy={x:0,z:0};fast=false;lastLook=null;const thumb=el("walk-stick").firstElementChild as HTMLElement;thumb.style.transform=""}
window.addEventListener("blur",clear);document.addEventListener("visibilitychange",clear);
window.addEventListener("keydown",e=>{if(e.target instanceof HTMLSelectElement)return;const key=e.key.toLowerCase();if(key==="m"&&!e.repeat){void toggleMap();return}if(["w","a","s","d","arrowup","arrowdown","arrowleft","arrowright","shift"].includes(key)){e.preventDefault();keys.add(key)}});
window.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
function bindCanvas(){
canvas.addEventListener("pointerdown",e=>{if(!walking||!mapPanel.hidden)return;lastLook={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);if(!mobile&&e.pointerType==="mouse"){try{void canvas.requestPointerLock()}catch{/* drag works */}}});
canvas.addEventListener("pointermove",e=>{if(document.pointerLockElement===canvas){look(e.movementX,e.movementY);return}if(lastLook){look(e.clientX-lastLook.x,e.clientY-lastLook.y);lastLook={x:e.clientX,y:e.clientY}}});
for(const event of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(event,()=>lastLook=null);
}
const stick=el("walk-stick"),thumb=stick.firstElementChild as HTMLElement;
function setJoy(e:PointerEvent){const r=stick.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dz=e.clientY-r.top-r.height/2,len=Math.max(r.width*.31,Math.hypot(dx,dz));joy={x:dx/len,z:dz/len};thumb.style.transform="translate(calc(-50% + "+joy.x*32+"px),calc(-50% + "+joy.z*32+"px))"}
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);setJoy(e)};stick.onpointermove=e=>{if(stick.hasPointerCapture(e.pointerId))setJoy(e)};
stick.onpointerup=stick.onpointercancel=()=>{joy={x:0,z:0};thumb.style.transform=""};
const sprint=el("sprint");sprint.onpointerdown=e=>{sprint.setPointerCapture(e.pointerId);fast=true};sprint.onpointerup=sprint.onpointercancel=()=>fast=false;
if(mobile)el("city-help").textContent="Left stick to walk · drag view to look · ↑ faster · Map to explore";
start.onclick=()=>{if(!ready)return;walking=true;el("city-start").hidden=true;setStatus("Walk freely through mapped Manhattan")};
el("reload-city").onclick=()=>location.reload();
let last=performance.now(),nextHUD=0,lastDraw=-Infinity,fallbackFence:WebGLSync|null=null;
function fallbackReady(){
  if(output.native||!fallbackFence)return true;
  try{
    const gl=renderer.getContext() as WebGL2RenderingContext,status=gl.clientWaitSync(fallbackFence,0,0);
    if(status===gl.TIMEOUT_EXPIRED)return false;
    gl.deleteSync(fallbackFence);fallbackFence=null;return true;
  }catch{fallbackFence=null;return true}
}
function markFallbackFrame(){
  if(output.native)return;
  try{const gl=renderer.getContext() as WebGL2RenderingContext;fallbackFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()}catch{/* context loss handled by shared renderer */}
}
let closed=false;
function frame(now:number){
  if(closed)return;
  requestAnimationFrame(frame);const elapsed=(now-last)/1000,dt=Math.min(.08,elapsed);last=now;
  if(walking&&quality==="Auto"&&!reduced){
    slowFrames=elapsed>.075?slowFrames+1:Math.max(0,slowFrames-1);
    if(slowFrames>=8)qualityMode(true);
  }
  if(walking&&!teleporting&&mapPanel.hidden){const f=Number(keys.has("w")||keys.has("arrowup"))-Number(keys.has("s")||keys.has("arrowdown"))-joy.z,r=Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft"))+joy.x;
    if(f||r){const s=(fast||keys.has("shift")?6:2.5)*dt/Math.max(1,Math.hypot(f,r)),before={...pos};
      pos=moveWithCollision(pos,(-Math.sin(yaw)*f+Math.cos(yaw)*r)*s,(-Math.cos(yaw)*f-Math.sin(yaw)*r)*s,(x,z)=>world.walkable(x,z));
      if(!returning&&cityGateReturn(before,pos)){returning=true;clearCityGate();location.assign(estateURL.href);return;}
    }
  }
  if(!teleporting)world.update(pos.x,pos.z);world.animate(now/1000);updateCamera(dt);weather?.update(now,dt,camera,reduced,startupDetail.policy(quality,reduced).realism&&!mobile);
  if(weather)renderer.toneMappingExposure=baseExposure*weather.exposure;
  if(ready&&!preview&&Math.hypot(pos.x-cityStart.x,pos.z-cityStart.z)<700){try{preview=createMansionPreview();world.root.add(preview)}catch(e){console.warn("Mansion preview unavailable",e);preview=new THREE.Group()}}
  if(preview){preview.visible=Math.hypot(pos.x-cityStart.x,pos.z-cityStart.z)<1200;if(preview.visible&&weather&&now>=nextHUD)refreshCityGlass(preview,weather.probe,weather.day,true,weather.direction)}
  if(output.lost||output.backlog.failed){setStatus("Graphics device was interrupted. Reload to restore WebGPU or WebGL 2.");el("reload-city").hidden=false;el("city-start").hidden=false;start.disabled=true;return}
  // Present collision-safe base geometry before compiling either close-detail
  // mesh tier. Apply the active quality only after submitted frames and a clear
  // queue; manual selection and Auto fallback still take priority.
  if(startupDetail.tryRelease(output.drawMetrics.read().drawSerial,()=>output.backlog.ready&&fallbackReady()))applyDetailPolicy();
  const active=keys.size>0||Math.hypot(joy.x,joy.z)>.02||lastLook!==null||document.pointerLockElement===canvas;
  const drawEvery=active?(reduced?1000/30:1000/60):(reduced?1000/12:1000/20);
  if(output.backlog.ready&&now-lastDraw>=drawEvery&&fallbackReady()){lastDraw=now;output.drawMetrics.draw(()=>{if(effects)effects.draw(quality==="Detail"&&!mobile&&!reduced,output.native);else renderer.render(scene,camera)},()=>canvas.dataset.postEffects??"off");output.backlog.submitted(now);markFallbackFrame();}
  if(now>=nextHUD){nextHUD=now+650;const n=world.status(),s=world.street(pos.x,pos.z);
    el("location-name").textContent=s?.name||"Manhattan";ret.textContent=Math.hypot(pos.x-cityStart.x,pos.z-cityStart.z)<22?"Enter mansion":"Estate";
    el("city-perf").textContent=n.loaded+" blocks · "+(output.native?"WebGPU":"WebGL 2");document.body.dataset.cityLoaded=String(n.loaded);if(!mapPanel.hidden)drawMap();
  }
}
function closeCity(){
  if(closed)return;
  closed=true;
  if(fallbackFence)(renderer.getContext() as WebGL2RenderingContext).deleteSync(fallbackFence);
  const finishes=new Set<THREE.Material>(),textures=new Set<THREE.Texture>();
  preview?.traverse(o=>{
    if(!(o instanceof THREE.Mesh))return;
    o.geometry.dispose();
    for(const m of Array.isArray(o.material)?o.material:[o.material])finishes.add(m);
  });
  for(const m of finishes){
    for(const [key,value] of Object.entries(m))if(key!=="envMap"&&value instanceof THREE.Texture)textures.add(value);
    m.dispose();
  }
  for(const t of textures)t.dispose();
  effects?.dispose();world?.dispose();weather?.dispose();sun.shadow.dispose();renderer.dispose();
}
async function boot(){try{
  const opened=await openRoomRenderer(canvas,{});
  if(opened.canvas!==canvas){canvas.replaceWith(opened.canvas);canvas=opened.canvas}
  output=opened.output;renderer=output.renderer;baseExposure=renderer.toneMappingExposure;renderer.shadowMap.enabled=true;sun.shadow.autoUpdate=false;effects=roomEffects(renderer,scene,camera,mobile);window.addEventListener("pagehide",e=>{if(!e.persisted)closeCity()});bindCanvas();resize();window.addEventListener("resize",resize);
  world=new CityWorld(scene,mobile);weather=createCityWeather(scene,world.materials,sun,hemi,mobile);weatherLabel();camera.position.set(pos.x,CITY_SITE.y+1.67,pos.z);
  applyDetailPolicy();await world.initialize();await world.waitAt(pos.x,pos.z);ready=true;last=performance.now();requestAnimationFrame(frame);document.body.dataset.cityReady="true";start.disabled=false;start.textContent="Start walking";setStatus("Actual Manhattan geometry loaded");
  Object.defineProperty(window,"NYC",{value:Object.freeze({stats:()=>({...world.status(),position:{...pos},backend:output.native?"webgpu":"webgl2",drawSerial:output.drawMetrics.read().drawSerial,drawCalls:output.drawMetrics.read().drawCalls,triangles:output.drawMetrics.read().triangles,mansionPreview:!!preview?.parent,quality,reduced,weather:weather?.profile,sky:scene.userData.urbanSkyKey,skyPhoto:scene.userData.urbanSkyPhoto,skyHDR:scene.userData.urbanSkyHDR,skyEnvironment:scene.userData.urbanSkyEnvironment,postEffects:canvas.dataset.postEffects??"off"})})});
}catch(e){setStatus(e instanceof Error?e.message:"Could not initialize the city.");start.textContent="Map unavailable";el("reload-city").hidden=false}}
void boot();
