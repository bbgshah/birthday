// @ts-nocheck
import {MANSION_ENTRY} from "../nyc/site.ts";
import {quietDeckSurface} from "./mansion/quiet-garden-layout.ts";
import {installHousePuzzle} from "../house-puzzle.ts";
import {installPartyCountdown} from "../party-countdown.ts";
import {interactionHintDue,updateInteractionHint} from "../interaction-hint.ts";
import {partySeatKey} from "../party-revisions.ts";
import { pocketControls } from "./pocket";
import {phoneModelDetail} from "../phone-model-profile.ts";
import {batchPhoneParts} from "../phone-model";
import { sharedSwitch } from "../party-state";
import { installUrbanSky } from "../nyc/sky.ts";
import { travelScale, stick } from "./walking";
import {easedFloor} from "./navigation-model.ts";
import {movementOptions,updateMovementKey} from "../movement-preferences.ts";
import {soundCaption} from "../game-feedback.ts";
import { seatedYaw } from "./seated-look";
import { createPointerGesture,bindPointerGesture } from "./pointer-gesture";
import { gamingChair } from "./mansion/gaming-chair";
import {activateAppearanceWorld,bindFinish} from "../appearance.ts";
import { buildWorkstation } from "./mansion/workstation";
import { releaseStaticGeometryCaches } from "./auditorium/prop";
// Migrated from the original standalone experience; type coverage can be added incrementally.
import * as THREE from "three";
import { AU } from "../audio";
import { mountRoomHaptics } from "../haptics";
import { watchView, typing } from "./view-input";
import { WORLD_ROOMS } from "./index";
import { createHouse, floorHeight, houseZone } from "../house";
import { UPPER } from "./mansion/layout";
import { housePower } from "./mansion/power";
import { mountDeviceRooms } from "./mansion/device-rooms";
import { createRoomReflections } from "./mansion/reflections";

import { whenBakedReflectionsReady } from "./mansion/baked-reflections";
import { installFixtureLighting, keepFixtureLights } from "./mansion/lighting";
import { createEstateWeather } from "./mansion/weather";
import { estateAtmosphere } from "./mansion/atmosphere";
import { sampleRoomEnvironment } from "./mansion/environment-audio.ts";
import {audioVolume,groundFootstep} from "../audio-model.ts";
import { createDaylight } from "./mansion/daylight";
import { createTVOS } from "../tvos";
import { appleRenderScale, createDrawWatchdog, protectOverlay, createFrameMeter, createRoomDrawGate, hasPhoneVideo, isMobileScreen } from "../video-render";
import { ClippingGroup } from "three/webgpu";
import { applyTextureFiltering, openRoomRenderer, roomEffects } from "./renderer";
import {GRAPHICS_STATUS_MARKUP,refreshGraphicsStatus,isGraphicsNoop} from "../graphics-live-status.ts";
import { GRAPHICS_KEY, presetForDevice, REFLECTION_OPTIONS, loadGraphics, wantsRoomPostFX, wantsSunShadows } from "../graphics-settings";

import { createResolution } from "./resolution";
import {mountRoomCanvas,ensureRoomCanvas,replaceRoomCanvasSlot} from "./canvas-mount.ts";
import { createViewportTransaction } from "./viewport-transaction";
import { createTransparentCoverage } from "./transparent-coverage";
import { createPhotoMode } from "./photo-mode";
import { attachmentScale, estimateAttachmentBytes, rendererMemoryEstimate } from "./render-budget";
import { createRendererRecovery } from "./renderer-recovery";
import { createShaderWarmup } from "./shader-warmup";
import {createInteractionWarmup} from "./interaction-warmup.ts";
import {handsetShaderHints,handsetHintCamera} from "./handset-shader-hints.ts";
import { createInteractionGrid, reachableHit } from "./interaction-grid";
import { batchRoomGeometry } from "./scene-batching";
export let startWakeUp;
!function(){

;var $=function(s){return document.querySelector(s)},core=null;window.AU=AU;startWakeUp=async function(state){
  var stage=$("#stage"),glEl=ensureRoomCanvas(stage,()=>document.createElement("canvas")), mobile=isMobileScreen(navigator);
  core ||= openRoomRenderer(glEl,{mode:state.mode,p3:!!window.AV?.p3})
    .then(async ({output,canvas})=>{
      mountRoomCanvas($("#stage"),glEl,canvas);
      try {state.signal?.throwIfAborted();state.progress?.("geometry");return await buildRoom(output,canvas,mobile,state.mode,state.signal,state.progress); }
      catch(error) { runtimeSession?.abort(); await output.retire(); throw error; }
    })
    .catch(error=>{
      core=null;
      // The failed API/context cannot be reused on the next entry attempt.
      replaceRoomCanvasSlot(stage,()=>document.createElement("canvas"));
      console.error("Room renderer initialization failed",error);
      var info=$("#hint");
      info.textContent="The 3D renderer could not start. Reload in a WebGPU or WebGL 2 browser.";
      info.style.opacity=1;
      $("#black").style.opacity=0;
      throw error;
    });
  var ready=await core;state.signal?.throwIfAborted();
  window.dispatchEvent(new Event("mansion:room-ready"));
  return ready.start(state);
};function pad(n){return n<10?"0"+n:""+n}var runtimeSession;
async function buildRoom(output,glEl,mobileVideoBudget,displayMode,startupSignal,progress){
  runtimeSession?.abort();
  runtimeSession=new AbortController();
  const {signal:runtimeSignal}=runtimeSession;
  activateAppearanceWorld(runtimeSignal);
  const startingSession=runtimeSession,abortStartup=()=>startingSession.abort();
  startupSignal?.addEventListener("abort",abortStartup,{once:true});
  runtimeSignal.addEventListener("abort",()=>startupSignal?.removeEventListener("abort",abortStartup),{once:true});
  startupSignal?.throwIfAborted();
  addEventListener("pagehide",event=>{if(!event.persisted)runtimeSession.abort()},{signal:runtimeSignal});
  function schedule(task,delay){
    const id=setInterval(task,delay);
    runtimeSignal.addEventListener("abort",()=>clearInterval(id),{once:true});
    return id;
  }
  const {installLightProbes}=await import("./mansion/light-probes");
  var renderer=output.renderer, stage=$("#stage"), G=loadGraphics(mobileVideoBudget);
  const resolution=createResolution(G,mobileVideoBudget);
  window.addEventListener("reflection:detail-ready",()=>resolution.beginUpload(performance.now()),{signal:runtimeSignal});
  const viewportTransaction=createViewportTransaction(),warmStartingView=createShaderWarmup(),transparentCoverage=createTransparentCoverage();
  var compatibilityEffects=false,attachmentBytes=0,photoMode=null,photoRequested=0;
  function postEffectsEnabled(){
    return !compatibilityEffects&&wantsRoomPostFX(G.q,G.reflections,mobileVideoBudget,output.apple);
  }
  function sizeBuffer(w,h,dpr=devicePixelRatio||1){
    if(output.lost)return;
    const requested=resolution.ratio(w,h,dpr);
    const profile={samples:renderer.samples,hdr:output.hdr,effects:postEffectsEnabled(),
      advanced:postEffectsEnabled()&&G.q==="ultra"&&!mobileVideoBudget&&!output.hdr,mobile:mobileVideoBudget};
    const limited=attachmentScale(w,h,requested,profile,output.maxTextureDimension);
    const ratio=output.apple?appleRenderScale(w,h,limited):limited;
    if(renderer.getPixelRatio()!==ratio||glEl.width!==Math.floor(w*ratio)||glEl.height!==Math.floor(h*ratio)){
      renderer.setDrawingBufferSize(w,h,ratio);
      resolution.beginUpload(performance.now());
    }
    attachmentBytes=estimateAttachmentBytes(w,h,ratio,profile);
  }
  function flushViewport(now,force=false){
    viewportTransaction.report(innerWidth,LVH(),devicePixelRatio||1,now);
    if(output.lost)return;
    const next=viewportTransaction.take(now,force);
    if(next)sizeBuffer(next.width,next.height,next.dpr);
    else if(resolution.dirty&&!viewportTransaction.pending)sizeBuffer(innerWidth,LVH());
  }
var fpsEl=document.createElement("div");fpsEl.id="fpsm";document.body.appendChild(fpsEl);
var scene=new THREE.Scene;scene.background=new THREE.Color(0xa2b9ce);scene.fog=new THREE.Fog(0xa2b9ce,36,135);var camera=new THREE.PerspectiveCamera(70,1,.1,1800),fovBase=70,fz=1;var EYE=1.6,inter=[],interactionIndex=createInteractionGrid();camera.position.set(18,1.6,18.25);camera.rotation.order="YXZ";var L={room:1,desk:1,bed:1,tv:1,spk:0,bri:1,col:"warm"};var COL={warm:16769712,pink:16754898,lilac:13218815,blue:10275071,mint:11075545,rainbow:16777215};var toastEl=$("#toast"),toastT=0,standBtn=$("#stand");function toast(m){toastEl.textContent=m;toastEl.classList.add("on");clearTimeout(toastT);toastT=setTimeout(function(){toastEl.classList.remove("on")},1900)}function M(c,o){var m=new THREE.MeshPhysicalMaterial(Object.assign({color:c,roughness:.85},o||{}));o&&o.roughness>=.9&&(m.userData.fabric=1);return m}function glow(c){return new THREE.MeshBasicMaterial({color:c})}function C(rt,rb,h,x,y,z,mat,p){var m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,20),mat);m.position.set(x,y,z);(p||scene).add(m);m.userData.st=1;return m}var RBC={};function rbg(w,h,d,r){r=Math.min(r,.49*w,.49*h,.49*d);var key=[w,h,d,r].map(function(v){return v.toFixed(4)}).join();if(RBC[key])return RBC[key];var i,ix,iy,iz,a,b,c,l,g=new THREE.BoxGeometry(2,2,2,6,6,6),p=g.attributes.position,nr=g.attributes.normal,CC=[-1,-1,-1,0,1,1,1],OO=[-1,-.5,0,0,0,.5,1],ax=w/2-r,ay=h/2-r,az=d/2-r;for(i=0;i<p.count;i++){ix=Math.round(3*(p.getX(i)+1));iy=Math.round(3*(p.getY(i)+1));iz=Math.round(3*(p.getZ(i)+1));a=OO[ix];b=OO[iy];c=OO[iz];l=Math.sqrt(a*a+b*b+c*c)||1;a/=l;b/=l;c/=l;p.setXYZ(i,CC[ix]*ax+a*r,CC[iy]*ay+b*r,CC[iz]*az+c*r);nr.setXYZ(i,a,b,c)}return RBC[key]=g}function RB(w,h,d,x,y,z,mat,p,r){var m=new THREE.Mesh(rbg(w,h,d,null==r?Math.min(.022,.35*Math.min(w,h,d)):r),mat);m.position.set(x,y,z);(p||scene).add(m);m.userData.st=1;return m}var U=new THREE.SphereGeometry(1,18,12),GC={};function cyl(rt,rb,h,n){var k=[rt,rb,h,n].join();return GC[k]||(GC[k]=new THREE.CylinderGeometry(rt,rb,h,n||16))}function lathe(pts,n){return new THREE.LatheGeometry(pts.map(function(p){return new THREE.Vector2(p[0],p[1])}),n||24)}function PT(g,mat,x,y,z,p,rx,ry,rz){var m=new THREE.Mesh(g,mat);m.position.set(x,y,z);(rx||ry||rz)&&m.rotation.set(rx||0,ry||0,rz||0);(p||scene).add(m);m.userData.st=1;return m}function texFrom(sz,fn,rep){var c=document.createElement("canvas");c.width=c.height=sz;fn(c.getContext("2d"),sz);var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=8;return t}function grainTex(){return texFrom(256,function(x,n){x.fillStyle="#e2e2e2";x.fillRect(0,0,n,n);for(var i=0;i<150;i++){var g=150+90*Math.random()|0;x.strokeStyle="rgb("+g+","+g+","+g+")";x.lineWidth=.6+1.8*Math.random();x.beginPath();var y=Math.random()*n;x.moveTo(0,y);x.bezierCurveTo(.3*n,y+6*(Math.random()-.5),.6*n,y+6*(Math.random()-.5),n,y+4*(Math.random()-.5));x.stroke()}},1)}function rrPlane(w,h,r){var s=new THREE.Shape,x=-w/2,y=-h/2,g,p,uv,i;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.absarc(x+w-r,y+r,r,-Math.PI/2,0,!1);s.lineTo(x+w,y+h-r);s.absarc(x+w-r,y+h-r,r,0,Math.PI/2,!1);s.lineTo(x+r,y+h);s.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI,!1);s.lineTo(x,y+r);s.absarc(x+r,y+r,r,Math.PI,1.5*Math.PI,!1);g=new THREE.ShapeGeometry(s,10);p=g.attributes.position;uv=g.attributes.uv;for(i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);return g}
function DR(p,x,y,z,w,h,th,mat,hl,hy,td,out){var D=window.DRW||(window.DRW={L:[],step:function(){var n=performance.now(),i,d,k,e;for(i=0;i<D.L.length;i++){d=D.L[i];if(d.k<1){d.k=Math.min(1,(n-d.t0)/d.dur);k=d.k-1;e=d.open?1+1.9*k*k*k+.9*k*k:d.k<.5?4*d.k*d.k*d.k:1-Math.pow(2-2*d.k,3)/2;d.g.position.z=d.z+d.c0+(d.ct-d.c0)*e}}}}),g=new THREE.Group,tm=D.tm||(D.tm=woodM),cm=D.cm||(D.cm=M(1314829,{roughness:.9})),f=new THREE.Mesh(rbg(w,h,th,.007),mat),hd=new THREE.Mesh(cyl(.008,.008,hl,8),metalM),zc=-th/2-td/2,pc;g.position.set(x,y,z);(p||scene).add(g);g.add(f);hd.rotation.z=Math.PI/2;hd.position.set(0,hy,th/2+.012);g.add(hd);
function bx(bw,bh,bd,px,py,pz,m){var b=new THREE.Mesh(new THREE.BoxGeometry(bw,bh,bd),m);b.position.set(px,py,pz);g.add(b)}
bx(w-.05,.012,td,0,-h/2+.03,zc,tm);bx(.012,h-.07,td,w/2-.03,-.005,zc,tm);bx(.012,h-.07,td,-w/2+.03,-.005,zc,tm);bx(w-.05,h-.07,.012,0,-.005,-th/2-td,tm);
pc=new THREE.Mesh(new THREE.BoxGeometry(w-.012,h-.012,.0024),cm);pc.position.set(x,y,z-.0033);(p||scene).add(pc);
var d={g:g,z:z,c0:0,ct:0,k:1,t0:0,dur:500,open:!1};D.L.push(d);
sharedSwitch("desk:drawer:"+D.L.length,()=>d.open,moveDrawer);
hit(w,h,th+.1,0,0,0,g,"Drawer",2.6,()=>moveDrawer(!d.open));
function moveDrawer(open){d.open=open;d.c0=g.position.z-d.z;d.ct=d.open?out:0;d.k=0;d.t0=performance.now();d.dur=d.open?520:420;window.AU&&AU.drawer&&AU.drawer(g.getWorldPosition(new THREE.Vector3),d.open)}}
function buildDesk(dk){var drw=woodM;RB(2.4,.05,.8,0,.755,0,woodM,dk,.02);RB(2.3,.07,.7,0,.7,0,woodM,dk,.015);[[1.1,-.32],[1.1,.32]].forEach(function(q){PT(cyl(.032,.02,.72,12),woodM,q[0],.36,q[1],dk)});RB(.46,.64,.68,-.85,.35,0,woodM,dk,.02);[.5,.24].forEach(function(y){DR(dk,-.85,y,.345,.42,.24,.02,drw,.12,0,.45,.27)})}function buildTV(group){
  RB(2.32,1.31,.052,0,1.48,0,darkM,group,.014);
  RB(.6,.41,.07,0,1.48,-.055,metalM,group,.016);
}
function hit(w,h,d,x,y,z,p,n,r,f,targets=inter,staticTarget=false){var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({visible:!1}));m.position.set(x,y,z);(p||scene).add(m);m.userData={n:n,r:r,f:f};targets.push(m);if(targets===inter)interactionIndex.register(m,staticTarget?{x,z,halfWidth:w/2,halfDepth:d/2,range:r}:undefined);return m}var woodM=M(0x75513b,{roughness:.6}),pinkM=M(0xb5a590),darkM=M(2827312,{roughness:.5});
var grainT=grainTex(),metalM=M(14474468,{metalness:.9,roughness:.22}),brassM=M(14201706,{metalness:.85,roughness:.28});
woodM.map=grainT;woodM.userData.coat=.22;
var haloTexture;
function halo(x,y,z,size,parent,color){
  if(!haloTexture){
    var canvas=document.createElement("canvas");
    canvas.width=canvas.height=64;
    var context=canvas.getContext("2d"), radial=context.createRadialGradient(32,32,0,32,32,32);
    radial.addColorStop(0,"rgba(255,255,255,.85)");
    radial.addColorStop(.4,"rgba(255,255,255,.33)");
    radial.addColorStop(1,"rgba(255,255,255,0)");
    context.fillStyle=radial;
    context.fillRect(0,0,64,64);
    haloTexture=new THREE.CanvasTexture(canvas);
  }
  var material=new THREE.SpriteMaterial({map:haloTexture,color:color||16769712,transparent:true,
    depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false});
  var sprite=new THREE.Sprite(material);
  sprite.position.set(x,y,z);
  sprite.scale.set(size,size,1);
  parent.add(sprite);
  return sprite;
}
var daySample=createDaylight(), updateSky=installUrbanSky(scene), estateWeather=createEstateWeather(scene),atmosphere=estateAtmosphere(scene.fog);
var environmentSample=null, environmentAt=-Infinity, environmentZone=null;
function shadeKit(p,x,yb,z,Rb,Rt,h,col,key,own){var n=48,tk=.0035,pl=function(r0){var g=lathe([[r0(Rb),0],[r0(Rt),h]],n),a=g.attributes.position;for(var q=0;q<a.count;q++){var X=a.getX(q),Z=a.getZ(q),f=1+.018*Math.sin(28*Math.atan2(Z,X));a.setX(q,X*f);a.setZ(q,Z*f)}g.computeVertexNormals();return g};var o=M(col,{roughness:.93,side:THREE.DoubleSide,emissive:col,emissiveIntensity:0}),i=new THREE.MeshBasicMaterial({color:col,side:THREE.BackSide}),tr=M(col,{roughness:.8});o.color.multiplyScalar(.92);PT(pl(function(r){return r}),o,x,yb,z,p);PT(pl(function(r){return r-tk}),i,x,yb,z,p);[[Rb,0],[Rt,h]].forEach(function(e){PT(new THREE.TorusGeometry(e[0]-tk/2,.0045,6,n),tr,x,yb+e[1],z,p,Math.PI/2)});PT(new THREE.TorusGeometry(.35*Rt,.002,4,20),brassM,x,yb+h,z,p,Math.PI/2);for(var s=0;s<3;s++){var a=2.094*s;PT(cyl(.0018,.0018,.65*Rt,4),brassM,x+Math.cos(a)*.67*Rt,yb+h,z+Math.sin(a)*.67*Rt,p,0,-a,Math.PI/2)}var reg=function(){lamp(function(){return L[key]},function(c){o.emissiveIntensity=.55*c*(.5+.5*L.bri);own&&i.color.setHex(col).multiplyScalar(.2+.8*c)})};reg();return{o:o,i:i}}function lampKit(p,x,y0,z,bh,Rb,Rt,h,bc,sc,key){var cer=M(bc,{roughness:.28}),hb=.6*bh,rs=.55*Rb,nk=bh-.93*hb,ys=y0+bh,ht=ys+h+.012;PT(lathe([[0,0],[.5,0],[.55,.025],[.6,.2],[.66,.42],[.58,.62],[.36,.8],[.2,.88],[.16,.93],[0,.93]].map(function(v){return[v[0]*rs,v[1]*hb]}),40),cer,x,y0,z,p);PT(cyl(.03,.03,.008,24),brassM,x,y0+.004,z,p);PT(cyl(.008,.011,nk,12),brassM,x,y0+.93*hb+nk/2,z,p);PT(cyl(.016,.014,.035,16),brassM,x,ys-.005,z,p);[-1,1].forEach(function(sd){PT(cyl(.0022,.0022,ht-ys,6),brassM,x+sd*.33*Rt,(ys+ht)/2,z,p)});PT(U,brassM,x,ht+.012,z,p).scale.setScalar(.011);return shadeKit(p,x,ys,z,Rb,Rt,h,sc,key).i}var lamps=[];function lamp(t,ap){var o={cur:t(),t:t,ap:ap};lamps.push(o);ap(o.cur);return o}function warm(m,s){m.color.setRGB(s,.95*s,.8*s)}var legacyTargets=[], legacyHits=new THREE.Group();
function roomTarget(size,pos,label,range,available,action,parent,targets){
  var target=hit(size[0],size[1],size[2],pos.x,pos.y,pos.z,parent,label,range,action,targets,!parent||parent===scene);
  target.userData.available=available;
  return target;
}
installPartyCountdown();installHousePuzzle();
var home = createHouse({
  root:scene,
  sit:function(s){sit(s)},
  interact:roomTarget,
  interactInside:function(size,pos,label,range,available,action){
    roomTarget(size,pos,label,range,available,action,legacyHits,legacyTargets).updateMatrixWorld();
  }
});
var hubWeather = null;
var spkHalo,chairSpot={k:"chair",n:"desk chair",x:-1,y:1.2,z:2.66,yaw:Math.PI,pitch:-.28,out:{x:-1,z:2.05,yaw:Math.PI}};
var dk=new THREE.Group;
dk.position.set(-1,0,3.6);
dk.rotation.y=Math.PI;
scene.add(dk);buildDesk(dk);window.LAP=buildWorkstation(dk,camera,LVH);var cupG=new THREE.Group;cupG.position.set(.62,.775,.05);dk.add(cupG);var localCupFinish=pinkM.clone();bindFinish(localCupFinish,"cup");var cupB=new THREE.Mesh(lathe([[0,0],[.03,0],[.036,.003],[.04,.014],[.041,.06],[.04,.088],[.0385,.0905],[.0365,.088],[.0355,.06],[.034,.014],[.03,.009],[0,.009]],72),localCupFinish);cupB.userData.st=0;cupG.add(cupB);var cupH=new THREE.Mesh(new THREE.TorusGeometry(.022,.0065,10,24,1.1*Math.PI),localCupFinish);cupH.position.set(.046,.055,0);cupH.rotation.z=-.55*Math.PI;cupH.userData.st=0;cupG.add(cupH);var teaM=M(11561516,{roughness:.08}),teaP=new ClippingGroup,teaPl=new THREE.Plane(new THREE.Vector3(0,-1,0),0),teaB=new THREE.MeshBasicMaterial({color:13138478,side:THREE.BackSide}),teaG=lathe([[0,.0095],[.0295,.0095],[.0338,.0145],[.0348,.06],[.0358,.088],[0,.088]],48),teaS=new THREE.Mesh(teaG,teaM),teaS2=new THREE.Mesh(teaG,teaB);teaP.clippingPlanes=[teaPl];teaS.userData.st=0;teaS2.userData.st=0;teaP.add(teaS);teaP.add(teaS2);cupG.add(teaP);
var CUPF=.068,cupLv=CUPF,cupBusy=0,cancelSip=null,cupRet=0,cupR0=0,keepBtn=$("#keep"),CP0=new THREE.Vector3(.62,.775,.05),cUp=new THREE.Vector3(0,1,0),cAx=new THREE.Vector3(1,0,0),cQa=new THREE.Quaternion,cLast={p:new THREE.Vector3,q:new THREE.Quaternion,t:0},cvT=new THREE.Vector3;
function cupSet(l){teaP.visible=l>.02;if(!teaP.visible)return;cupG.updateWorldMatrix(!0,!1);var m=cvT.set(0,l,0).applyMatrix4(cupG.matrixWorld).y,i;for(i=-1;i<2;i+=2){cvT.set(0,.0895,.0385*i).applyMatrix4(cupG.matrixWorld);if(cvT.y-.002<m)m=cvT.y-.002}teaPl.constant=m}cupSet(cupLv);
function cupEs(k){k=Math.max(0,Math.min(1,k));return k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2}
function cupDesk(p,q){p.copy(CP0);dk.localToWorld(p);dk.getWorldQuaternion(q)}
function cupMouth(p,q){var y=camera.rotation.y,sn=Math.sin(y),cs=Math.cos(y);p.set(camera.position.x-.3*sn+.03*cs,camera.position.y-.12,camera.position.z-.3*cs-.03*sn);q.setFromAxisAngle(cUp,y)}
function cupSip(){if(cupBusy||echoOpen||tw)return;cupBusy=1;var audioTimer=setTimeout(function(){AU.sip()},1100),frame;cupRet=0;var lv0=cupLv,refill=lv0<.03,t0=performance.now(),pD=new THREE.Vector3,qD=new THREE.Quaternion,pM=new THREE.Vector3,qM=new THREE.Quaternion,p0=new THREE.Vector3,q0=new THREE.Quaternion,pR=new THREE.Vector3,qR=new THREE.Quaternion,tR=0,p=new THREE.Vector3,q=new THREE.Quaternion,tl=0,e,k;
cupDesk(p0,q0);scene.attach(cupG);var sb=standBtn.style;keepBtn.style.setProperty("--ac",sb.getPropertyValue("--ac")||"255,255,255");keepBtn.style.setProperty("--ab",sb.getPropertyValue("--ab")||"255,255,255");keepBtn.style.left="block"===sb.display?"calc(50% + 78px)":"50%";keepBtn.style.display="block";
function fin(){dk.attach(cupG);cupG.position.copy(CP0);cupG.quaternion.identity();cupSet(cupLv);keepBtn.style.display="none"}
cancelSip=function(){
  clearTimeout(audioTimer);cancelAnimationFrame(frame);
  fin();cupBusy=0;cancelSip=null;
};
function fr(now){e=now-t0;cupMouth(pM,qM);cupDesk(pD,qD);if(!cupRet&&e>=2400){cupRet=1;cupR0=now}
if(1===cupRet){pR.copy(cLast.p);qR.copy(cLast.q);tR=cLast.t;cupRet=2;cupR0=now}
if(2===cupRet){k=cupEs((now-cupR0)/800);p.lerpVectors(pR,pD,k);q.slerpQuaternions(qR,qD,k);tl=tR*(1-k);if(refill)cupLv=lv0+(CUPF-lv0)*k}
else if(e<800){k=cupEs(e/800);p.lerpVectors(p0,pM,k);q.slerpQuaternions(q0,qM,k);tl=0}
else{q.copy(qM);if(e<1350){k=cupEs((e-800)/550);tl=.95*k;p.copy(pM);p.y+=.02*k}else if(e<1900){k=cupEs((e-1350)/550);tl=.95+.08*Math.sin(Math.PI*k);p.copy(pM);p.y+=.02;if(!refill)cupLv=lv0-.009*k}else{k=cupEs((e-1900)/500);tl=.95*(1-k);p.copy(pM);p.y+=.02*(1-k)}}
cLast.p.copy(p);cLast.q.copy(q);cLast.t=tl;cupG.position.copy(p);cQa.setFromAxisAngle(cAx,tl);cupG.quaternion.copy(q).multiply(cQa);cupSet(cupLv);
if(2===cupRet&&k>=1){
  fin();
  audioTimer=setTimeout(function(){cupBusy=0;cancelSip=null},1000);
  return;
}
frame=requestAnimationFrame(fr)}frame=requestAnimationFrame(fr)}
keepBtn.onclick=function(){if(cupBusy&&!cupRet){cupRet=1}};
hit(.13,.16,.13,.62,.83,.05,dk,"Tea cup",2.4,cupSip);hit(.61,.35,.08,0,1.19,-.18,dk,"Desktop PC",2.6,function(){if(sitting&&"chair"===sitting.k){window.dispatchEvent(new CustomEvent("room:computer"));S.onComputer&&S.onComputer()}else sit(chairSpot)});var dshM=lampKit(dk,-.98,.78,-.24,.35,.12,.085,.15,16771816,16777215,"desk");var dlb=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),glow(16773840));dlb.position.set(-.98,1.15,-.24);dk.add(dlb);var dpl=new THREE.PointLight(16761466,.9,3.6);dpl.position.set(-.98,1.2,-.24);dk.add(dpl);var dh2=halo(-.98,1.15,-.24,.4,dk,16767392);hit(.3,.5,.3,-.98,1,-.24,dk,"Desk lamp",2.8,function(){tog("desk")});lamp(function(){return L.desk},function(c){var k=hdrK()?1.7:1.05;dpl.intensity=3.2*c*(.5+.5*L.bri);warm(dlb.material,(.12+.88*c)*(hdrK()?2.2:1.1));dshM.color.setRGB(1*(.18+.82*c)*(c>.02?.9*k:1),.96*(.18+.82*c)*(c>.02?.9*k:1),.9*(.18+.82*c)*(c>.02?.9*k:1));dh2.material.opacity=.4*c});C(.085,.095,.28,.85,.92,-.1,darkM,dk);C(.07,.07,.02,.85,1.065,-.1,M(4538444),dk);var led=new THREE.Mesh(new THREE.TorusGeometry(.06,.008,6,24),new THREE.MeshBasicMaterial({color:16744118}));led.rotation.x=Math.PI/2;led.position.set(.85,1.07,-.1);dk.add(led);spkHalo=halo(.85,1.07,-.1,.55,dk,16744118);C(.035,.035,.01,.85,.97,-.005,M(1380634),dk);hit(.24,.36,.24,.85,.93,-.1,dk,"Speaker",2.8,function(){tog("spk")});lamp(function(){return L.spk},function(c){led.material.color.setRGB(1*(.15+.85*c),.49*(.15+.85*c),.71*(.15+.85*c));spkHalo.material.opacity=.7*c});var deskChair=gamingChair();dk.add(deskChair);hit(.6,1.29,.62,0,.66,.85,dk,"Desk chair",2.9,function(){sit(chairSpot)});
;var tg=new THREE.Group;tg.position.set(-3.72,0,.5);tg.rotation.y=Math.PI/2;scene.add(tg);buildTV(tg);var tvsM=new THREE.MeshBasicMaterial({color:0x030407});var tvs=new THREE.Mesh(new THREE.PlaneGeometry(2.3,1.294),tvsM);tvs.position.set(0,1.48,.029);tg.add(tvs);var tl=new THREE.PointLight(12109055,.9,5);tl.position.set(0,1.48,.6);tg.add(tl);var tvh=halo(0,1.48,.12,3.4,tg,12109055);lamp(function(){return L.tv},function(c){tl.intensity=.45*c*(.5+.5*L.bri);tvh.material.opacity=.08*c});hit(2.34,1.33,.14,0,1.48,.035,tg,"TV",3.2,function(){if(!L.tv)tog("tv")});
var PHN=window.PHN={held:0,t:0,ta:0,root:null,tl:new THREE.Quaternion().setFromEuler(new THREE.Euler(-.22,0,0)),tp:new THREE.Vector3,tq:new THREE.Quaternion,cc:new THREE.Color,pv:0,mx:0,as:0,ss:1.2,sp:new THREE.Vector3,sq:new THREE.Quaternion};
(function(){var phoneDetail=phoneModelDetail(mobileVideoBudget);function rr(w,h,r){var s=new THREE.Shape,x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.absarc(x+w-r,y+r,r,-Math.PI/2,0,!1);s.lineTo(x+w,y+h-r);s.absarc(x+w-r,y+h-r,r,0,Math.PI/2,!1);s.lineTo(x+r,y+h);s.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI,!1);s.lineTo(x,y+r);s.absarc(x+r,y+r,r,Math.PI,1.5*Math.PI,!1);return s}
function slab(w,h,r,d,bv,mat,z,p){var g=new THREE.ExtrudeGeometry(rr(w-2*bv,h-2*bv,Math.max(.0005,r-bv)),{depth:d,bevelEnabled:bv>0,bevelThickness:bv,bevelSize:bv,bevelSegments:phoneDetail.slabBevel,curveSegments:phoneDetail.slabCurve});g.translate(0,0,-d/2);var m=new THREE.Mesh(g,mat);m.position.z=z||0;p.add(m);return m}
var W=.0746,H=.1566,D=.0078,BZ=.0017,R=BZ+.14*(W-2*BZ),root=new THREE.Group,ph=new THREE.Group;root.add(ph);
// iPhone 17 Pro style: aluminium unibody, full-width camera plateau, frosted glass back panel with logo, Camera Control.
var frameM=M(14145756,{metalness:.92,roughness:.28}),backM=M(13882328,{metalness:.8,roughness:.5}),glassM=M(15527665,{metalness:.1,roughness:.22}),scrM=M(263172,{metalness:.1,roughness:.06}),blk=M(0,{roughness:.15,metalness:.1}),l1=M(659996,{metalness:.7,roughness:.08}),l2=M(1317422,{metalness:.7,roughness:.05}),l3=M(1909056,{metalness:.6,roughness:.03}),l4=M(7173048,{roughness:.1}),l5=M(1515048,{metalness:.5,roughness:.1}),polM=M(15001064,{metalness:1,roughness:.12}),gl=M(329226,{metalness:.3,roughness:.04}),ink=M(7040371,{metalness:.5,roughness:.5}),sapM=M(12567240,{metalness:.6,roughness:.1});
function rr2(w,h,rt,rb){var s=new THREE.Shape,x=-w/2,y=-h/2;s.moveTo(x+rb,y);s.lineTo(x+w-rb,y);s.absarc(x+w-rb,y+rb,rb,-Math.PI/2,0,!1);s.lineTo(x+w,y+h-rt);s.absarc(x+w-rt,y+h-rt,rt,0,Math.PI/2,!1);s.lineTo(x+rt,y+h);s.absarc(x+rt,y+h-rt,rt,Math.PI/2,Math.PI,!1);s.lineTo(x,y+rb);s.absarc(x+rb,y+rb,rb,Math.PI,1.5*Math.PI,!1);return s}
function slab2(w,h,rt,rb,d,bv,mat,z,y){var g=new THREE.ExtrudeGeometry(rr2(w-2*bv,h-2*bv,Math.max(.0004,rt-bv),Math.max(.0004,rb-bv)),{depth:d,bevelEnabled:bv>0,bevelThickness:bv,bevelSize:bv,bevelSegments:phoneDetail.backBevel,curveSegments:phoneDetail.backCurve});g.translate(0,0,-d/2);var m=new THREE.Mesh(g,mat);m.position.set(0,y,z);ph.add(m);return m}
function bx(w,h,d,x,y,z,mat){var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);ph.add(m);return m}
// Body: frame, flat back plate, front glass, display, Dynamic Island.
slab(W,H,R,D-.0036,.0018,frameM,0,ph);
slab(W-.0036,H-.0036,R-.0018,.0004,0,backM,-D/2-.0002,ph);slab(W-.0012,H-.0012,R-.0006,.0003,0,blk,D/2+.0001,ph);
slab(W-2*BZ,H-2*BZ,R-BZ,.0003,0,scrM,D/2+.00015,ph);
var iy=H/2-BZ-.07926*(W-2*BZ);slab(.2297*(W-2*BZ),.0893*(W-2*BZ),.04465*(W-2*BZ),.0003,0,blk,D/2+.0004,ph).position.y=iy;
var fc=new THREE.Mesh(new THREE.CylinderGeometry(.0012,.0012,.0003,phoneDetail.frontCamera),M(790053,{metalness:.7,roughness:.05}));fc.rotation.x=Math.PI/2;fc.position.set(.0046,iy,D/2+.0007);ph.add(fc);
// Back: plateau across the top (flush with the sides), glass panel below.
var hp=.33*H,py=H/2-hp/2;slab2(W,hp,R,.0075,.0016,.0007,backM,-D/2-.0007,py);
var gh=H-hp-.0012-.005;slab2(W-.0088,gh,.0075,.0075,.0002,.0002,glassM,-D/2-.0005,H/2-hp-.0012-gh/2);
var ac=document.createElement("canvas");ac.width=ac.height=256;var ax=ac.getContext("2d");ax.scale(256/24,256/24);ax.fillStyle="#fff";ax.fill(new Path2D("M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"));
var at=new THREE.CanvasTexture(ac);at.anisotropy=8;var lg=new THREE.Mesh(new THREE.PlaneGeometry(.0155,.0155),M(16053751,{map:at,transparent:!0,alphaTest:.35,metalness:.5,roughness:.12}));lg.rotation.y=Math.PI;lg.position.set(0,-.023,-D/2-.00095);ph.add(lg);
// Camera system, as seen from the back: two lenses left, one centre, flash/LiDAR/mic right.
var PZ=-D/2-.0022,ringG=new THREE.TorusGeometry(.0088,.0005,phoneDetail.ringTube,phoneDetail.ringSegments),cyG={};
function cyl(r,h,mat,x,y){var k=r+"_"+h,ge=cyG[k]||(cyG[k]=new THREE.CylinderGeometry(r,r,h,phoneDetail.lensSegments)),m=new THREE.Mesh(ge,mat);m.rotation.x=Math.PI/2;m.position.set(x,y,PZ-h/2);ph.add(m);return m}
function lens(x,y){cyl(.0092,.0012,polM,x,y);cyl(.0083,.0016,gl,x,y);var t=new THREE.Mesh(ringG,polM);t.position.set(x,y,PZ-.0013);ph.add(t);
cyl(.0062,.0018,l1,x,y);cyl(.0044,.0019,l2,x,y);cyl(.0026,.002,l3,x,y);cyl(.0007,.0021,l4,x+.0009,y+.0009)}
lens(.0231,.0595);lens(.0231,.0392);lens(.0067,.0485);
var fx=-.0224;cyl(.0044,.0011,polM,fx,.0392);cyl(.0038,.0013,gl,fx,.0392);
var ft=new THREE.Mesh(new THREE.TorusGeometry(.0044,.0004,phoneDetail.ringTube,phoneDetail.ringSegments),polM);ft.position.set(fx,.0584,PZ-.001);ph.add(ft);cyl(.0043,.0008,polM,fx,.0584);cyl(.0038,.0011,gl,fx,.0584);cyl(.0016,.0012,l5,fx,.0584);cyl(.0006,.0004,gl,fx,.0485);
// Edges: antenna bands, ports, speaker holes, mic.
[1,-1].forEach(function(s){bx(.00025,.00028,.0046,s*(W/2-.00004),H/2-.1*H,0,ink);bx(.00025,.00028,.0046,s*(W/2-.00004),-H/2+.093*H,0,ink)});
bx(.0088,.0006,.0027,0,-H/2+.0001,0,gl);
var hg=new THREE.CylinderGeometry(.00035,.00035,.0006,10);[-1,1].forEach(function(s){for(var i=0;i<6;i++){var h=new THREE.Mesh(hg,gl);h.position.set(s*(.0108+i*.0012),-H/2+.0001,0);ph.add(h)}});
var th=new THREE.Mesh(hg,gl);th.position.set(.0149,H/2-.0001,0);ph.add(th);
// Buttons. Right: side button and Camera Control. Left: Action button and volume pair, SIM slot.
var pg=new THREE.Matrix4().set(0,0,1,0,1,0,0,0,0,1,0,0,0,0,0,1);
function btn(L,wd,out,s,y,mat){var g=new THREE.ExtrudeGeometry(rr(L-.0006,wd-.0006,(wd-.0006)/2*.96),{depth:out,bevelEnabled:!0,bevelThickness:.0002,bevelSize:.0003,bevelSegments:phoneDetail.buttonBevel,curveSegments:phoneDetail.buttonCurve});g.applyMatrix4(pg);var m=new THREE.Mesh(g,mat);m.rotation.y=s<0?Math.PI:0;m.position.set(s*(W/2-.0006),y,0);ph.add(m);return m}
btn(.016,.0026,.001,1,H/2-.34*H,polM);
btn(.0145,.0028,.0009,1,H/2-.68*H,polM);btn(.0116,.0013,.0011,1,H/2-.68*H,sapM);
btn(.0085,.0026,.001,-1,H/2-.222*H,polM);btn(.0135,.0026,.001,-1,H/2-.37*H+.00875,polM);btn(.0135,.0026,.001,-1,H/2-.37*H-.00875,polM);
bx(.0002,.0125,.0007,-W/2,H/2-.66*H,0,ink);
// Mobile uses baked local shading and fewer triangles; desktop retains full PBR.
batchPhoneParts(ph,mobileVideoBudget);
root.visible=false;
root.scale.setScalar(1.2);
scene.add(root);
PHN.root=root;
function pocketPose(){
  root.position.set(.075,-.26,-.22).applyMatrix4(camera.matrixWorld);
  root.quaternion.copy(camera.quaternion).multiply(PHN.tl);
}
PHN.lc=[[-(W/2-BZ),H/2-BZ],[W/2-BZ,H/2-BZ],[W/2-BZ,-(H/2-BZ)],[-(W/2-BZ),-(H/2-BZ)]];PHN.lz=D/2+.00045;PHN.cv=new THREE.Vector3;
// Fit the existing 3D model inside the visible part of the canvas. Scale the
// model and its distance together when the required close-up meets the near plane.
function fitMaximizedPhone(rect, vw, vh){
  var vp=window.visualViewport, left=rect.left, top=rect.top;
  var x0=vp?Math.max(left,vp.offsetLeft):left;
  var y0=vp?Math.max(top,vp.offsetTop):top;
  var x1=vp?Math.min(left+vw,vp.offsetLeft+vp.width):left+vw;
  var y1=vp?Math.min(top+vh,vp.offsetTop+vp.height):top+vh;
  var usableW=Math.max(1,x1-x0-6),usableH=Math.max(1,y1-y0-6);
  var projection=camera.projectionMatrix.elements;
  // Include the protruding buttons and the phone UI's side-button hit area.
  var fullWidth=Math.max(W+.0008,(W-2*BZ)*(1+28/393));
  var depth=Math.max(fullWidth*projection[0]*vw/(2*usableW),H*projection[5]*vh/(2*usableH));
  var scale=Math.max(1.2,(camera.near+.01)/depth),front=depth*scale;
  var x=(x0+x1-2*left-vw)/vw, y=(vh-(y0+y1-2*top))/vh;
  PHN.tp.set(x*front/projection[0],y*front/projection[5],-front-PHN.lz*scale).applyMatrix4(camera.matrixWorld);
  PHN.tq.copy(camera.quaternion);
  return scale;
}
PHN.step=function(){
  var n=performance.now(),dt=Math.min(.1,(n-PHN.t)/1e3);
  PHN.t=n;
  var hh=PHN.held?PHN.mx?2:1:0,P=window.PhoneIntro,project=!!(P&&P.active());
  if(!hh&&!PHN.pv&&!project&&(!PHN.as||n-PHN.as>=700)){
    root.visible=false;
    PHN.as=0;
    return;
  }
  if(!root.visible){ pocketPose(); root.visible=true; }
  var gr=hh===2||project?glEl.getBoundingClientRect():null;
  var vw=gr&&(gr.width||innerWidth),vh=gr&&(gr.height||LVH()),scale=1.2;
  if(hh!==PHN.pv){
    PHN.pocket=!hh||!PHN.pv;
    PHN.pv=hh;
    PHN.as=n;
    PHN.sp.copy(root.position);
    PHN.sq.copy(root.quaternion);
    PHN.ss=root.scale.x;
  }
  if(hh===2){
    scale=fitMaximizedPhone(gr,vw,vh);
  }else if(hh){
    var hd=Math.max(.15,.14*camera.projectionMatrix.elements[5]);PHN.tp.set(.008,-.03,-hd).applyMatrix4(camera.matrixWorld);
    PHN.tq.copy(camera.quaternion);
    if(!mobileVideoBudget)PHN.tq.multiply(PHN.tl);
  }else{
    PHN.tp.set(.075,-.26,-.22).applyMatrix4(camera.matrixWorld);
    PHN.tq.copy(camera.quaternion).multiply(PHN.tl);
  }
  var u=Math.min(1,(n-PHN.as)/(hh?800:700));
  if(u<1){
    var e=u*u*u*(u*(6*u-15)+10);
    root.position.lerpVectors(PHN.sp,PHN.tp,e);
    root.quaternion.copy(PHN.sq).slerp(PHN.tq,e);
    if(PHN.pocket){
      var arc=Math.sin(Math.PI*e);
      root.position.addScaledVector(PHN.cv.set(.055,.014,-.042).applyQuaternion(camera.quaternion),arc);
      root.rotateZ(-.23*arc);
      root.rotateX(-.17*arc);
    }
    root.scale.setScalar(PHN.ss+(scale-PHN.ss)*e);
  }else{
    var k=1-Math.exp(-dt*16);
    root.position.lerp(PHN.tp,k);
    root.quaternion.slerp(PHN.tq,k);
    root.scale.setScalar(root.scale.x+(scale-root.scale.x)*k);
  }
// Screen corners -> CSS px, so phone.ts can map the lock-screen DOM onto the 3D screen (matrix3d).
if(project){root.updateMatrixWorld(!0);var q=[],ok=!0,ox=gr.left,oy=gr.top,v=PHN.cv;for(var ci=0;ci<4;ci++){v.set(PHN.lc[ci][0],PHN.lc[ci][1],PHN.lz).applyMatrix4(root.matrixWorld).applyMatrix4(camera.matrixWorldInverse);if(v.z>-camera.near){ok=!1;break}v.applyMatrix4(camera.projectionMatrix);q.push([ox+(.5*v.x+.5)*vw,oy+(.5-.5*v.y)*vh])}PHN.projected=ok?q:null;if(PHN.held&&echoOpen)P.close()}
}
PHN.a1=[255,233,176];PHN.a2=[168,154,116];
PHN.post=function(){
  if(standBtn.style.display!=="block")return;
  var n=performance.now();
  if(n-PHN.ta<400)return;
  PHN.ta=n;
  var c=PHN.cc;
  if(L.col==="rainbow")c.setHSL(n/9000%1,.75,.7);
  else c.setHex(COL[L.col]||COL.warm);
  var hx=c.getHex(),tg=[hx>>16&255,hx>>8&255,hx&255];
var r=tg[0]/255,g=tg[1]/255,b=tg[2]/255,mx2=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx2-mn,hh=0;if(d>1e-4){hh=mx2===r?((g-b)/d+6)%6:mx2===g?(b-r)/d+2:(r-g)/d+4;hh/=6}var l=(mx2+mn)/2,s=d?d/(1-Math.abs(2*l-1)):0;s=Math.max(.4,Math.min(.75,1.2*s));
c.setHSL(hh,s,.8);var h1=c.getHex();c.setHSL(hh,Math.min(.85,s+.1),.42);var h2=c.getHex();
function lp(a,hx){var q=[hx>>16&255,hx>>8&255,255&hx];for(var i=0;i<3;i++)a[i]+=.35*(q[i]-a[i])}
lp(PHN.a1,h1);lp(PHN.a2,h2);standBtn.style.setProperty("--ac",PHN.a1.map(Math.round).join());standBtn.style.setProperty("--ab",PHN.a2.map(Math.round).join())}})();
var bd = new THREE.Group();
scene.add(bd);
var ed = new THREE.Group();
ed.position.set(.096, 0, .11);
bd.add(ed);

var weave = document.createElement("canvas");
weave.width = weave.height = 64;
var weaveCtx = weave.getContext("2d");
weaveCtx.fillStyle = "#726858";
weaveCtx.fillRect(0, 0, 64, 64);
for (var strand = -64; strand <= 128; strand += 16) {
  weaveCtx.lineWidth = 6;
  weaveCtx.strokeStyle = "#d4c6ac";
  weaveCtx.beginPath();
  weaveCtx.moveTo(strand, 0);
  weaveCtx.lineTo(strand + 64, 64);
  weaveCtx.stroke();
  weaveCtx.lineWidth = 4;
  weaveCtx.strokeStyle = "#9c8d74";
  weaveCtx.beginPath();
  weaveCtx.moveTo(strand, 0);
  weaveCtx.lineTo(strand - 64, 64);
  weaveCtx.stroke();
}
var hubWeave = new THREE.CanvasTexture(weave);
hubWeave.wrapS = hubWeave.wrapT = THREE.RepeatWrapping;
hubWeave.repeat.set(30, 6);
hubWeave.anisotropy = 8;
hubWeave.colorSpace = THREE.SRGBColorSpace;
var hubBase = new THREE.Mesh(
  new THREE.LatheGeometry([
    new THREE.Vector2(0, .004), new THREE.Vector2(.055, .004),
    new THREE.Vector2(.071, .009), new THREE.Vector2(.082, .018),
    new THREE.Vector2(.093, .034), new THREE.Vector2(.101, .053),
    new THREE.Vector2(.105, .073), new THREE.Vector2(.103, .082),
    new THREE.Vector2(.094, .086), new THREE.Vector2(0, .086)
  ], 64),
  M(0xffffff, {map:hubWeave, roughness:.94, emissive:0x544b3f, emissiveIntensity:.12})
);
hubBase.position.z = -.045;
ed.add(hubBase);
RB(.11, .046, .08, 0, .091, -.042, darkM, ed, .014);

var tilt = new THREE.Group();
tilt.position.set(0, .195, 0);
tilt.rotation.x = -.16;
ed.add(tilt);
RB(.336, .222, .042, 0, 0, -.003, M(0xbab5a9, {metalness:.56,roughness:.28}), tilt, .023);
var epb = new THREE.Mesh(rrPlane(.327, .212, .023), M(0x080b10, {roughness:.32}));
epb.position.z = .019;
tilt.add(epb);
var ep = new THREE.Mesh(rrPlane(.307, .192, .017), new THREE.MeshBasicMaterial({map:new THREE.TextureLoader().load(new URL("../assets/home-hub.webp", import.meta.url).href), toneMapped:false}));
ep.position.z = .0197;
tilt.add(ep);
var eh = halo(0, .195, .10, .5, ed, 0xadcfe5);
eh.material.opacity = .17;

hit(.36, .32, .23, 0, .163, 0, ed, "Home Hub", 2.8, openEcho);
var ns={material:lampKit(bd,-.16,0,-.12,.27,.14,.1,.2,15257816,16769712,"bed")};
var nl=new THREE.PointLight(16760688,.9,3.6);
nl.position.set(-.16,.275,-.12);
bd.add(nl);
var nh=halo(-.16,.325,-.12,.55,bd,16764816);
var nbulb=new THREE.Mesh(new THREE.SphereGeometry(.035,12,8),glow(16773840));
nbulb.position.set(-.16,.295,-.12);
bd.add(nbulb);
hit(.27,.43,.26,-.16,.23,-.12,bd,"Bedside lamp",2.8,function(){tog("bed")});
lamp(function(){return L.bed},function(c){var k=hdrK()?1.55:1.05;nl.intensity=2.4*c*(.5+.5*L.bri);ns.material.color.setRGB(1*(.2+.8*c)*(c>.02?k:1),.89*(.2+.8*c)*(c>.02?k:1),.69*(.2+.8*c)*(c>.02?k:1));warm(nbulb.material,(.12+.88*c)*(hdrK()?2.2:1.1));nh.material.opacity=.42*c});
;var pvx=0,pvz=0;
function collide(p,oldX,oldZ){home.move(p,oldX,oldZ)}
var POS={room:{x:0,y:2.4,z:0},desk:{x:-.02,y:1.15,z:3.4},bed:{x:2.1,y:.95,z:3.7},tv:{x:-3.7,y:1.1,z:.5},spk:{x:-1.85,y:.92,z:3.7}};function toggleCeiling(get,set,pos){
  var value=get()?0:1;
  set(value);
  AU.lamp(pos,value);
  refresh();
}
function tog(k){if(k==="room"){toggleCeiling(function(){return L.room},function(v){L.room=v},POS.room);return}L[k]=L[k]?0:1;"tv"===k?AU.tv(POS.tv,L[k]):AU.lamp(POS[k],L[k]);refresh()}var Sc={movie:function(){L.room=0;L.desk=0;L.bed=0;L.tv=1;L.col="blue";L.bri=.35},bed:function(){L.room=0;L.desk=0;L.bed=1;L.tv=0;L.spk=0;L.bri=.4},party:function(){L.room=0;L.desk=0;L.bed=0;L.tv=1;L.spk=1;L.col="rainbow";L.bri=1},morn:function(){L.room=1;L.desk=1;L.bed=1;L.tv=0;L.col="warm";L.bri=1},off:function(){L.room=L.desk=L.bed=L.tv=L.spk=0;}};var yaw=0,pitch=0,roll=0,awake=!1,sitting=null,tw=null,echoOpen=!1,keys={},headBob=0,lastPh=0,side=1;
var seatEntry=null,seatFloor=0,visualFloor=NaN,movement=movementOptions();
var systemMotion=matchMedia("(prefers-reduced-motion: reduce)");
function levelHorizon(){return movement.levelHorizon||document.documentElement.classList.contains("gentle-motion")||systemMotion.matches}
addEventListener("movement:preferences",()=>{movement=movementOptions();releaseMovement();},{signal:runtimeSignal});
function setFov(){camera.fov=fovBase*fz;camera.updateProjectionMatrix()}function ease(k){return k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2}function goTo(t,ms,cb,ez){tw={ez:ez,f:{x:camera.position.x,y:camera.position.y,z:camera.position.z,yaw:yaw,pitch:pitch,fz:fz,rz:roll},t:t,t0:performance.now(),ms:ms,cb:cb}}function twStep(now){var k=Math.min(1,(now-tw.t0)/tw.ms),e=(tw.ez||ease)(k),F=tw.f,T=tw.t;function mx(a,b){return a+(b-a)*e}null!=T.x&&(camera.position.x=mx(F.x,T.x));null!=T.y&&(camera.position.y=mx(F.y,T.y));null!=T.z&&(camera.position.z=mx(F.z,T.z));if(null!=T.yaw){var d=T.yaw-F.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));yaw=F.yaw+d*e}null!=T.pitch&&(pitch=mx(F.pitch,T.pitch));null!=T.rz&&(roll=mx(F.rz,T.rz));if(null!=T.fz){fz=mx(F.fz,T.fz);setFov()}if(k>=1){var cb=tw.cb;tw=null;cb&&cb()}}function cpos(y){return{x:camera.position.x,y:null==y?.1:y,z:camera.position.z}}function chairFit(s){
  var t=Math.tan(camera.fov*Math.PI/360),d=Math.max(1.02,1.37/(1.76*t*innerWidth/LVH()),.48/(1.6*t));
  var seat=dk.localToWorld(new THREE.Vector3(-.035,1.19,-.176+d));
  var out=dk.localToWorld(new THREE.Vector3(0,0,1.55));
  s.x=seat.x;s.y=seat.y;s.z=seat.z;s.yaw=dk.rotation.y;s.pitch=0;
  s.out={x:out.x,z:out.z,yaw:s.yaw};
}function sit(s){if(!(sitting||tw||echoOpen)){s.partyKey=partySeatKey(s.k==="chair"?dk.localToWorld(new THREE.Vector3(-.035,1.19,.844)):s);if(window.partySeatTaken?.(s.partyKey)){toast("This seat is occupied");return false} seatEntry={x:camera.position.x,y:camera.position.y,z:camera.position.z};seatFloor=home.physicalFloor;releaseMovement();sitting=s;if(s.k==="chair"){deskChair.visible=false;chairFit(s)}awake=!1;AU.rustle(cpos(.6),5);AU.creak(cpos(.4));AU.sit(cpos(.5));soundCaption("Seat settles");goTo({x:s.x,y:s.y,z:s.z,yaw:s.yaw,pitch:s.pitch,fz:s.fit?1:null},1e3,function(){standBtn.style.display="block"})}}function stand(){var s=sitting;if(s&&!tw){var exit=home.safeStandingSpot(s.out,seatEntry??{x:s.out.x,y:seatFloor+EYE,z:s.out.z},seatFloor);if(!exit){toast("No clear standing space. Open nearby doors or try again.");return;}deskChair.visible=true;standBtn.style.display="none";try{window.WinOS&&WinOS.close()}catch(e){}releaseMovement();AU.rustle(cpos(.6),4);soundCaption("Standing up");var floor=floorHeight(exit.x,exit.z,seatFloor);visualFloor=floor;goTo({x:exit.x,y:EYE+floor,z:exit.z,yaw:yaw,pitch:0,fz:s.fit?1:null},900,function(){sitting=null;seatEntry=null;awake=!0;pvx=pvz=0;AU.step("wood",cpos(0),.8)})}}standBtn.onclick=stand;var guideReady=false;var rc=new THREE.Raycaster,v2=new THREE.Vector2;function pick(cx,cy){v2.set(cx/innerWidth*2-1,-cy/LVH()*2+1);rc.setFromCamera(v2,camera);var player=camera.position,zone=houseZone(player.x,player.z);
var objects=interactionIndex.candidates(player.x,player.z).filter(function(object){return canInteract(object,player,zone)});
if(zone==="L1"&&home.legacyReady)for(var target of legacyTargets)if(canInteract(target,player,zone))objects.push(target);
return reachableHit(rc.intersectObjects(objects,!1))}var reachUntil=0;function tap(cx,cy){
  if(!(awake||sitting)||echoOpen||tw||photoMode?.active)return false;
  var h=pick(cx,cy);
  if(!h||h.distance>h.object.userData.r){
    var p=camera.position,zone=houseZone(p.x,p.z);
    if(zone===deviceRooms.active&&zone&&!housePower.on(zone)){
      var blocked=reachableHit(rc.intersectObjects(interactionIndex.candidates(p.x,p.z).filter(o=>o.userData.roomDevice),false));
      if(blocked){toast("Device unavailable · Room power is off");AU.click();soundCaption("Device unavailable · No room supply");}
    }
    return false;
  }
  const result=h.object.userData.f(h);
  if(result===false)return false;
  reachUntil=performance.now()+520;
  updateInteractionHint(h.object.userData.n,performance.now(),true);
  return true;
}function canInteract(obj,player,zone){
  if(obj.userData.available)return obj.userData.available(player);
  return !!obj.userData.roomDevice && zone===deviceRooms.active && housePower.on(zone);
}
var echoSave=null,eEl=$("#echo"),epg=$("#epg"),enav=$("#enav"),ePage="home";var IX={bulb:ico('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>'),spark:ico('<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z"/><path d="M19 15v4M17 17h4"/>'),tv:ico('<rect x="2" y="5" width="20" height="13" rx="2"/><path d="M8 21h8M12 18v3"/>'),spk:ico('<rect x="6" y="3" width="12" height="18" rx="3"/><circle cx="12" cy="14" r="3"/><circle cx="12" cy="7.5" r=".8"/>'),door:ico('<path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M4 21h16"/><circle cx="14.5" cy="12.5" r=".9"/>'),moon:ico('<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>'),film:ico('<rect x="3" y="10" width="18" height="11" rx="2"/><path d="M3 10l2.5-5 14-1-.5 6M8 5l-1.5 5M13 4.5L11.5 10"/>'),bed:ico('<path d="M3 19V6M3 15h18v4M21 15v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11.5" r="1.6"/>'),party:ico('<path d="M4 20l4-11 7 7z"/><path d="M13 5l1-2M17 8l2-1M16 12l3 1"/>'),sun:ico('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19"/>'),cloud:ico('<path d="M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 9a4.5 4.5 0 0 1 0 9z"/>'),x:ico('<path d="M6 6l12 12M18 6L6 18"/>')};function hubTime(d) {
  return d.toLocaleTimeString([], {hour:"numeric", minute:"2-digit", hour12:true}).replace(/\s*[AP]M$/i, "");
}
function hubDate(d) {
  return d.toLocaleDateString([], {weekday:"short", month:"short", day:"numeric"});
}
var weatherDue=0;
function ewxLoad() {
  if(document.hidden||performance.now()<weatherDue)return;
  weatherDue=performance.now()+600000;
  fetch("https://api.open-meteo.com/v1/forecast?latitude=40.728&longitude=-73.716&current=temperature_2m,weather_code,is_day&daily=temperature_2m_max,temperature_2m_min&temperature_unit=celsius&timezone=America%2FNew_York&forecast_days=1")
    .then(function(response) {
      if (!response.ok) throw new Error("Weather request failed");
      return response.json();
    })
    .then(function(data) {
      var current = data.current, code = current.weather_code;
      var readings = [current.temperature_2m, data.daily.temperature_2m_max[0], data.daily.temperature_2m_min[0]];
      if (!readings.every(Number.isFinite)) return;
      var labels = [[0,current.is_day ? "Sunny" : "Clear"],[2,"Partly cloudy"],[3,"Cloudy"],[48,"Fog"],[57,"Drizzle"],[67,"Rain"],[77,"Snow"],[82,"Rain showers"],[86,"Snow showers"],[99,"Thunderstorms"]];
      var match = labels.find(function(entry){return code <= entry[0]});
      hubWeather = {temp:Math.round(readings[0]), high:Math.round(readings[1]), low:Math.round(readings[2]), label:match?.[1] || "Current conditions", icon:code === 0 ? (current.is_day ? IX.sun : IX.moon) : IX.cloud};
      $("#ewx").innerHTML = hubWeather.icon + hubWeather.temp + "°";
      if (echoOpen && ePage === "home") render();
    })
    .catch(function(){});
}
$("#ewx").innerHTML = IX.cloud + "—";

$("#eexit").innerHTML = IX.x;
var NAV=[["home","Home"],["lights","Lights"],["dev","Devices"],["scn","Scenes"],["gfx","Graphics"],["av","Audio & Video"]];var COLS=[["warm","Warm","#ffe2b0"],["pink","Pink","#ffa8d2"],["lilac","Lilac","#c9b3ff"],["blue","Blue","#9cc8ff"],["mint","Mint","#a8ffd9"],["rainbow","Aurora","linear-gradient(90deg,#ff7eb6,#ffe08a,#8affc1,#7ab8ff,#c9a0ff)"]];function sw(on,a,t,s,dis){return'<button class="rw'+(dis?" dis":"")+'"'+(dis?" disabled":"")+' data-a="'+a+'"><span><b>'+t+"</b>"+(s?"<small>"+s+"</small>":"")+'</span><i class="sw'+(on?" on":"")+'"></i></button>'}function tile(a,ic,t,on,dis,status){return'<button class="tl'+(on?" on":"")+(dis?" dis":"")+'"'+(dis?" disabled":"")+' data-a="'+a+'"><em>'+ic+"</em><b>"+t+"</b><small>"+(status || (on?"On":"Off"))+"</small></button>"}function card(a,ic,t,s,bt){return'<div class="cd"><em>'+ic+"</em><b>"+t+"</b><small>"+s+'</small><button data-a="'+a+'">'+bt+"</button></div>"}
function hdrK(){return output.hdr}
function applyDetail(){var on=!!G.md,Wt=new THREE.Color(1,1,1),seen=new Set;scene.traverse(function(o){var m=o.material;m&&(Array.isArray(m)?m:[m]).forEach(function(mm){if(seen.has(mm)||!mm.isMeshPhysicalMaterial)return;seen.add(mm);var u=mm.userData,s;if(u.fabric){s=on?.55:0;var was=mm.sheen>0;mm.sheen=s;if(s){mm.sheenRoughness=.5;mm.sheenColor.copy(mm.color).lerp(Wt,.5)}was!==s>0&&(mm.needsUpdate=!0)}if(u.coat){var wc=mm.clearcoat>0;mm.clearcoat=on?u.coat:0;mm.clearcoatRoughness=.18;wc!==on&&(mm.needsUpdate=!0)}})})}
var setGalleryReflections;
scene.userData.prepareGallery=function(root){
  setGalleryReflections=root.userData.setReflectionMode;
  setGalleryReflections?.(G.reflections);
  applyAniso(root);
  // A gallery upload is not a quality reset: preserve the scale already
  // chosen under pressure while the new scene warms up.
  resolution.beginUpload(performance.now());
};
function applyAniso(root=scene){
  if(output.lost)return;
  applyTextureFiltering(root,renderer,Math.min(output.apple?8:16,Number(G.an)));
}
var sunShadowsFailed=false;
function applySunShadows(refresh=false){
  var enabled=!sunShadowsFailed&&wantsSunShadows(G.q,mobileVideoBudget,output.apple);
  if(!output.lost)renderer.shadowMap.enabled=enabled;
  home.setSunShadows(enabled&&!output.lost,refresh);
  glEl.dataset.sunShadows=enabled&&!output.lost?"cached":"off";
}
function dropSunShadows(){
  if(sunShadowsFailed||!renderer.shadowMap.enabled)return;
  sunShadowsFailed=true;
  renderer.shadowMap.enabled=false;
  applySunShadows();
}
function setGfx(k,v){
  if(isGraphicsNoop(G,k,v,mobileVideoBudget,compatibilityEffects))return;
  var reset=k==="q"||k==="res"||k==="drs";
  if(k==="fps"||k==="reflections")resolution.clearSamples();
  // Preserve the user's settings; only a new explicit preset/reflection
  // choice opts back in to post effects after a rendering failure.
  if(k==="q"||k==="reflections"){compatibilityEffects=false;reset=true;}
  if(k==="q") Object.assign(G,presetForDevice(v,mobileVideoBudget));
  else G[k]=["meter","drs","md"].includes(k)?+v:v;
  if(reset)resolution.reset(performance.now());
  if(k==="q"||k==="an")applyAniso();
  if(k==="q"||k==="md")applyDetail();
  if(k==="q")applySunShadows();
  if(k==="q"||k==="reflections"){
    roomReflections?.setMode(G.reflections);
    setGalleryReflections?.(G.reflections);
    if(G.reflections!=="high")effects?.dispose();
  }
  fpsEl.style.display=G.meter?"block":"none";
  try{localStorage.setItem(GRAPHICS_KEY,JSON.stringify(G))}catch(e){}
}function updateGraphicsStatus(){
  if(!echoOpen||ePage!=="gfx")return;
  refreshGraphicsStatus(epg,{
    preferences:G,native:output.native,hdr:output.hdr,hdrRequested:!!displayMode,lost:output.lost,
    width:glEl.width,height:glEl.height,ratio:output.lost?0:renderer.getPixelRatio(),
    effects:glEl.dataset.postEffects,
    effectsRequested:wantsRoomPostFX(G.q,G.reflections,mobileVideoBudget,false),
    advancedRequested:G.q==="ultra"&&!mobileVideoBudget&&!output.hdr
  });
}
function seg(k,t,o){
return'<div class="gp"><div class="lbl">'+t+'</div><div class="sg">'+o.map(function(x){return'<button class="'+(String(G[k])===x[0]?"on":"")+'" aria-pressed="'+(String(G[k])===x[0])+'" data-a="g:'+k+":"+x[0]+'">'+x[1]+"</button>"}).join("")+"</div></div>"}var AVx=window.AV||(window.AV={vol:"100",ambienceVol:"100",uiVol:"100",effectsVol:"100",mediaVol:"100",sfx:1,amb:1,thunder:0,spatial:1,hdrb:0,capt:0,hap:1,silent:0,p3:0,lowlat:1,surr:"auto",sr:"48",hrtf:0,plat:"pc"});function segA(k,t,o){return'<div class="gp"><div class="lbl">'+t+'</div><div class="sg">'+o.map(function(x){return'<button class="'+(String(AVx[k])===x[0]?"on":"")+'" data-a="av:'+k+":"+x[0]+'">'+x[1]+"</button>"}).join("")+"</div></div>"}function swA(k,t,s){return sw(AVx[k],"av:"+k+":"+(AVx[k]?0:1),t,s)}function sliderA(k,t){var percent=Math.round(audioVolume(AVx[k])*100);return '<div class="gp"><div class="lbl">'+t+' <span data-av-level="'+k+'">'+percent+'%</span></div><input type="range" min="0" max="100" step="1" data-av-range="'+k+'" aria-label="'+t+'" value="'+percent+'" style="width:100%"></div>'}
function avSet(k,v){AVx[k]=/^(vol|surr|sr|ambienceVol|uiVol|effectsVol|mediaVol)$/.test(k)?v:+v;try{localStorage.setItem("birthday-av2",JSON.stringify(AVx))}catch(e){}
if("vol"===k)AU.vol(audioVolume(v));
else if(/^(ambience|ui|effects|media)Vol$/.test(k)){
 const level=audioVolume(v);AU.category(k.slice(0,-3),level);
 if(k==="mediaVol")window.Studio?.engine?.sp?.setMediaVolume(level);
}else if("amb"===k)AU.amb(AVx.amb?1:0);
else if("hrtf"===k||"spatial"===k||"surr"===k){AU.audioRoute();if(k==="hrtf")window.Studio?.engine?.sp?.setHeadphoneMode(Boolean(AVx.hrtf&&AVx.plat==="pc"));}
else if("hdrb"===k)lamps.forEach(function(o){o.ap(o.cur)});
else if(/^(sr|lowlat|silent|p3)$/.test(k))toast("Restart to apply this setting")}
function avPage(){var P=AVx.plat,c3;c3="ios"===P?swA("hap","Haptic Feedback","Taptic Engine feedback on supported room taps")+swA("silent","Play Over Silent Switch","Keep sound on when the ringer is muted")+swA("p3","Vivid Colors (Display P3)","Richer colors on iPhone screens"):"and"===P?swA("lowlat","Low-Latency Audio","Faster sound response")+swA("p3","Vivid Colors (Display P3)","Richer colors on wide-gamut screens"):segA("surr","Speaker Layout",[["auto","Auto"],["stereo","Stereo"],["5.1","5.1"],["7.1","7.1"]])+segA("sr","Sample Rate",[["44","44.1 kHz"],["48","48 kHz"],["96","96 kHz"]])+swA("hrtf","Headphone Virtualization","Surround-style 3D sound on headphones");return'<div class="lt"><div class="col">'+sliderA("vol","Room volume")+sliderA("ambienceVol","Ambience")+sliderA("uiVol","Device UI")+sliderA("effectsVol","Effects")+sliderA("mediaVol","Media")+swA("sfx","Sound Effects","Room, lamp, drawer and TV sounds")+swA("amb","Ambient Room Sound","Soft night atmosphere outside")+swA("thunder","Distant Thunder","Optional low storm rolls during heavy rain; off by default")+'</div><div class="col">'+swA("spatial","Spatial Audio","3D positioned sound around the room")+swA("hdrb","HDR Highlight Boost","Brighter TV screen on HDR displays")+swA("capt","Captions","Shown on TV videos when available")+'</div><div class="col"><div class="lbl">'+{ios:"iPhone",and:"Android",pc:"PC"}[P]+' Options</div>'+c3+'<div class="lbl" style="font-size:10.5px;line-height:1.45">Some settings apply after restarting.</div></div></div>'}function gfxPage(){return'<div class="lt"><div class="col">'+seg("q","Quality Preset",[["low","Low"],["med","Medium"],["high","High"],["ultra","Ultra"]])+seg("res","Render Scale",[["auto","Auto"],["0.75","75%"],["1","100%"],["1.5","150%"],["2","200%"]])+'<div class="lbl">Auto adapts to screen density and quality. Manual percentages use CSS pixels within the preset’s pixel budget.</div></div><div class="col">'+seg("an","Texture Sharpness",[["1","Off"],["2","2×"],["4","4×"],["8","8×"],["16","16×"]])+seg("fps","Frame Rate Limit",[["0","Max"],["60","60 FPS"],["30","30 FPS"]])+'</div><div class="col">'+sw(G.drs,"g:drs:"+(G.drs?0:1),"Dynamic Resolution","Lowers the Render Scale automatically to keep the frame rate stable")+sw(G.meter,"g:meter:"+(G.meter?0:1),"FPS Counter","Shows frames per second on screen")+sw(G.md,"g:md:"+(G.md?0:1),"Material Detail","Fabric sheen and polished clearcoat on furniture and floors")+seg("reflections","Reflections",REFLECTION_OPTIONS)+'<div class="lbl">Reflections are baked per floor. High requests sharper reflections, contact shading and bloom where supported.</div>'+'</div>'+GRAPHICS_STATUS_MARKUP+'</div>'}function greet(d){var h=d.getHours();return h<12?"Good morning":h<18?"Good afternoon":"Good evening"}function hubDashboard(d) {
  ewxLoad();
  var weather = hubWeather;
  var scenes = [["morn","Good morning","Warm lights"],["movie","Movie night","Dim lights · TV on"],["bed","Bedtime","Quiet lighting"]];
  var sceneButtons = scenes.map(function(item) {
    return '<button type="button" data-a="scene:'+item[0]+'"><b>'+item[1]+'</b><small>'+item[2]+'</small></button>';
  }).join("");
  return '<div class="hub-home"><header class="hub-heading"><div><div id="hub-date">'+hubDate(d)+'</div><div id="ebig">'+hubTime(d)+'</div></div><div class="hub-greeting"><span class="hub-profile" aria-hidden="true">Z</span><div><span id="hub-greeting">'+greet(d)+'</span><small>Zaina</small></div></div></header>'+
    '<div class="hub-widgets"><section class="hub-widget hub-weather" aria-label="Weather"><h2>Bellerose</h2><div class="hub-temperature">'+(weather?.icon || IX.cloud)+'<strong>'+(weather ? weather.temp+'°' : '—')+'</strong></div><div>'+(weather?.label || 'Weather unavailable')+'</div><small>'+(weather ? 'H '+weather.high+'° · L '+weather.low+'° · Celsius' : 'New York')+'</small></section>'+
    '<section class="hub-widget hub-scenes" aria-label="Scenes"><h2>Scenes</h2>'+sceneButtons+'</section>'+
    '<section class="hub-widget hub-devices" aria-label="Home controls"><h2>Home</h2><div class="hub-controls">'+
    tile("party",IX.person||IX.bulb,"Watch party",false,false)+tile("room",IX.bulb,"Ceiling",L.room,false)+tile("desk",IX.bulb,"Desk lamp",L.desk)+tile("tv",IX.tv,"TV",L.tv)+
    '</div></section></div></div>';
}
function render(){if(echoOpen){var d=new Date,h="";h="home"===ePage?hubDashboard(d):"lights"===ePage?'<div class="lt"><div class="col">'+sw(L.room,"room","Ceiling light","",false)+sw(L.desk,"desk","Desk lamp")+sw(L.bed,"bed","Bedside lamp")+'</div><div class="col">'+""+'</div><div class="col"><div class="lbl">Brightness</div><input id="ebri" type="range" min="10" max="100" value="'+Math.round(100*L.bri)+'"><div class="lbl">Strip colour</div><div class="sws">'+COLS.map(function(c){return'<button class="cs'+(L.col===c[0]?" on":"")+'" data-a="col:'+c[0]+'" style="background:'+c[2]+'"><span>'+c[1]+"</span></button>"}).join("")+"</div></div></div>":"dev"===ePage?'<div class="dv">'+card("tv",IX.tv,"Bedroom TV",L.tv?"On":"Standby",L.tv?"Turn off":"Turn on")+card("spk",IX.spk,"Desk speaker",L.spk?"On · ready for audio":"Off",L.spk?"Turn off":"Turn on")+"</div>":"gfx"===ePage?gfxPage():"av"===ePage?avPage():'<div class="sc">'+[["movie",IX.film,"Movie night"],["bed",IX.bed,"Bedtime"],["party",IX.party,"Party"],["morn",IX.sun,"Good morning"],["off",IX.moon,"All off"]].map(function(s){return'<button class="tl" data-a="scene:'+s[0]+'"><em>'+s[1]+"</em><b>"+s[2]+"</b></button>"}).join("")+"</div>";epg.classList.remove("pg");if(epg.dataset.p===ePage&&epg.firstChild){var tmp=document.createElement("div");tmp.innerHTML=h;morph(epg.firstChild,tmp.firstChild)}else{epg.innerHTML=h;epg.dataset.p=ePage;epg.offsetWidth;epg.classList.add("pg")}enav.firstChild||(enav.innerHTML='<i id="npill"></i>'+NAV.map(function(n){return'<button data-a="nav:'+n[0]+'">'+n[1]+"</button>"}).join(""));var ni=0;[].forEach.call(enav.querySelectorAll("button"),function(b,j){var on=NAV[j][0]===ePage;b.classList.toggle("on",on);on&&(ni=j)});$("#npill").style.transform="translateX("+100*ni+"%)";tick1()}}function morph(a,b){if(a.nodeType===b.nodeType&&a.nodeName===b.nodeName)if(3!==a.nodeType){var i,t;for(i=a.attributes.length-1;i>=0;i--){t=a.attributes[i].name;b.hasAttribute(t)||a.removeAttribute(t)}
for(i=0;i<b.attributes.length;i++){t=b.attributes[i];a.getAttribute(t.name)!==t.value&&a.setAttribute(t.name,t.value)}if(a.childNodes.length===b.childNodes.length)for(i=0;i<b.childNodes.length;i++)morph(a.childNodes[i],b.childNodes[i]);else a.innerHTML=b.innerHTML}else a.nodeValue!==b.nodeValue&&(a.nodeValue=b.nodeValue);else a.replaceWith(b)}function tick1(){if(document.hidden)return;if(echoOpen)ewxLoad();updateGraphicsStatus();if(hubIdle)hubSync();if(echoOpen){var d=new Date,t=pad(d.getHours())+":"+pad(d.getMinutes());$("#eclk").textContent=t;var b=$("#ebig");if(b){b.textContent=hubTime(d);$("#hub-date").textContent=hubDate(d);$("#hub-greeting").textContent=greet(d)}}}function refresh(){render()}eEl.addEventListener("click",function(e){var b=e.target.closest("[data-a]");if(b){var a=b.getAttribute("data-a").split(":"),k=a[0],v=a[1];AU.click();if("party"===k){window.dispatchEvent(new Event("mansion:party-settings"));return}if("nav"===k)ePage=v;else"col"===k?L.col=v:"g"===k?setGfx(v,a[2]):"av"===k?avSet(v,a[2]):"scene"===k?function(){Sc[v]()}():null!=L[k]&&(L[k]=L[k]?0:1);render();if("nav"!==k){var el=epg.querySelector('[data-a="'+b.getAttribute("data-a")+'"]');if(el){el.classList.remove("bmp");el.offsetWidth;el.classList.add("bmp")}}}});eEl.addEventListener("input",function(e){
 if("ebri"===e.target.id)L.bri=e.target.value/100;
 const key=e.target.dataset.avRange;
 if(/^(vol|ambienceVol|uiVol|effectsVol|mediaVol)$/.test(key||"")){
  avSet(key,e.target.value);
  const label=epg.querySelector('[data-av-level="'+key+'"]');if(label)label.textContent=e.target.value+"%";
 }
});function hubPose(){var n=new THREE.Vector3(0,0,1).applyQuaternion(ep.getWorldQuaternion(new THREE.Quaternion)),fz=.42,w=innerWidth,h=LVH(),px=w<h?Math.min(.92*h,1.46*w):Math.min(.92*w,1.44*h),d=.307*h/(2*Math.tan(fovBase*fz*Math.PI/360)*px),p=ep.getWorldPosition(new THREE.Vector3).addScaledVector(n,d);return{x:p.x,y:p.y,z:p.z,yaw:Math.atan2(n.x,n.z),pitch:-Math.asin(n.y),rz:w<h?Math.PI/2:0,fz:fz}}
// Pin the Hub's 512x320 DOM interface onto the four projected corners of the 3D screen.
/* Idle Hub: show the real DOM dashboard on the wall panel, so it is sharp and HDR. It repaints only when its content changes. */
var hubIdle=!1,hubKey="",hubT=0,hubIW=0,hubClk=null,hubCt=null,hubWall=ep.material.map;
// Idle clock face: one small canvas texture redrawn once a minute. No DOM is built, projected or composited until the Hub is opened.
function hubSync(){var k=hubTime(new Date);if(k===hubKey&&hubClk)return;hubKey=k;if(!hubClk){hubClk=document.createElement("canvas");hubClk.width=1024;hubClk.height=640;hubCt=new THREE.CanvasTexture(hubClk);hubCt.anisotropy=8;hubCt.generateMipmaps=!1;hubCt.minFilter=THREE.LinearFilter}var x=hubClk.getContext("2d"),fs=143.36;x.setTransform(2,0,0,2,0,0);x.fillStyle="#000";x.fillRect(0,0,512,320);x.font="300 "+fs+"px "+getComputedStyle(eEl).fontFamily;"letterSpacing"in x&&(x.letterSpacing=-.065*fs+"px");x.textAlign="center";x.textBaseline="middle";x.fillStyle="#fff";x.fillText(k,256,160);hubIW=x.measureText(k).width;hubCt.needsUpdate=!0}
function hubShow(on){if(on===hubIdle)return;hubIdle=on;if(on){hubKey="";hubSync()}ep.material.map=on?hubCt:hubWall;ep.material.color.setHex(16777215);ep.material.needsUpdate=!0}
function hubOff(e){for(var x=0,y=0,s=$("#escr"),n=e;n&&n!==s;n=n.offsetParent)x+=n.offsetLeft,y+=n.offsetTop;return{x:x,y:y,w:e.offsetWidth}}
function hubFly(a){var b=$("#ebig");if(a&&b&&a.w){var z=hubOff(b),s=b.style;s.transition="none";s.transformOrigin="0 0";s.transform="translate("+(a.x-z.x)+"px,"+(a.y-z.y)+"px) scale("+a.w/z.w+")";b.offsetWidth;s.transition="transform 1.15s cubic-bezier(.22,1,.3,1)";s.transform="none";eEl.classList.add("fl");setTimeout(function(){s.transition=s.transform=s.transformOrigin="";eEl.classList.remove("fl")},1700)}}
function hubGate(){if(!housePower.on(deviceRooms.active)||!(awake||sitting)||tw||cupBusy||window.WINFULL||(window.PHN&&PHN.held)||!deviceRooms.isBedroom(houseZone(camera.position.x,camera.position.z)))return!1;var d=camera.position.clone().sub(ep.getWorldPosition(new THREE.Vector3));return d.length()<6&&d.dot(new THREE.Vector3(0,0,1).applyQuaternion(ep.getWorldQuaternion(new THREE.Quaternion)))>0}
var nextHubTick=0;
function hubStep(){
  var now=performance.now();
  if((hubIdle||echoOpen)&&now>=nextHubTick){nextHubTick=now+1000;tick1()}
if(!echoOpen){var hn=performance.now();if(hn-hubT<250)return;hubT=hn}ep.updateWorldMatrix(!0,!1);camera.updateMatrixWorld();if(!echoOpen){var on=hubGate()&&[[-1,1],[1,1],[1,-1],[-1,-1]].every(function(c){return new THREE.Vector3(.1535*c[0],.096*c[1],0).applyMatrix4(ep.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z<-camera.near});hubShow(on);return}var W=innerWidth,H=LVH(),q=[[-1,1],[1,1],[1,-1],[-1,-1]].map(function(c){var v=new THREE.Vector3(.1535*c[0],.096*c[1],0).applyMatrix4(ep.matrixWorld).project(camera);return[(.5*v.x+.5)*W,(.5-.5*v.y)*H]}),p0=q[0],p1=q[1],p2=q[2],p3=q[3],dx1=p1[0]-p2[0],dx2=p3[0]-p2[0],dx3=p0[0]-p1[0]+p2[0]-p3[0],dy1=p1[1]-p2[1],dy2=p3[1]-p2[1],dy3=p0[1]-p1[1]+p2[1]-p3[1],den=dx1*dy2-dx2*dy1,g=(dx3*dy2-dx2*dy3)/den,k=(dx1*dy3-dx3*dy1)/den;if(!Number.isFinite(g)||!Number.isFinite(k)||Math.abs(den)<.001)return;$("#escr").style.transform="matrix3d("+[(p1[0]-p0[0]+g*p1[0])/512,(p1[1]-p0[1]+g*p1[1])/512,0,g/512,(p3[0]-p0[0]+k*p3[0])/320,(p3[1]-p0[1]+k*p3[1])/320,0,k/320,0,0,1,0,p0[0],p0[1],0,1].join(",")+")"}
function openEcho(){if(!(echoOpen||tw||sitting)){var fa=hubIdle&&hubIW?{x:(512-hubIW)/2,y:90.47,w:hubIW}:null;hubShow(!1);$("#escr").style.filter="";echoOpen=!0;awake=!1;standBtn.style.display="none";echoSave={x:camera.position.x,y:camera.position.y,z:camera.position.z,yaw:yaw,pitch:pitch};AU.chime();ePage="home";epg.dataset.p="";render();hubStep();eEl.classList.add("on");hubFly(fa);goTo(hubPose(),1200)}}function hubBack(){var b=$("#ebig");eEl.classList.add("bk");if(!b||!hubIW)return;var z=hubOff(b),t=b.style;t.transformOrigin="0 0";t.transition="transform .95s cubic-bezier(.65,0,.35,1)";t.transform="translate("+((512-hubIW)/2-z.x)+"px,"+(90.47-z.y)+"px) scale("+hubIW/z.w+")"}
function closeEcho(){if(echoOpen&&!tw){AU.click();var s=echoSave;hubBack();goTo({x:s.x,y:s.y,z:s.z,yaw:s.yaw,pitch:s.pitch,rz:0,fz:1},1100,function(){eEl.classList.remove("on","bk");var b=$("#ebig");b&&(b.style.transition=b.style.transform=b.style.transformOrigin="");echoOpen=!1;awake=!0;pvx=pvz=0})}}$("#eexit").onclick=closeEcho;eEl.addEventListener("click",function(e){e.target===eEl&&closeEcho()});addEventListener("keydown",function(event){if(event.key==="Escape"&&eEl.classList.contains("on"))closeEcho()});function resize(force=false){var w=innerWidth,h=LVH(),a=w/h;viewportTransaction.report(w,h,devicePixelRatio||1,performance.now());if(force)flushViewport(performance.now(),true);camera.aspect=a;fovBase=a<1?Math.min(104,2*Math.atan(Math.tan(.7)/a)*180/Math.PI):70;setFov();sitting&&"chair"===sitting.k&&!tw&&!photoMode?.active&&(chairFit(sitting),goTo({x:sitting.x,y:sitting.y,z:sitting.z,yaw:seatedYaw(yaw,sitting.yaw),pitch:Math.max(-.9,Math.min(.7,pitch))},500))}addEventListener("keydown",function(e){if(!typing(e)&&!studioFocus&&!echoOpen&&!window.WINFULL&&!PHN.held&&!photoMode?.active)updateMovementKey(keys,e.code,true,movement.toggleWalk,e.repeat)},{signal:runtimeSignal});addEventListener("keyup",function(e){updateMovementKey(keys,e.code,false,movement.toggleWalk)},{signal:runtimeSignal});addEventListener("blur",releaseMovement,{signal:runtimeSignal});addEventListener("room:computer",releaseMovement,{signal:runtimeSignal});addEventListener("room:computer-closed",releaseMovement,{signal:runtimeSignal});addEventListener("room:modal-open",releaseMovement,{signal:runtimeSignal});document.addEventListener("focusin",e=>{if(e.target?.closest?.("input,textarea,select,[contenteditable],dialog[open]"))releaseMovement();},{signal:runtimeSignal});var acceptedHapticTap=false;
var hapticLayer=AVx.plat==="ios"?mountRoomHaptics(stage,function(){
  var accepted=acceptedHapticTap;
  acceptedHapticTap=false;
  return accepted;
},function(){return !!AVx.hap}):null;
function canDrawPhone(){
  return (awake||sitting)&&!tw&&!echoOpen&&!cupBusy&&!window.WINFULL&&!studioFocus&&!photoMode?.active&&
    !window.PhoneIntro?.active()&&!document.querySelector("dialog[open],#winmsg.on");
}
const gesture=createPointerGesture();
pocketControls(stage,canDrawPhone,()=>gesture.cancel(),()=>{
  const phone=window.PhoneIntro;
  if(!phone)return;
  if(PHN.held){phone.close();return}
  if(!canDrawPhone())return;
  if(document.pointerLockElement===stage)document.exitPointerLock();
  releaseMovement();
  AU.click();
  PHN.held=1;
  try{phone.open(()=>{PHN.held=0})}
  catch(error){PHN.held=0;try{phone.close()}catch{};console.warn("Phone open failed",error);toast("Phone could not open. Try again.")}
},()=>window.dispatchEvent(new Event("party:chat")));
window.addEventListener("party:chat-open",()=>{photoMode?.close();releaseMovement()},{signal:runtimeSignal});
var mdx=0,mdy=0,mlOk=matchMedia("(pointer:fine)").matches&&!/Mobi|Android|iPhone|iPad/.test(navigator.userAgent);
bindPointerGesture(stage,runtimeSignal,gesture,{
  beforeDown(e){
    acceptedHapticTap=false;
    if(photoMode?.active)return false;
    if(e.pointerType!=="mouse"||!mlOk||!(awake||sitting)||echoOpen||tw)return true;
    if(document.pointerLockElement===stage){
      var br=stage.getBoundingClientRect(),x=br.left+br.width/2,y=br.top+br.height/2,hh=pick(x,y),nn=hh&&hh.object.userData&&hh.object.userData.n||"";
      tap(x,y);
      if(/phone|tv|laptop|hub|screen|echo|note|card|photo/i.test(nn))setTimeout(()=>{if(document.pointerLockElement===stage)document.exitPointerLock()},60);
    }else try{stage.requestPointerLock()?.catch(()=>{mlOk=false})}catch(x){mlOk=false}
    return false;
  },
  draggable:()=>!!(awake||sitting)&&!photoMode?.active,
  captureTarget:e=>e.target===hapticLayer?hapticLayer:stage,
  onTap(point){
    var interacted=tap(point.x,point.y);
    acceptedHapticTap=point.haptic&&interacted;
  },
});
document.addEventListener("pointerlockchange",function(){mdx=mdy=0;gesture.cancel();if(document.pointerLockElement!==stage)keys={};},{signal:runtimeSignal});
document.addEventListener("mousemove",function(e){if(document.pointerLockElement===stage){mdx+=e.movementX;mdy+=e.movementY}},{signal:runtimeSignal});
var last=performance.now();function surface(){
  var p=camera.position,zone=houseZone(p.x,p.z);
  if(zone==="quiet")return quietDeckSurface(p.x,p.z);
  if(zone==="grounds"||zone==="campus")return groundFootstep(p.x,p.z);
  if(zone==="speaker-gallery"||zone==="elevator")return "steel";
  if(zone==="fitness"||zone==="arcade"||zone==="terrace"||zone==="chef")return "tile";
  if(zone==="reception")return "tile";
  if(zone==="art"||zone==="workshop")return "tile";
  if(zone==="screening")return "rug";
  if(zone==="spa"||zone==="archive"||zone==="gallery"||zone==="conservatory"||zone==="wellness"||zone==="observatory"||zone==="atelier"||zone==="court"||zone==="library"||zone==="koi"||zone==="chess"||zone==="greenhouse")return "tile";
  return zone==="auditorium"?"rug":zone==="foyer"?"tile":"wood";
}
var studioFocus = null;
function fitStudioMonitor(){
  var view=studioFocus, portrait=camera.aspect<1;
  var aspect=portrait ? 1/camera.aspect : camera.aspect;
  var height=Math.max(.66,1.18/aspect)/.94;
  var vertical=portrait ? height/camera.aspect : height;
  var fov=2*Math.atan(vertical/(2*1.26))*180/Math.PI;
  var pixels=(portrait ? innerWidth : LVH())/height;
  view.screen.style.transform="translate(-50%,-50%) rotate("+(portrait?90:0)+"deg) scale("+(1.18*pixels/(+view.screen.dataset.base||960))+")";
  var normal=view.mesh.getWorldDirection(new THREE.Vector3());
  var eye=view.mesh.getWorldPosition(new THREE.Vector3()).addScaledVector(normal,1.26);
  return {x:eye.x,y:eye.y,z:eye.z,yaw:Math.atan2(normal.x,normal.z),pitch:view.pitch||0,rz:portrait?Math.PI/2:0,fz:fov/fovBase};
}
function leaveStudioMonitor(){
  if(!studioFocus)return;
  var view=studioFocus;
  studioFocus=null;
  if(!view.screen.hidden)view.freeze?.();
  view.screen.hidden=true;
  view.close();
  goTo(view.previous,420,function(){awake=true});
}
addEventListener("studio:focus",function(event){
  if(studioFocus||tw||!awake)return;
  if(document.pointerLockElement)document.exitPointerLock();
  studioFocus=event.detail;
  studioFocus.focus?.();
  studioFocus.previous={x:camera.position.x,y:camera.position.y,z:camera.position.z,yaw:yaw,pitch:pitch,rz:roll,fz:fz};
  awake=false;
  releaseMovement();
  var view=studioFocus;
  goTo(fitStudioMonitor(),460,function(){
    if(studioFocus!==view)return;
    view.screen.hidden=false;
    view.screen.focus();
  });
});
addEventListener("studio:leave",leaveStudioMonitor);
watchView(stage,runtimeSignal,function(){
  gesture.cancel();
  mdx=mdy=0;
  resize();
  if(echoOpen)goTo(hubPose(),300);
  if(!studioFocus)return;
  var pose=fitStudioMonitor();
  if(tw)tw.t=pose;
  else {roll=pose.rz;fz=pose.fz;setFov()}
});
var roomDrawDue=createRoomDrawGate(), frameMeter=createFrameMeter(), wasLegacy=false, roomHadPower=false;
var previousFrameStats=frameMeter.stats;
let interactionWarmup,lastWarmInput=performance.now();
function handsetWarmEligible(zone){
  const stats=frameMeter.stats,limit=Number(G.fps)||60,expected=Math.min(60,limit);
  return output.native&&!output.hdr&&!output.apple&&!mobileVideoBudget&&!output.lost&&!postEffectsEnabled()&&
    !warmStartingView.active(renderer)&&!document.hidden&&awake&&!sitting&&!tw&&!echoOpen&&!studioFocus&&!cupBusy&&!window.WINFULL&&!photoMode?.active&&
    !PHN.held&&!window.PhoneIntro?.active()&&!PHN.root.visible&&!gesture.drag()&&Math.hypot(pvx,pvz)<.025&&
    !Object.values(keys).some(Boolean)&&performance.now()-lastWarmInput>=950&&!tv.hasVideo()&&!hasPhoneVideo()&&
    !home.cinema.visible&&houseZone(camera.position.x,camera.position.z)===zone&&
    output.backlog.pending<=1&&stats.fps>=Math.min(45,expected*.9)&&stats.worstMs<=Math.max(38,1600/expected)&&
    stats.queueMs<=42&&stats.simulationMs+stats.submissionMs<=11;
}
function releaseMovement(){
  keys={};gesture.cancel();mdx=mdy=pvx=pvz=0;
  if(!studioFocus&&!tw&&!echoOpen)roll=0;
}
document.addEventListener("visibilitychange",function(){
  interactionWarmup?.pause();lastWarmInput=performance.now();
  releaseMovement();
  last=performance.now();
  frameMeter.reset();
  resolution.clearSamples();
},{signal:runtimeSignal});
const stalled=createDrawWatchdog();
const syncTV=protectOverlay("TV",tvStep);
const syncHub=protectOverlay("Home Hub",hubStep);
const syncPhone=protectOverlay("Phone",()=>PHN.step());
const placePhone=protectOverlay("Phone display",()=>{
  if(PHN.projected!==undefined)window.PhoneIntro?.place(PHN.projected);
});
const syncAccent=protectOverlay("Seat",()=>PHN.post());
document.addEventListener("visibilitychange",()=>stalled(0,false),{signal:runtimeSignal});
function requestPhoto(){
  if(!photoMode||photoMode.active)return;
  if(PHN.held||window.PhoneIntro?.active()){
    photoRequested=performance.now()+3500;
    window.PhoneIntro?.close();
    return;
  }
  if(!photoMode.open())toast("Finish the current activity before opening photo mode.");
}
function tick(now){
if(runtimeSignal.aborted)return;
requestAnimationFrame(tick);
if(document.hidden){photoRequested=0;return;}
housePower.updateLighting(now);
if(photoRequested){
  if(now>photoRequested){photoRequested=0;toast("Close the handset before opening photo mode.")}
  else if(!PHN.held&&!window.PhoneIntro?.active()){
    photoRequested=0;requestPhoto();
  }
}
var cpuStart=performance.now();
var videoBudget=mobileVideoBudget&&(hasPhoneVideo()||tv.hasVideo()||PHN.held||window.PhoneIntro?.active());
var limit=videoBudget?30:(+G.fps||0);
if(mobileVideoBudget&&studioFocus&&!tw)limit=Math.min(limit||30,30);
var canDraw=(awake||sitting||echoOpen||tw||studioFocus)&&!window.WINFULL;
if(!canDraw){
  frameMeter.reset();
  resolution.clearSamples();
}
var rawDt=Math.max(0,(now-last)/1000),dt=Math.min(rawDt,.05),spd=0;
last=now;
window.updatePartyAvatars?.(dt);
var drag=gesture.drag();
document.pointerLockElement===stage&&(!(awake||sitting)||echoOpen||window.PhoneIntro&&PhoneIntro.active&&PhoneIntro.active())&&document.exitPointerLock();if(photoMode?.active){photoMode.step(dt);mdx=mdy=0;}else if(tw)twStep(now);else if(awake){var walkDt=rawDt<.25?Math.min(rawDt,.12):0;var f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0),s=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),yr=0;if(drag){var dx=(drag.x-drag.x0)/(.22*innerWidth)*movement.lookSensitivity,dy=(drag.y-drag.y0)/(.18*LVH())*movement.walkSensitivity;dx=stick(dx)
;dy=stick(dy);yr=1.6*-dx;yaw+=yr*walkDt;f-=dy}if(mdx||mdy){yaw-=.0022*mdx;pitch=Math.max(-1.35,Math.min(1.35,pitch-.0022*mdy));yr=Math.max(-1,Math.min(1,-.03*mdx));mdx=mdy=0}f=Math.max(-1,Math.min(1,f));var sin=Math.sin(yaw),cos=Math.cos(yaw);
var pace=travelScale(f,s);
var steps=Math.max(1,Math.ceil(walkDt/.025)),stepDt=walkDt/steps;
for(var step=0;step<steps;step++){
  var blend=1-Math.exp(-stepDt*(f||s?7:5));
  pvx+=(pace*(-sin*f+cos*s)-pvx)*blend;
  pvz+=(pace*(-cos*f-sin*s)-pvz)*blend;
  var oldX=camera.position.x,oldZ=camera.position.z,ox=oldX+pvx*stepDt,oz=oldZ+pvz*stepDt;
  camera.position.x=ox;camera.position.z=oz;
  collide(camera.position,oldX,oldZ);
  if(Math.abs(camera.position.x-ox)>1e-4)pvx*=.3;
  if(Math.abs(camera.position.z-oz)>1e-4)pvz*=.3;
}
spd=Math.hypot(pvx,pvz);headBob+=walkDt*spd*4.5;var actualFloor=floorHeight(camera.position.x,camera.position.z),level=levelHorizon();
visualFloor=easedFloor(visualFloor,actualFloor,rawDt,level||houseZone(camera.position.x,camera.position.z)==="elevator");
camera.position.y=EYE+visualFloor+(level?0:.028*Math.sin(headBob)*Math.min(1,spd/1.5)+.005*Math.sin(.0013*now));roll+=((level?0:.018*yr)-roll)*Math.min(1,6*dt);var phs=Math.floor(headBob/Math.PI);if(spd>.5&&phs!==lastPh){lastPh=phs;side=-side;var cr=Math.cos(yaw),sr=-Math.sin(yaw);AU.step(surface(),{x:camera.position.x+.2*cr*side,y:camera.position.y-EYE+.03,z:camera.position.z+.2*sr*side},Math.min(1.2,.5+spd/2.5))}}else if(sitting&&!echoOpen&&(drag||mdx||mdy)){if(drag){yaw-=(drag.x-drag.x0)/innerWidth*dt*3*movement.lookSensitivity;pitch-=(drag.y-drag.y0)/LVH()*dt*2.2*movement.lookSensitivity}else{yaw-=.0022*mdx;pitch-=.0022*mdy;mdx=mdy=0}yaw=seatedYaw(yaw,sitting.yaw);pitch=Math.max(-.9,Math.min(.7,pitch))}awake||echoOpen||studioFocus||tw&&null!=tw.t.rz||(roll+=(0-roll)*Math.min(1,6*dt));home.step(camera.position,dt);
var roomPowered=housePower.on(deviceRooms.active);
if(roomHadPower&&!roomPowered){
  soundCaption("Room power disconnected");
  cancelSip?.();
  if(echoOpen)closeEcho();
  if(window.WINFULL)window.WinOS?.close();
}
roomHadPower=roomPowered;
for(var lm of lamps){
  var target=roomPowered?lm.t():0;
  var next=Math.abs(target-lm.cur)<.0001?target:lm.cur+(target-lm.cur)*Math.min(1,6*dt);
  if(next!==lm.cur||lm.bri!==L.bri||lm.hdr!==output.hdr){lm.cur=next;lm.bri=L.bri;lm.hdr=output.hdr;lm.ap(next)}
}
var zone=houseZone(camera.position.x,camera.position.z), inLegacy=zone==="L1";
home.setOccupied(inLegacy||zone==="archive"||zone==="elevator"&&home.rearVisible);
var bedroomStrength=L.room*(.4+.6*L.bri);
home.bedroomLighting(bedroomStrength);
if(wasLegacy&&!inLegacy){
  cancelSip?.();
  deviceRooms.anchor(null);
  tv.update(camera,false,false,false);
  tv.setVolume(0);
}
wasLegacy=inLegacy;
if(!tw&&!sitting&&!echoOpen&&!cupBusy)deviceRooms.anchor(inLegacy&&!home.legacyReady?null:zone);
estateWeather.step(dt);
var day=estateWeather.daylight(daySample(now));
atmosphere.step(zone,day.rain??0,rawDt);

spk&&spk.el&&null!=L.spk&&(spk.el.volume=L.spk&&roomPowered?audioVolume(AVx.mediaVol):0);camera.rotation.y=yaw;camera.rotation.x=pitch+(levelHorizon()?0:.004*Math.sin(2*headBob)*Math.min(1,spd/1.5));camera.rotation.z=roll;AU.listen(camera.position.x,camera.position.y,camera.position.z,yaw,pitch);if(!environmentSample||environmentZone!==zone||now-environmentAt>=100){
  environmentZone=zone;environmentAt=now;
  environmentSample=sampleRoomEnvironment(zone,camera.position,window.SyncShared);
}
AU.env(environmentSample.outdoor,dt,environmentSample.underground,environmentSample.water,zone,environmentSample.tone);echoOpen&&AU.keep();camera.updateMatrixWorld();
if(interactionHintDue(now)){
  if(document.pointerLockElement===stage&&(awake||sitting)&&!tw&&!studioFocus&&!echoOpen){var hintRect=stage.getBoundingClientRect(),hintHit=pick(hintRect.left+hintRect.width/2,hintRect.top+hintRect.height/2);updateInteractionHint(hintHit?.object.userData.n??"",now);}else updateInteractionHint("",now);
}
if(!guideReady&&awake){guideReady=true;window.dispatchEvent(new Event("guide:ready"))}window.DRW&&DRW.step();window.LAPF&&window.LAPF();
if(videoBudget)resolution.clearSamples();
if(canDraw&&output.native&&!output.lost&&output.backlog.failed){
  output.lost=true;
  output.reason="queue-failed";
  console.warn("GPU room frame completion failed");
}
if(stalled(now,canDraw&&output.native&&!output.lost&&!output.backlog.ready)){
  output.lost=true;
  output.reason="queue-stalled";
  console.warn("GPU queue stopped completing room frames");
}
if(output.lost){photoMode?.close();dropSunShadows();recoverRenderer();}
var gpuAge=output.backlog.oldestAge(now);
if(canDraw)frameMeter.observeQueue(gpuAge);
if(canDraw&&G.drs&&!videoBudget)resolution.observeQueue(gpuAge,output.backlog.pending,now,limit);
var drawRoom=canDraw&&!output.lost&&output.backlog.ready&&roomDrawDue(now,limit);
if(drawRoom){
try{
PHN.projected=undefined;
syncPhone(now);
flushViewport(now);
updateSky(day,now);
atmosphere.draw(day.sky);

home.view(camera,zone,day);
estateWeather.draw(camera,G.q,home.estate.visible,now);
updateFixtures();
setBedroomProbeStrength(bedroomStrength);
roomReflections.update(camera.position.y,camera.position.x,camera.position.z,zone,day.strength,home.liftDestination);
  var submitStart=performance.now();
  output.gpuTiming.draw(now,!!G.meter,()=>{
    output.drawMetrics.draw(()=>{
      const draw=()=>effects.draw(postEffectsEnabled(),G.q==="ultra");
      if(photoMode?.active)photoMode.render(renderer,glEl,()=>{home.updateCityExterior?.(camera);return draw();});
      else draw();
    },()=>glEl.dataset.postEffects);
  });
  output.backlog.submitted(now);
  frameMeter.observePhases(submitStart-cpuStart,performance.now()-submitStart);
  var frameGap=frameMeter.record(now);
  let transparency=transparentCoverage.stats;
  try{
    const fps=frameMeter.stats.fps,slowMobile=mobileVideoBudget&&G.drs&&!videoBudget&&fps>0&&fps<(limit||60)*.88;
    transparency=transparentCoverage.measure(scene,camera,now,!photoMode?.active&&(!!G.meter||slowMobile));
  }catch{/* an optional overdraw estimate cannot invalidate a rendered frame */}
  if(!videoBudget)resolution.observe(frameGap,now,limit,transparency.layers);
  if(G.meter&&frameMeter.stats!==previousFrameStats){
    previousFrameStats=frameMeter.stats;
    fpsEl.textContent=previousFrameStats.fps+" FPS · "+previousFrameStats.worstMs+" ms max"+(previousFrameStats.queueMs?" · "+previousFrameStats.queueMs+" ms queue":"")+
      " · "+Math.round(renderer.info.memory.total/1048576||0)+" MiB tracked";
  }
  placePhone(now);
  syncHub(now);
  syncTV(now);
  if(!videoBudget)syncAccent(now);
  if(interactionWarmup?.running){
    // Optional preparation must never turn a healthy room draw into a
    // renderer recovery, even if a host's idle scheduler is unavailable.
    try{
      if(PHN.held||PHN.root.visible||window.PhoneIntro?.active())interactionWarmup.stop("phone already used");
      else interactionWarmup.observe(now,zone??"",true);
    }catch{interactionWarmup.stop("optional idle prepare failed");}
  }
}catch(error){
  output.lost=true;
  output.reason="draw-failed";
  photoMode?.close();
  compatibilityEffects=true;
  console.error("Room rendering failed",error);
  dropSunShadows();
  recoverRenderer();
}
}
if(!canDraw)syncTV(now);
}var spk={el:null,play:function(url,loop){spk.stop();var el=new Audio;el.src=url;el.loop=!1!==loop;spk.el=el;el.play().catch(function(){})},stop:function(){if(spk.el){spk.el.pause();spk.el=null}}};var S=window.Room={partyPose:()=>({
  seated:!!sitting,
  ...(sitting?.partyKey?{seat:sitting.partyKey}:{}),
  activity:cupBusy?"drink":studioFocus?"console":echoOpen?"hub":performance.now()<reachUntil?"reach":""
}),releasePartySeat:()=>{if(sitting&&!tw){toast("This seat was claimed by another player");stand()}},scene:scene,camera:camera,rooms:{ids:WORLD_ROOMS,current:function(){return houseZone(camera.position.x,camera.position.z)},floor:()=>home.physicalFloor,inspect:home.inspectRoom},frameStats:()=>({...frameMeter.stats,gpuPending:output.backlog.pending}),
graphicsDiagnostics:()=>({...rendererMemoryEstimate(renderer.info.memory,attachmentBytes),...frameMeter.stats,
  ...output.drawMetrics.read(!output.lost),
  backend:output.native?"webgpu":"webgl2",gpuFrameMs:output.gpuTiming.gpuFrameMs,gpuPending:output.backlog.pending,
  transparency:transparentCoverage.stats,interactionWarmup:interactionWarmup?.stats()??null,...recovery.stats}),state:L,toggle:tog,speaker:spk,scenes:Sc,onComputer:null,refresh:refresh};
function ico(p,f){return'<svg viewBox="0 0 24 24" width="20" height="20" fill="'+(f?"currentColor":"none")+'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+"</svg>"}
var deviceRooms=mountDeviceRooms({desk:dk,tv:tg,hub:bd});
for(var deviceRoot of deviceRooms.roots)deviceRoot.traverse(function(o){if(o.userData.f)o.userData.roomDevice=true});
var tvGainAt = 0, tvSource=new THREE.Vector3();
var tv = createTVOS($("#tvl"), tvs, { powerOn: function() { if (!L.tv) tog("tv"); }, scene: scene });
var tvInactive=false;
function tvStep(now) {
  var p=camera.position, zone=houseZone(p.x,p.z), inRoom=deviceRooms.active!==null&&zone===deviceRooms.active;
  if(!inRoom&&tvInactive)return;
  tvInactive=!inRoom;
  if(!inRoom)tv.setVolume(0);
  var idle=!PHN.held&&!echoOpen&&!window.WINFULL;
  tvs.getWorldPosition(tvSource);
  var dx=tvSource.x-p.x,dz=tvSource.z-p.z,dy=tvSource.y-p.y;
  tv.update(camera,!!L.tv&&(!inRoom||housePower.on(zone)),inRoom&&idle,document.pointerLockElement!==stage,Math.hypot(dx,dz)<3.4);
  if(now-tvGainAt<60)return;
  tvGainAt=now;
  var face=(-Math.sin(yaw)*dx-Math.cos(yaw)*dz)/(Math.hypot(dx,dz)||1);
  var range=Math.max(.6,Math.hypot(dx,dy,dz));
  tv.setVolume(.8*Math.min(1,1.4/range)*(.78+.22*face)*(inRoom?1:0));
}
window.TVC = tv;
var black=$("#black"),hint=$("#hint");resize(true);
batchRoomGeometry(scene, [...home.groups, PHN.root, ...deviceRooms.roots], [dk, tg, bd]);
// Merged meshes own their new buffers. Retain no one-shot primitive
// references from the initial static build; live meshes keep their own.
releaseStaticGeometryCaches();RBC={};GC={};
installFixtureLighting(...home.groups);
// A compact reflection already has valid neutral faces. A slow image
// must never block entering an otherwise baked, interactive room.
progress?.("lighting");
void whenBakedReflectionsReady();
var setBedroomProbeStrength=await installLightProbes(scene,home.groups,runtimeSignal);
runtimeSignal.throwIfAborted();
var updateFixtures=keepFixtureLights(scene,home.groups,[dk,tg,bd]);
var roomReflections,effects;
function attachEffects(){
  roomReflections=createRoomReflections(home.estate,home.cinema,home.liftShaft);
  effects=roomEffects(renderer,scene,camera,mobileVideoBudget);
  roomReflections.setMode(G.reflections);
}
function releaseEffects(){
  // Each independent cleanup runs even when a lost context rejects another.
  try{roomReflections?.setMode("off")}catch{}
  try{roomReflections?.dispose()}catch{}
  try{effects?.dispose()}catch{}
  roomReflections=effects=undefined;
}
const recovery=createRendererRecovery({
  now:()=>performance.now(),signal:runtimeSignal,visible:()=>!document.hidden,
  isNative:()=>output.native,
  starting(){
    hint.textContent="Restoring the room…";
    hint.style.opacity=1;
  },
  async retire(){
    releaseEffects();
    try{await output.retire()}finally{
      // A disposed backend may detach its canvas; retain a context-free
      // DOM slot until the replacement renderer is fully installed.
      ensureRoomCanvas(stage,()=>document.createElement("canvas"));
    }
  },
  open(forceWebGL){
    const nextCanvas=glEl.cloneNode(false);
    nextCanvas.width=nextCanvas.height=1;
    return openRoomRenderer(nextCanvas,{forceWebGL,mode:displayMode,p3:!!window.AV?.p3});
  },
  install({output:next,canvas}){
    if(next.lost)throw Error("Replacement renderer lost");
    const oldCanvas=glEl,oldOutput=output,oldRenderer=renderer;
    output=next;renderer=next.renderer;glEl=canvas;
    try{
      // Keep the world, movement/seat transition, media, and device overlays.
      // Do not call resize(), which can start a new chair camera tween.
      resolution.afterRecovery(performance.now());frameMeter.reset();
      viewportTransaction.reset();flushViewport(performance.now(),true);
      applyAniso();attachEffects();applySunShadows(true);
      mountRoomCanvas(stage,oldCanvas,canvas);
      hint.textContent=next.native?"WebGPU restored.":"Using WebGL 2 compatibility mode.";
      setTimeout(()=>{if(output===next&&!next.lost)hint.style.opacity=0},2500);
    }catch(error){
      releaseEffects();
      output=oldOutput;renderer=oldRenderer;glEl=oldCanvas;
      ensureRoomCanvas(stage,()=>document.createElement("canvas"));
      throw error;
    }
  },
  discard:({output:next})=>next.retire(),
  failed(){
    hint.textContent="Graphics reset. Retrying in 15 seconds…";
  },
});
function recoverRenderer(){
  updateGraphicsStatus();
  interactionWarmup?.stop("renderer recovery");
  if(output.reason==="memory-pressure")compatibilityEffects=true;
  void recovery.request(output.reason);
}
runtimeSignal.addEventListener("abort",()=>{interactionWarmup?.stop("runtime aborted");home.disposeCityExterior();releaseEffects();void output.retire()},{once:true});

attachEffects();
if(output.native&&!output.hdr&&!output.apple&&!mobileVideoBudget&&typeof requestIdleCallback==="function"&&typeof cancelIdleCallback==="function"){
  const warmOwner=renderer,hints=handsetShaderHints(PHN.root);
  if(hints.length)interactionWarmup=createInteractionWarmup(hints,{
    now:()=>performance.now(),request:cb=>requestIdleCallback(cb),cancel:id=>cancelIdleCallback(id),
    eligible:zone=>renderer===warmOwner&&handsetWarmEligible(zone),
    compile:async hint=>{
      if(renderer!==warmOwner||output.lost||runtimeSignal.aborted)return false;
      const warmCamera=handsetHintCamera(hint,camera,PHN.root);
      if(!warmCamera)return false;
      await warmOwner.compileAsync(hint.mesh,warmCamera,scene);
      return renderer===warmOwner&&!output.lost&&!runtimeSignal.aborted;
    }
  });
  for(const event of ["pointerdown","pointermove","keydown"])window.addEventListener(event,()=>{lastWarmInput=performance.now();},{capture:true,passive:true,signal:runtimeSignal});
}
applyAniso();applyDetail();applySunShadows(true);fpsEl.style.display=G.meter?"block":"none";
photoMode=createPhotoMode({
  signal:runtimeSignal,camera:()=>camera,floor:()=>home.physicalFloor,
  zone:()=>houseZone(camera.position.x,camera.position.z),
  canEnter:()=>!!((awake||sitting)&&!tw&&!echoOpen&&!cupBusy&&!window.WINFULL&&!studioFocus&&
    !PHN.held&&!window.PhoneIntro?.active()&&!document.querySelector("dialog[open],#winmsg.on")&&
    !output.lost&&!["elevator","archive"].includes(houseZone(camera.position.x,camera.position.z))),
  canTravel:(zone,floor,from,to)=>home.photoWalkable(zone,floor,from,to),
  request:requestPhoto,
  onEnter:()=>{releaseMovement();if(document.pointerLockElement===stage)document.exitPointerLock()},
  onExit:releaseMovement,
});
S.photo={state:()=>photoMode.state()};
addEventListener("mansion:photo-request",requestPhoto,{signal:runtimeSignal});
addEventListener("room:computer",()=>photoMode.close(),{signal:runtimeSignal});
addEventListener("studio:focus",()=>photoMode.close(),{signal:runtimeSignal});
requestAnimationFrame(tick);
var svT=0;
var lastRoomSave="",lastStoredSave="";
function saveRoom(){
  if(!awake||sitting||echoOpen||photoMode?.active||["speaker-gallery","elevator"].includes(houseZone(camera.position.x,camera.position.z)))return;
  try{
    var key="birthday-save1",stored=localStorage.getItem(key);
    if(!stored)return;
    var x=camera.position.x,z=camera.position.z;
    var room={version:5,L,x,z,floor:floorHeight(x,z),yaw,wing:home.inWing};
    var state=JSON.stringify(room);
    if(stored===lastStoredSave&&state===lastRoomSave)return;
    var save=JSON.parse(stored);
    if(save?.v!==1)return;
    if(JSON.stringify(save.room)!==state){
      save.room=room;
      stored=JSON.stringify(save);
      localStorage.setItem(key,stored);
    }
    lastStoredSave=stored;
    lastRoomSave=state;
  }catch(e){}
}
function startSaver(){
  if(svT)return;
  svT=schedule(function(){if(!document.hidden)saveRoom()},2500);
  addEventListener("pagehide",saveRoom,{signal:runtimeSignal});
  document.addEventListener("visibilitychange",function(){if(document.hidden)saveRoom()},{signal:runtimeSignal});
}
async function resumeRoom(r){
  if(r?.L&&typeof r.L==="object"){
    for(var k in L)if(r.L[k]!=null)L[k]=r.L[k];
  }
  // The explicit city Return link selects the native front approach. It
  // still passes normal collision validation and falls back to the foyer.
  const returning=new URLSearchParams(location.search).get("from")==="nyc";
  const pose=returning?{version:5,x:MANSION_ENTRY.x,z:MANSION_ENTRY.z,floor:0,yaw:0,wing:false}:r;
  const restored=await home.restoreSavedPosition(pose,runtimeSignal);
  if(runtimeSignal.aborted)return false;
  if(!restored)throw Error("No clear native standing location for the saved room");
  yaw=restored.yaw;pitch=0;roll=0;pvx=pvz=0;fz=1;setFov();
  visualFloor=restored.floor;
  camera.position.set(restored.x,EYE+restored.floor,restored.z);
  camera.rotation.y=yaw;
  camera.rotation.x=pitch;
  camera.updateMatrixWorld();
  if(returning){const url=new URL(location.href);url.searchParams.delete("from");history.replaceState(history.state,"",url.pathname+url.search+url.hash);}
  return true;
}
return {
  async start(state){
    if(state?.st?.a)AU.setFmt(state.st.a.k);
    awake=false;
    AU.init();
    AU.amb(1);
    if(!await resumeRoom(state?.resume||{}))return;
    state.progress?.("warmup");
    // Start the restored room’s compact reflection request during warm-up, not after the first view.
    roomReflections.update(camera.position.y,camera.position.x,camera.position.z,houseZone(camera.position.x,camera.position.z),daySample(performance.now()).strength,home.liftDestination);
    // WebGL compiles on first draw. Never force hidden rooms into the render list.
    if(output.native&&!mobileVideoBudget&&!output.lost){
      home.view(camera,houseZone(camera.position.x,camera.position.z),daySample(performance.now()));
      updateFixtures();
      const target=renderer;
      const warmed=await warmStartingView(target,()=>target.compileAsync(scene,camera),runtimeSignal);
      if(warmed==="failed"&&renderer===target){
        // Keep the view reachable if an optional shader path is incompatible.
        // The ordinary scene renderer still uses the authored materials.
        compatibilityEffects=true;
        console.warn("Starting view warm-up incomplete; using direct rendering");
      }
      if(runtimeSignal.aborted)return;
    }
    resolution.reset(performance.now());
    stage.style.filter="none";
    stage.style.transition="none";
    black.style.opacity=0;
    sitting=null;
    tw=null;
    awake=true;
    lastPh=Math.floor(headBob/Math.PI);
    startSaver();
    try{refresh()}catch(e){}
    hint.textContent=mlOk?"WASD or arrows to move. Click to look. Esc frees the cursor for the TV.":"Drag to turn or walk. Tap to interact.";
    hint.style.opacity=1;
    setTimeout(function(){if(!output.lost)hint.style.opacity=0},3500);
  }
};
}
}();
