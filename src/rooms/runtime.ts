// @ts-nocheck
import { buildWorkstation } from "./mansion/workstation";
// Migrated from the original standalone experience; type coverage can be added incrementally.
import * as THREE from "three";
import { AU } from "../audio";
import { mountRoomHaptics } from "../haptics";
import { ROOM_IDS } from "./index";
import { createHouse, cinemaSurface, floorHeight, houseZone } from "../house";
import { mountDeviceRooms } from "./mansion/device-rooms";
import { createRoomReflections } from "./mansion/reflections";
import { convertOldCinemaSave } from "./mansion/basement";
import { installBakedFixtures } from "./mansion/baked-lighting";
import { installFixtureLighting, keepFixtureLights } from "./mansion/lighting";
import { createDaylight } from "./mansion/daylight";
import { createTVOS } from "../tvos";
import { createFrameMeter, createRoomDrawGate, hasPhoneVideo, isMobileScreen } from "../video-render";
import { ClippingGroup } from "three/webgpu";
import { createRoomRenderer, roomEffects, warmRoomPipelines } from "./renderer";
import { GRAPHICS_KEY, GRAPHICS_PRESETS, REFLECTION_OPTIONS, loadGraphics } from "../graphics-settings";

// Skip lighting maths for lights that add nothing to a pixel (switched off or out of range). Same image, less GPU work.
const KittyBridge = window.KittyBridge;
!function(){

;var $=function(s){return document.querySelector(s)},core=null;window.AU=AU;window.prepAudio=function(){AU.init()};window.startWakeUp=async function(state){
  KittyBridge.sync(state);
  var glEl=$("#gl"), mobile=isMobileScreen(navigator);
  core ||= createRoomRenderer(glEl,{...KittyBridge.settings,mobile,p3:!!window.AV?.p3})
    .then(output=>buildRoom(output,glEl,mobile))
    .catch(error=>{
      core=null;
      console.error("Room renderer initialization failed",error);
      var info=$("#hint");
      info.textContent="The 3D renderer could not start. Reload in a WebGPU or WebGL 2 browser.";
      info.style.opacity=1;
      $("#black").style.opacity=0;
      throw error;
    });
  var ready=await core;
  window.dispatchEvent(new Event("mansion:room-ready"));
  return ready.start(state);
};function pad(n){return n<10?"0"+n:""+n}function buildRoom(output,glEl,mobileVideoBudget){
  var renderer=output.renderer, stage=$("#stage"), G=loadGraphics();
  if(!output.hdr)KittyBridge.settings.mode=0;
var drs={lv:0,s:1,sum:0,n:0,slow:0,good:0,hold:0,lock:0,lt:6e3,raised:0};var fpsEl=document.createElement("div");fpsEl.id="fpsm";document.body.appendChild(fpsEl);function gfxPR(){
  var d=devicePixelRatio||1, css=Math.max(1,innerWidth*LVH()), auto=G.res==="auto";
  var cap=mobileVideoBudget ? (G.reflections==="high" ? .85 : 1.1) : (G.q==="ultra" ? 4 : 2.5);
  var desired=auto?Math.min(d,mobileVideoBudget?1.35:2):Math.min(+G.res||1,d*1.5);
  return Math.max(.35,Math.min(desired,Math.sqrt(1e6*cap/css))*drs.s);
}renderer.setPixelRatio(gfxPR());var scene=new THREE.Scene;scene.background=new THREE.Color(0xa2b9ce);scene.fog=new THREE.Fog(0xa2b9ce,36,135);var camera=new THREE.PerspectiveCamera(70,1,.1,200),fovBase=70,fz=1;var EYE=1.6,inter=[];camera.position.set(18,1.6,18.25);camera.rotation.order="YXZ";var L={room:1,desk:1,bed:1,tv:1,spk:0,bri:1,col:"warm"};var COL={warm:16769712,pink:16754898,lilac:13218815,blue:10275071,mint:11075545,rainbow:16777215};var toastEl=$("#toast"),toastT=0,standBtn=$("#stand");function toast(m){toastEl.textContent=m;toastEl.classList.add("on");clearTimeout(toastT);toastT=setTimeout(function(){toastEl.classList.remove("on")},1900)}function M(c,o){var m=new THREE.MeshPhysicalMaterial(Object.assign({color:c,roughness:.85},o||{}));o&&o.roughness>=.9&&(m.userData.fabric=1);return m}function glow(c){return new THREE.MeshBasicMaterial({color:c})}function C(rt,rb,h,x,y,z,mat,p){var m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,20),mat);m.position.set(x,y,z);(p||scene).add(m);m.userData.st=1;return m}var RBC={};function rbg(w,h,d,r){r=Math.min(r,.49*w,.49*h,.49*d);var key=[w,h,d,r].map(function(v){return v.toFixed(4)}).join();if(RBC[key])return RBC[key];var i,ix,iy,iz,a,b,c,l,g=new THREE.BoxGeometry(2,2,2,6,6,6),p=g.attributes.position,nr=g.attributes.normal,CC=[-1,-1,-1,0,1,1,1],OO=[-1,-.5,0,0,0,.5,1],ax=w/2-r,ay=h/2-r,az=d/2-r;for(i=0;i<p.count;i++){ix=Math.round(3*(p.getX(i)+1));iy=Math.round(3*(p.getY(i)+1));iz=Math.round(3*(p.getZ(i)+1));a=OO[ix];b=OO[iy];c=OO[iz];l=Math.sqrt(a*a+b*b+c*c)||1;a/=l;b/=l;c/=l;p.setXYZ(i,CC[ix]*ax+a*r,CC[iy]*ay+b*r,CC[iz]*az+c*r);nr.setXYZ(i,a,b,c)}return RBC[key]=g}function RB(w,h,d,x,y,z,mat,p,r){var m=new THREE.Mesh(rbg(w,h,d,null==r?Math.min(.022,.35*Math.min(w,h,d)):r),mat);m.position.set(x,y,z);(p||scene).add(m);m.userData.st=1;return m}var U=new THREE.SphereGeometry(1,18,12),GC={};function cyl(rt,rb,h,n){var k=[rt,rb,h,n].join();return GC[k]||(GC[k]=new THREE.CylinderGeometry(rt,rb,h,n||16))}function lathe(pts,n){return new THREE.LatheGeometry(pts.map(function(p){return new THREE.Vector2(p[0],p[1])}),n||24)}function PT(g,mat,x,y,z,p,rx,ry,rz){var m=new THREE.Mesh(g,mat);m.position.set(x,y,z);(rx||ry||rz)&&m.rotation.set(rx||0,ry||0,rz||0);(p||scene).add(m);m.userData.st=1;return m}function smoothN(g){var i,k,a,x,y,z,l,p=g.attributes.position,n=g.attributes.normal,map={};for(i=0;i<p.count;i++){k=Math.round(2e3*p.getX(i))+","+Math.round(2e3*p.getY(i))+","+Math.round(2e3*p.getZ(i));(map[k]||(map[k]=[])).push(i)}for(k in map){a=map[k];if(!(a.length<2)){x=y=z=0;for(i=0;i<a.length;i++){x+=n.getX(a[i]);y+=n.getY(a[i]);z+=n.getZ(a[i])}l=Math.hypot(x,y,z)||1;for(i=0;i<a.length;i++)n.setXYZ(a[i],x/l,y/l,z/l)}}return g}function softGeo(w,h,d,o){o=o||{};var i,X,Y,Z,k,yy,e=o.e||.5,pn=o.pinch||0,wr=o.wr||0,g=new THREE.SphereGeometry(1,o.sx||28,o.sy||18),p=g.attributes.position;function sp(v){return Math.sign(v)*Math.pow(Math.abs(v),e)}for(i=0;i<p.count;i++){X=sp(p.getX(i));Y=sp(p.getY(i));Z=sp(p.getZ(i));k=1-pn*Math.pow(Math.abs(X*Z),1.5);yy=Y*k;wr&&Y>0&&(yy+=wr*(Math.sin(7.3*X+3.1*Z)*Math.sin(6.1*Z-2.3*X)+.5*Math.sin(13*X+11*Z)));p.setXYZ(i,X*w/2,yy*h/2,Z*d/2)}g.computeVertexNormals();return smoothN(g)}function texFrom(sz,fn,rep){var c=document.createElement("canvas");c.width=c.height=sz;fn(c.getContext("2d"),sz);var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=8;return t}function grainTex(){return texFrom(256,function(x,n){x.fillStyle="#e2e2e2";x.fillRect(0,0,n,n);for(var i=0;i<150;i++){var g=150+90*Math.random()|0;x.strokeStyle="rgb("+g+","+g+","+g+")";x.lineWidth=.6+1.8*Math.random();x.beginPath();var y=Math.random()*n;x.moveTo(0,y);x.bezierCurveTo(.3*n,y+6*(Math.random()-.5),.6*n,y+6*(Math.random()-.5),n,y+4*(Math.random()-.5));x.stroke()}},1)}function rrPlane(w,h,r){var s=new THREE.Shape,x=-w/2,y=-h/2,g,p,uv,i;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.absarc(x+w-r,y+r,r,-Math.PI/2,0,!1);s.lineTo(x+w,y+h-r);s.absarc(x+w-r,y+h-r,r,0,Math.PI/2,!1);s.lineTo(x+r,y+h);s.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI,!1);s.lineTo(x,y+r);s.absarc(x+r,y+r,r,Math.PI,1.5*Math.PI,!1);g=new THREE.ShapeGeometry(s,10);p=g.attributes.position;uv=g.attributes.uv;for(i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);return g}
function DR(p,x,y,z,w,h,th,mat,hl,hy,td,out){var D=window.DRW||(window.DRW={L:[],step:function(){var n=performance.now(),i,d,k,e;for(i=0;i<D.L.length;i++){d=D.L[i];if(d.k<1){d.k=Math.min(1,(n-d.t0)/d.dur);k=d.k-1;e=d.open?1+1.9*k*k*k+.9*k*k:d.k<.5?4*d.k*d.k*d.k:1-Math.pow(2-2*d.k,3)/2;d.g.position.z=d.z+d.c0+(d.ct-d.c0)*e}}}}),g=new THREE.Group,tm=D.tm||(D.tm=woodM),cm=D.cm||(D.cm=M(1314829,{roughness:.9})),f=new THREE.Mesh(rbg(w,h,th,.007),mat),hd=new THREE.Mesh(cyl(.008,.008,hl,8),metalM),zc=-th/2-td/2,pc;g.position.set(x,y,z);(p||scene).add(g);g.add(f);hd.rotation.z=Math.PI/2;hd.position.set(0,hy,th/2+.012);g.add(hd);
function bx(bw,bh,bd,px,py,pz,m){var b=new THREE.Mesh(new THREE.BoxGeometry(bw,bh,bd),m);b.position.set(px,py,pz);g.add(b)}
bx(w-.05,.012,td,0,-h/2+.03,zc,tm);bx(.012,h-.07,td,w/2-.03,-.005,zc,tm);bx(.012,h-.07,td,-w/2+.03,-.005,zc,tm);bx(w-.05,h-.07,.012,0,-.005,-th/2-td,tm);
pc=new THREE.Mesh(new THREE.BoxGeometry(w-.012,h-.012,.0024),cm);pc.position.set(x,y,z-.0033);(p||scene).add(pc);
var d={g:g,z:z,c0:0,ct:0,k:1,t0:0,dur:500,open:!1};D.L.push(d);hit(w,h,th+.1,0,0,0,g,"Drawer",2.6,function(){d.open=!d.open;d.c0=g.position.z-d.z;d.ct=d.open?out:0;d.k=0;d.t0=performance.now();d.dur=d.open?520:420;window.AU&&AU.drawer&&AU.drawer(g.getWorldPosition(new THREE.Vector3),d.open)})}
function buildDesk(dk){var drw=woodM;RB(2.4,.05,.8,0,.755,0,woodM,dk,.02);RB(2.3,.07,.7,0,.7,0,woodM,dk,.015);[[1.1,-.32],[1.1,.32]].forEach(function(q){PT(cyl(.032,.02,.72,12),woodM,q[0],.36,q[1],dk)});RB(.46,.64,.68,-.85,.35,0,woodM,dk,.02);[.5,.24].forEach(function(y){DR(dk,-.85,y,.345,.42,.24,.02,drw,.12,0,.45,.27)})}function buildChair(dk){var i,a,fabric=M(0xd0bfaa,{roughness:.85});PT(cyl(.025,.025,.3,12),metalM,0,.3,.8,dk);PT(cyl(.045,.055,.12,14),darkM,0,.17,.8,dk);for(i=0;i<5;i++){a=1.2566*i;var lg=RB(.26,.03,.045,.13*Math.sin(a),.07,.8+.13*Math.cos(a),darkM,dk,.012);lg.rotation.y=a+Math.PI/2;PT(U,metalM,.25*Math.sin(a),.035,.8+.25*Math.cos(a),dk).scale.set(.03,.03,.03)}PT(softGeo(.5,.1,.48,{e:.55,sx:30,sy:14}),fabric,0,.5,.8,dk);RB(.04,.3,.04,0,.64,.98,darkM,dk,.012);PT(softGeo(.48,.46,.1,{e:.55,sx:30,sy:16}),fabric,0,.82,1.03,dk,-.1,0,0);[-1,1].forEach(function(sd){RB(.03,.17,.03,.26*sd,.6,.82,darkM,dk,.01);RB(.06,.04,.3,.26*sd,.7,.84,darkM,dk,.015)})}function buildTV(group){
  RB(2.32,1.31,.052,0,1.48,0,darkM,group,.014);
  RB(.6,.41,.07,0,1.48,-.055,metalM,group,.016);
}
function hit(w,h,d,x,y,z,p,n,r,f){var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({visible:!1}));m.position.set(x,y,z);(p||scene).add(m);m.userData={n:n,r:r,f:f};inter.push(m);return m}var woodM=M(0x75513b,{roughness:.6}),pinkM=M(0xb5a590),darkM=M(2827312,{roughness:.5});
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
var daySample=createDaylight();
function shadeKit(p,x,yb,z,Rb,Rt,h,col,key,own){var n=48,tk=.0035,pl=function(r0){var g=lathe([[r0(Rb),0],[r0(Rt),h]],n),a=g.attributes.position;for(var q=0;q<a.count;q++){var X=a.getX(q),Z=a.getZ(q),f=1+.018*Math.sin(28*Math.atan2(Z,X));a.setX(q,X*f);a.setZ(q,Z*f)}g.computeVertexNormals();return g};var o=M(col,{roughness:.93,side:THREE.DoubleSide,emissive:col,emissiveIntensity:0}),i=new THREE.MeshBasicMaterial({color:col,side:THREE.BackSide}),tr=M(col,{roughness:.8});o.color.multiplyScalar(.92);PT(pl(function(r){return r}),o,x,yb,z,p);PT(pl(function(r){return r-tk}),i,x,yb,z,p);[[Rb,0],[Rt,h]].forEach(function(e){PT(new THREE.TorusGeometry(e[0]-tk/2,.0045,6,n),tr,x,yb+e[1],z,p,Math.PI/2)});PT(new THREE.TorusGeometry(.35*Rt,.002,4,20),brassM,x,yb+h,z,p,Math.PI/2);for(var s=0;s<3;s++){var a=2.094*s;PT(cyl(.0018,.0018,.65*Rt,4),brassM,x+Math.cos(a)*.67*Rt,yb+h,z+Math.sin(a)*.67*Rt,p,0,-a,Math.PI/2)}var reg=function(){lamp(function(){return L[key]},function(c){o.emissiveIntensity=.55*c*(.5+.5*L.bri);own&&i.color.setHex(col).multiplyScalar(.2+.8*c)})};reg();return{o:o,i:i}}function lampKit(p,x,y0,z,bh,Rb,Rt,h,bc,sc,key){var cer=M(bc,{roughness:.28}),hb=.6*bh,rs=.55*Rb,nk=bh-.93*hb,ys=y0+bh,ht=ys+h+.012;PT(lathe([[0,0],[.5,0],[.55,.025],[.6,.2],[.66,.42],[.58,.62],[.36,.8],[.2,.88],[.16,.93],[0,.93]].map(function(v){return[v[0]*rs,v[1]*hb]}),40),cer,x,y0,z,p);PT(cyl(.03,.03,.008,24),brassM,x,y0+.004,z,p);PT(cyl(.008,.011,nk,12),brassM,x,y0+.93*hb+nk/2,z,p);PT(cyl(.016,.014,.035,16),brassM,x,ys-.005,z,p);[-1,1].forEach(function(sd){PT(cyl(.0022,.0022,ht-ys,6),brassM,x+sd*.33*Rt,(ys+ht)/2,z,p)});PT(U,brassM,x,ht+.012,z,p).scale.setScalar(.011);return shadeKit(p,x,ys,z,Rb,Rt,h,sc,key).i}var lamps=[];function hdrK(){var b=window.KittyBridge;return b&&b.settings&&b.settings.mode>0?1:0}function lamp(t,ap){var o={cur:t(),t:t,ap:ap};lamps.push(o);ap(o.cur);return o}function warm(m,s){m.color.setRGB(s,.95*s,.8*s)}var home = createHouse({
  root:scene,
  sit:function(s){sit(s)},
  interact:function(size,pos,label,range,available,action){
    var target=hit(size[0],size[1],size[2],pos.x,pos.y,pos.z,null,label,range,action);
    target.userData.available=available;
    return target;
  }
});
var hubWeather = null;
var spkHalo,chairSpot={k:"chair",n:"desk chair",x:-1,y:1.2,z:2.66,yaw:Math.PI,pitch:-.28,out:{x:-1,z:2.05,yaw:Math.PI}};
var dk=new THREE.Group;
dk.position.set(-1,0,3.6);
dk.rotation.y=Math.PI;
scene.add(dk);buildDesk(dk);window.LAP=buildWorkstation(dk,camera,LVH);var cupG=new THREE.Group;cupG.position.set(.62,.775,.05);dk.add(cupG);var cupB=new THREE.Mesh(lathe([[0,0],[.03,0],[.036,.003],[.04,.014],[.041,.06],[.04,.088],[.0385,.0905],[.0365,.088],[.0355,.06],[.034,.014],[.03,.009],[0,.009]],72),pinkM);cupB.userData.st=0;cupG.add(cupB);var cupH=new THREE.Mesh(new THREE.TorusGeometry(.022,.0065,10,24,1.1*Math.PI),pinkM);cupH.position.set(.046,.055,0);cupH.rotation.z=-.55*Math.PI;cupH.userData.st=0;cupG.add(cupH);var teaM=M(11561516,{roughness:.08}),teaP=new ClippingGroup,teaPl=new THREE.Plane(new THREE.Vector3(0,-1,0),0),teaB=new THREE.MeshBasicMaterial({color:13138478,side:THREE.BackSide}),teaG=lathe([[0,.0095],[.0295,.0095],[.0338,.0145],[.0348,.06],[.0358,.088],[0,.088]],48),teaS=new THREE.Mesh(teaG,teaM),teaS2=new THREE.Mesh(teaG,teaB);teaP.clippingPlanes=[teaPl];teaS.userData.st=0;teaS2.userData.st=0;teaP.add(teaS);teaP.add(teaS2);cupG.add(teaP);
var CUPF=.068,cupLv=CUPF,cupBusy=0,cupRet=0,cupR0=0,keepBtn=$("#keep"),CP0=new THREE.Vector3(.62,.775,.05),cUp=new THREE.Vector3(0,1,0),cAx=new THREE.Vector3(1,0,0),cQa=new THREE.Quaternion,cLast={p:new THREE.Vector3,q:new THREE.Quaternion,t:0},cvT=new THREE.Vector3;
function cupSet(l){teaP.visible=l>.02;if(!teaP.visible)return;cupG.updateWorldMatrix(!0,!1);var m=cvT.set(0,l,0).applyMatrix4(cupG.matrixWorld).y,i;for(i=-1;i<2;i+=2){cvT.set(0,.0895,.0385*i).applyMatrix4(cupG.matrixWorld);if(cvT.y-.002<m)m=cvT.y-.002}teaPl.constant=m}cupSet(cupLv);
function cupEs(k){k=Math.max(0,Math.min(1,k));return k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2}
function cupDesk(p,q){p.copy(CP0);dk.localToWorld(p);dk.getWorldQuaternion(q)}
function cupMouth(p,q){var y=camera.rotation.y,sn=Math.sin(y),cs=Math.cos(y);p.set(camera.position.x-.3*sn+.03*cs,camera.position.y-.12,camera.position.z-.3*cs-.03*sn);q.setFromAxisAngle(cUp,y)}
function cupSip(){if(cupBusy||echoOpen||tw)return;cupBusy=1;setTimeout(function(){AU.sip()},1100);cupRet=0;var lv0=cupLv,refill=lv0<.03,t0=performance.now(),pD=new THREE.Vector3,qD=new THREE.Quaternion,pM=new THREE.Vector3,qM=new THREE.Quaternion,p0=new THREE.Vector3,q0=new THREE.Quaternion,pR=new THREE.Vector3,qR=new THREE.Quaternion,tR=0,p=new THREE.Vector3,q=new THREE.Quaternion,tl=0,e,k;
cupDesk(p0,q0);scene.attach(cupG);var sb=standBtn.style;keepBtn.style.setProperty("--ac",sb.getPropertyValue("--ac")||"255,255,255");keepBtn.style.setProperty("--ab",sb.getPropertyValue("--ab")||"255,255,255");keepBtn.style.left="block"===sb.display?"calc(50% + 78px)":"50%";keepBtn.style.display="block";
function fin(){dk.attach(cupG);cupG.position.copy(CP0);cupG.quaternion.identity();cupSet(cupLv);keepBtn.style.display="none";setTimeout(function(){cupBusy=0},1e3)}
function fr(now){e=now-t0;cupMouth(pM,qM);cupDesk(pD,qD);if(!cupRet&&e>=2400){cupRet=1;cupR0=now}
if(1===cupRet){pR.copy(cLast.p);qR.copy(cLast.q);tR=cLast.t;cupRet=2;cupR0=now}
if(2===cupRet){k=cupEs((now-cupR0)/800);p.lerpVectors(pR,pD,k);q.slerpQuaternions(qR,qD,k);tl=tR*(1-k);if(refill)cupLv=lv0+(CUPF-lv0)*k}
else if(e<800){k=cupEs(e/800);p.lerpVectors(p0,pM,k);q.slerpQuaternions(q0,qM,k);tl=0}
else{q.copy(qM);if(e<1350){k=cupEs((e-800)/550);tl=.95*k;p.copy(pM);p.y+=.02*k}else if(e<1900){k=cupEs((e-1350)/550);tl=.95+.08*Math.sin(Math.PI*k);p.copy(pM);p.y+=.02;if(!refill)cupLv=lv0-.009*k}else{k=cupEs((e-1900)/500);tl=.95*(1-k);p.copy(pM);p.y+=.02*(1-k)}}
cLast.p.copy(p);cLast.q.copy(q);cLast.t=tl;cupG.position.copy(p);cQa.setFromAxisAngle(cAx,tl);cupG.quaternion.copy(q).multiply(cQa);cupSet(cupLv);
if(2===cupRet&&k>=1){fin();return}requestAnimationFrame(fr)}requestAnimationFrame(fr)}
keepBtn.onclick=function(){if(cupBusy&&!cupRet){cupRet=1}};
hit(.13,.16,.13,.62,.83,.05,dk,"Tea cup",2.4,cupSip);hit(.57,.37,.08,0,1.19,-.18,dk,"Desktop PC",2.6,function(){if(sitting&&"chair"===sitting.k){try{localStorage.setItem(LPK,"1")}catch(e){}lapShow(!1);window.dispatchEvent(new CustomEvent("room:computer"));S.onComputer&&S.onComputer()}else sit(chairSpot)});var dshM=lampKit(dk,-.98,.78,-.24,.35,.12,.085,.15,16771816,16777215,"desk");var dlb=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),glow(16773840));dlb.position.set(-.98,1.15,-.24);dk.add(dlb);var dpl=new THREE.PointLight(16761466,.9,3.6);dpl.position.set(-.98,1.2,-.24);dk.add(dpl);var dh2=halo(-.98,1.15,-.24,.4,dk,16767392);hit(.3,.5,.3,-.98,1,-.24,dk,"Desk lamp",2.8,function(){tog("desk")});lamp(function(){return L.desk},function(c){var k=hdrK()?1.7:1.05;dpl.intensity=3.2*c*(.5+.5*L.bri);warm(dlb.material,(.12+.88*c)*(hdrK()?2.2:1.1));dshM.color.setRGB(1*(.18+.82*c)*(c>.02?.9*k:1),.96*(.18+.82*c)*(c>.02?.9*k:1),.9*(.18+.82*c)*(c>.02?.9*k:1));dh2.material.opacity=.4*c});C(.085,.095,.28,.85,.92,-.1,darkM,dk);C(.07,.07,.02,.85,1.065,-.1,M(4538444),dk);var led=new THREE.Mesh(new THREE.TorusGeometry(.06,.008,6,24),new THREE.MeshBasicMaterial({color:16744118}));led.rotation.x=Math.PI/2;led.position.set(.85,1.07,-.1);dk.add(led);spkHalo=halo(.85,1.07,-.1,.55,dk,16744118);C(.035,.035,.01,.85,.97,-.005,M(1380634),dk);hit(.24,.36,.24,.85,.93,-.1,dk,"Speaker",2.8,function(){tog("spk")});lamp(function(){return L.spk},function(c){led.material.color.setRGB(1*(.15+.85*c),.49*(.15+.85*c),.71*(.15+.85*c));spkHalo.material.opacity=.7*c});buildChair(dk);hit(.5,1,.55,0,.55,.85,dk,"Desk chair",2.9,function(){sit(chairSpot)});
;var tg=new THREE.Group;tg.position.set(-3.72,0,.5);tg.rotation.y=Math.PI/2;scene.add(tg);buildTV(tg);var tvsM=new THREE.MeshBasicMaterial({color:0x030407});var tvs=new THREE.Mesh(new THREE.PlaneGeometry(2.3,1.294),tvsM);tvs.position.set(0,1.48,.029);tg.add(tvs);var tl=new THREE.PointLight(12109055,.9,5);tl.position.set(0,1.48,.6);tg.add(tl);var tvh=halo(0,1.48,.12,3.4,tg,12109055);lamp(function(){return L.tv},function(c){tl.intensity=.45*c*(.5+.5*L.bri);tvh.material.opacity=.08*c});hit(2.34,1.33,.14,0,1.48,.035,tg,"TV",3.2,function(){if(!L.tv)tog("tv")});
var PHN=window.PHN={held:0,t:0,ta:0,root:null,rq:new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI/2,0,-1.45)),rp:new THREE.Vector3(2.88,.597,2.78),tl:new THREE.Quaternion().setFromEuler(new THREE.Euler(-.22,0,0)),tp:new THREE.Vector3,tq:new THREE.Quaternion,cc:new THREE.Color,pv:0,mx:0,as:0,ss:1.2,sp:new THREE.Vector3,sq:new THREE.Quaternion};
(function(){function rr(w,h,r){var s=new THREE.Shape,x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.absarc(x+w-r,y+r,r,-Math.PI/2,0,!1);s.lineTo(x+w,y+h-r);s.absarc(x+w-r,y+h-r,r,0,Math.PI/2,!1);s.lineTo(x+r,y+h);s.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI,!1);s.lineTo(x,y+r);s.absarc(x+r,y+r,r,Math.PI,1.5*Math.PI,!1);return s}
function slab(w,h,r,d,bv,mat,z,p){var g=new THREE.ExtrudeGeometry(rr(w-2*bv,h-2*bv,Math.max(.0005,r-bv)),{depth:d,bevelEnabled:bv>0,bevelThickness:bv,bevelSize:bv,bevelSegments:6,curveSegments:64});g.translate(0,0,-d/2);var m=new THREE.Mesh(g,mat);m.position.z=z||0;p.add(m);return m}
var W=.0746,H=.1566,D=.0078,BZ=.0017,R=BZ+.14*(W-2*BZ),root=new THREE.Group,ph=new THREE.Group;root.add(ph);
// iPhone 17 Pro style: aluminium unibody, full-width camera plateau, frosted glass back panel with logo, Camera Control.
var frameM=M(14145756,{metalness:.92,roughness:.28}),backM=M(13882328,{metalness:.8,roughness:.5}),glassM=M(15527665,{metalness:.1,roughness:.22}),scrM=M(263172,{metalness:.1,roughness:.06}),blk=M(0,{roughness:.15,metalness:.1}),l1=M(659996,{metalness:.7,roughness:.08}),l2=M(1317422,{metalness:.7,roughness:.05}),l3=M(1909056,{metalness:.6,roughness:.03}),l4=M(7173048,{roughness:.1}),l5=M(1515048,{metalness:.5,roughness:.1}),polM=M(15001064,{metalness:1,roughness:.12}),gl=M(329226,{metalness:.3,roughness:.04}),ink=M(7040371,{metalness:.5,roughness:.5}),sapM=M(12567240,{metalness:.6,roughness:.1});
function rr2(w,h,rt,rb){var s=new THREE.Shape,x=-w/2,y=-h/2;s.moveTo(x+rb,y);s.lineTo(x+w-rb,y);s.absarc(x+w-rb,y+rb,rb,-Math.PI/2,0,!1);s.lineTo(x+w,y+h-rt);s.absarc(x+w-rt,y+h-rt,rt,0,Math.PI/2,!1);s.lineTo(x+rt,y+h);s.absarc(x+rt,y+h-rt,rt,Math.PI/2,Math.PI,!1);s.lineTo(x,y+rb);s.absarc(x+rb,y+rb,rb,Math.PI,1.5*Math.PI,!1);return s}
function slab2(w,h,rt,rb,d,bv,mat,z,y){var g=new THREE.ExtrudeGeometry(rr2(w-2*bv,h-2*bv,Math.max(.0004,rt-bv),Math.max(.0004,rb-bv)),{depth:d,bevelEnabled:bv>0,bevelThickness:bv,bevelSize:bv,bevelSegments:5,curveSegments:40});g.translate(0,0,-d/2);var m=new THREE.Mesh(g,mat);m.position.set(0,y,z);ph.add(m);return m}
function bx(w,h,d,x,y,z,mat){var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);ph.add(m);return m}
// Body: frame, flat back plate, front glass, display, Dynamic Island.
slab(W,H,R,D-.0036,.0018,frameM,0,ph);
slab(W-.0036,H-.0036,R-.0018,.0004,0,backM,-D/2-.0002,ph);slab(W-.0012,H-.0012,R-.0006,.0003,0,blk,D/2+.0001,ph);
slab(W-2*BZ,H-2*BZ,R-BZ,.0003,0,scrM,D/2+.00015,ph);
var iy=H/2-BZ-.07926*(W-2*BZ);slab(.2297*(W-2*BZ),.0893*(W-2*BZ),.04465*(W-2*BZ),.0003,0,blk,D/2+.0004,ph).position.y=iy;
var fc=new THREE.Mesh(new THREE.CylinderGeometry(.0012,.0012,.0003,24),M(790053,{metalness:.7,roughness:.05}));fc.rotation.x=Math.PI/2;fc.position.set(.0046,iy,D/2+.0007);ph.add(fc);
// Back: plateau across the top (flush with the sides), glass panel below.
var hp=.33*H,py=H/2-hp/2;slab2(W,hp,R,.0075,.0016,.0007,backM,-D/2-.0007,py);
var gh=H-hp-.0012-.005;slab2(W-.0088,gh,.0075,.0075,.0002,.0002,glassM,-D/2-.0005,H/2-hp-.0012-gh/2);
var ac=document.createElement("canvas");ac.width=ac.height=256;var ax=ac.getContext("2d");ax.scale(256/24,256/24);ax.fillStyle="#fff";ax.fill(new Path2D("M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"));
var at=new THREE.CanvasTexture(ac);at.anisotropy=8;var lg=new THREE.Mesh(new THREE.PlaneGeometry(.0155,.0155),M(16053751,{map:at,transparent:!0,alphaTest:.35,metalness:.5,roughness:.12}));lg.rotation.y=Math.PI;lg.position.set(0,-.023,-D/2-.00095);ph.add(lg);
// Camera system, as seen from the back: two lenses left, one centre, flash/LiDAR/mic right.
var PZ=-D/2-.0022,ringG=new THREE.TorusGeometry(.0088,.0005,10,56),cyG={};
function cyl(r,h,mat,x,y){var k=r+"_"+h,ge=cyG[k]||(cyG[k]=new THREE.CylinderGeometry(r,r,h,48)),m=new THREE.Mesh(ge,mat);m.rotation.x=Math.PI/2;m.position.set(x,y,PZ-h/2);ph.add(m);return m}
function lens(x,y){cyl(.0092,.0012,polM,x,y);cyl(.0083,.0016,gl,x,y);var t=new THREE.Mesh(ringG,polM);t.position.set(x,y,PZ-.0013);ph.add(t);
cyl(.0062,.0018,l1,x,y);cyl(.0044,.0019,l2,x,y);cyl(.0026,.002,l3,x,y);cyl(.0007,.0021,l4,x+.0009,y+.0009)}
lens(.0231,.0595);lens(.0231,.0392);lens(.0067,.0485);
var fx=-.0224;cyl(.0044,.0011,polM,fx,.0392);cyl(.0038,.0013,gl,fx,.0392);
var ft=new THREE.Mesh(new THREE.TorusGeometry(.0044,.0004,10,40),polM);ft.position.set(fx,.0584,PZ-.001);ph.add(ft);cyl(.0043,.0008,polM,fx,.0584);cyl(.0038,.0011,gl,fx,.0584);cyl(.0016,.0012,l5,fx,.0584);cyl(.0006,.0004,gl,fx,.0485);
// Edges: antenna bands, ports, speaker holes, mic.
[1,-1].forEach(function(s){bx(.00025,.00028,.0046,s*(W/2-.00004),H/2-.1*H,0,ink);bx(.00025,.00028,.0046,s*(W/2-.00004),-H/2+.093*H,0,ink)});
bx(.0088,.0006,.0027,0,-H/2+.0001,0,gl);
var hg=new THREE.CylinderGeometry(.00035,.00035,.0006,10);[-1,1].forEach(function(s){for(var i=0;i<6;i++){var h=new THREE.Mesh(hg,gl);h.position.set(s*(.0108+i*.0012),-H/2+.0001,0);ph.add(h)}});
var th=new THREE.Mesh(hg,gl);th.position.set(.0149,H/2-.0001,0);ph.add(th);
// Buttons. Right: side button and Camera Control. Left: Action button and volume pair, SIM slot.
var pg=new THREE.Matrix4().set(0,0,1,0,1,0,0,0,0,1,0,0,0,0,0,1);
function btn(L,wd,out,s,y,mat){var g=new THREE.ExtrudeGeometry(rr(L-.0006,wd-.0006,(wd-.0006)/2*.96),{depth:out,bevelEnabled:!0,bevelThickness:.0002,bevelSize:.0003,bevelSegments:3,curveSegments:16});g.applyMatrix4(pg);var m=new THREE.Mesh(g,mat);m.rotation.y=s<0?Math.PI:0;m.position.set(s*(W/2-.0006),y,0);ph.add(m);return m}
btn(.016,.0026,.001,1,H/2-.34*H,polM);
btn(.0145,.0028,.0009,1,H/2-.68*H,polM);btn(.0116,.0013,.0011,1,H/2-.68*H,sapM);
btn(.0085,.0026,.001,-1,H/2-.222*H,polM);btn(.0135,.0026,.001,-1,H/2-.37*H+.00875,polM);btn(.0135,.0026,.001,-1,H/2-.37*H-.00875,polM);
bx(.0002,.0125,.0007,-W/2,H/2-.66*H,0,ink);
// Static model: merge the parts into one mesh per material (16 draw calls instead of ~100) and free the originals.
(function(){var by={};ph.children.slice().forEach(function(c){if(!c.isMesh)return;c.updateMatrix();var g=c.geometry.clone();g.applyMatrix4(c.matrix);if(g.index)g=g.toNonIndexed();(by[c.material.uuid]||(by[c.material.uuid]={m:c.material,g:[]})).g.push(g);ph.remove(c);c.geometry.dispose()});for(var k in by){var L=by[k].g,mg=new THREE.BufferGeometry;["position","normal","uv"].forEach(function(a){var n=0,o=0,it=L[0].attributes[a].itemSize;L.forEach(function(g){n+=g.attributes[a].array.length});var ar=new Float32Array(n);L.forEach(function(g){ar.set(g.attributes[a].array,o);o+=g.attributes[a].array.length});mg.setAttribute(a,new THREE.BufferAttribute(ar,it))});L.forEach(function(g){g.dispose()});ph.add(new THREE.Mesh(mg,by[k].m))}ringG.dispose();hg.dispose();for(var q in cyG)cyG[q].dispose()})();
root.position.copy(PHN.rp);root.quaternion.copy(PHN.rq);root.scale.setScalar(1.2);root.position.y=PHN.rp.y;scene.add(root);PHN.root=root;
hit(.1,.19,.07,0,0,0,root,"Phone",2.2,function(){AU.click();var P=window.PhoneIntro;if(!P){PHN.held=PHN.held?0:1;return}PHN.held?P.close():(PHN.held=1,P.open(function(){PHN.held=0}))});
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
    if(PHN.as){
      root.position.copy(PHN.rp);
      root.quaternion.copy(PHN.rq);
      root.scale.setScalar(1.2);
      PHN.as=0;
    }
    return;
  }
  var gr=hh===2||project?glEl.getBoundingClientRect():null;
  var vw=gr&&(gr.width||innerWidth),vh=gr&&(gr.height||LVH()),scale=1.2;
  if(hh!==PHN.pv){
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
    PHN.tq.copy(camera.quaternion).multiply(PHN.tl);
  }else{
    PHN.tp.copy(PHN.rp);
    PHN.tq.copy(PHN.rq);
  }
  var u=Math.min(1,(n-PHN.as)/(hh?800:700));
  if(u<1){
    var e=u*u*u*(u*(6*u-15)+10);
    root.position.lerpVectors(PHN.sp,PHN.tp,e);
    root.quaternion.copy(PHN.sq).slerp(PHN.tq,e);
    root.scale.setScalar(PHN.ss+(scale-PHN.ss)*e);
  }else{
    var k=1-Math.exp(-dt*16);
    root.position.lerp(PHN.tp,k);
    root.quaternion.slerp(PHN.tq,k);
    root.scale.setScalar(root.scale.x+(scale-root.scale.x)*k);
  }
// Screen corners -> CSS px, so phone.ts can map the lock-screen DOM onto the 3D screen (matrix3d).
if(project){root.updateMatrixWorld(!0);var q=[],ok=!0,ox=gr.left,oy=gr.top,v=PHN.cv;for(var ci=0;ci<4;ci++){v.set(PHN.lc[ci][0],PHN.lc[ci][1],PHN.lz).applyMatrix4(root.matrixWorld).applyMatrix4(camera.matrixWorldInverse);if(v.z>-camera.near){ok=!1;break}v.applyMatrix4(camera.projectionMatrix);q.push([ox+(.5*v.x+.5)*vw,oy+(.5-.5*v.y)*vh])}P.place(ok?q:null);if(PHN.held&&echoOpen)P.close()}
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
function tog(k){if(k==="room"){toggleCeiling(function(){return L.room},function(v){L.room=v},POS.room);return}L[k]=L[k]?0:1;"tv"===k?AU.tv(POS.tv,L[k]):AU.lamp(POS[k],L[k]);refresh()}var Sc={movie:function(){L.room=0;L.desk=0;L.bed=0;L.tv=1;L.col="blue";L.bri=.35},bed:function(){L.room=0;L.desk=0;L.bed=1;L.tv=0;L.spk=0;L.bri=.4},party:function(){L.room=0;L.desk=0;L.bed=0;L.tv=1;L.spk=1;L.col="rainbow";L.bri=1},morn:function(){L.room=1;L.desk=1;L.bed=1;L.tv=0;L.col="warm";L.bri=1},off:function(){L.room=L.desk=L.bed=L.tv=L.spk=0;}};var yaw=0,pitch=0,roll=0,awake=!1,sitting=null,tw=null,echoOpen=!1,keys={},drag=null,td=null,headBob=0,lastPh=0,side=1;function setFov(){camera.fov=fovBase*fz;camera.updateProjectionMatrix()}function ease(k){return k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2}function goTo(t,ms,cb,ez){tw={ez:ez,f:{x:camera.position.x,y:camera.position.y,z:camera.position.z,yaw:yaw,pitch:pitch,fz:fz,rz:roll},t:t,t0:performance.now(),ms:ms,cb:cb}}function twStep(now){var k=Math.min(1,(now-tw.t0)/tw.ms),e=(tw.ez||ease)(k),F=tw.f,T=tw.t;function mx(a,b){return a+(b-a)*e}null!=T.x&&(camera.position.x=mx(F.x,T.x));null!=T.y&&(camera.position.y=mx(F.y,T.y));null!=T.z&&(camera.position.z=mx(F.z,T.z));if(null!=T.yaw){var d=T.yaw-F.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));yaw=F.yaw+d*e}null!=T.pitch&&(pitch=mx(F.pitch,T.pitch));null!=T.rz&&(roll=mx(F.rz,T.rz));if(null!=T.fz){fz=mx(F.fz,T.fz);setFov()}if(k>=1){var cb=tw.cb;tw=null;cb&&cb()}}function cpos(y){return{x:camera.position.x,y:null==y?.1:y,z:camera.position.z}}function chairFit(s){
  var t=Math.tan(camera.fov*Math.PI/360),d=Math.max(1.02,1.37/(1.76*t*innerWidth/LVH()),.48/(1.6*t));
  var seat=dk.localToWorld(new THREE.Vector3(-.035,1.19,-.176+d));
  var out=dk.localToWorld(new THREE.Vector3(0,0,1.55));
  s.x=seat.x;s.y=seat.y;s.z=seat.z;s.yaw=dk.rotation.y;s.pitch=0;
  s.out={x:out.x,z:out.z,yaw:s.yaw};
}function sit(s){if(!(sitting||tw||echoOpen)){sitting=s;"chair"===s.k&&chairFit(s);awake=!1;AU.rustle(cpos(.6),5);AU.creak(cpos(.4));AU.sit(cpos(.5));goTo({x:s.x,y:s.y,z:s.z,yaw:s.yaw,pitch:s.pitch,fz:s.fit?1:null},1e3,function(){standBtn.style.display="block";"chair"===s.k&&lapShow(!0)})}}function stand(){var s=sitting;if(s&&!tw){standBtn.style.display="none";lapShow(!1);try{window.WinOS&&WinOS.close()}catch(e){}AU.rustle(cpos(.6),4);goTo({x:s.out.x,y:EYE+floorHeight(s.out.x,s.out.z),z:s.out.z,yaw:s.out.yaw,pitch:0,fz:s.fit?1:null},900,function(){sitting=null;awake=!0;pvx=pvz=0;AU.step("wood",cpos(0),.8)})}}standBtn.onclick=stand;var nbEl=null,nbV=new THREE.Vector3,nbUn=!0;try{nbUn=!localStorage.getItem("birthday-ntf-opened2")}catch(e){}addEventListener("ntf:read",function(){nbUn=!1;nbEl&&(nbEl.style.display="none")});var chkEl=null,chkDone=0;function chkStep(){if(chkDone)return;var on=nbUn&&awake&&!PHN.held&&!echoOpen&&!document.querySelector("#winmsg.on");if(!chkEl){if(!on)return;chkEl=tipEl("tipchk","");chkEl.style.display="flex";chkEl.style.alignItems="center";chkEl.style.gap="8px";chkEl._on=-1;chkEl.innerHTML='<i style="flex:none;width:10px;height:10px;border-radius:50%;background:#ff4d1f;box-shadow:0 0 8px rgba(255,77,31,.8);transition:background .4s,box-shadow .4s"></i><span>Check your phone for unread notifications</span>'}on=on?1:0;if(chkEl._on!==on){chkEl._on=on;tipOn(chkEl,on)}}addEventListener("ntf:read",function(){if(!chkEl)return;var d=chkEl.querySelector("i");d.style.background="rgba(255,255,255,.85)";d.style.boxShadow="none";chkEl.querySelector("span").textContent="No unread notifications";chkEl._on=1;tipOn(chkEl,!0);setTimeout(function(){chkDone=1;tipOn(chkEl,!1)},1600)});function nbStep(){chkStep();if(!nbUn||!PHN.root)return;if(!nbEl){nbEl=document.createElement("div");nbEl.style.cssText="position:fixed;left:0;top:0;z-index:7;pointer-events:none;display:none;align-items:center;gap:6px;padding:5px 10px 5px 7px;border-radius:999px;background:rgba(20,20,24,.62);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:#fff;font:600 12px -apple-system,system-ui,sans-serif;white-space:nowrap";nbEl.innerHTML='<i style="width:11px;height:11px;border-radius:50%;background:#ff5a1f;box-shadow:0 0 8px rgba(255,90,31,.8);display:block"></i><span>2 unread notifications</span>';document.body.appendChild(nbEl)}var ok=(awake||sitting)&&!PHN.held&&!echoOpen&&!tw&&camera.position.distanceTo(PHN.root.position)<5;if(ok){nbV.copy(PHN.root.position);nbV.y+=.07;nbV.project(camera);ok=nbV.z<1&&Math.abs(nbV.x)<1.1&&Math.abs(nbV.y)<1.1}if(!ok){nbEl._s&&(nbEl._s=0,nbEl.style.display="none");return}nbEl._s||(nbEl._s=1,nbEl.style.transition="none",nbEl.style.opacity=0,nbEl.style.display="flex",void nbEl.offsetWidth,nbEl.style.transition="opacity .6s ease",nbEl.style.opacity=1);nbEl.style.transform="translate("+((.5*nbV.x+.5)*innerWidth).toFixed(1)+"px,"+((.5-.5*nbV.y)*LVH()).toFixed(1)+"px) translate(-50%,-130%)"}function tipEl(id,txt){var e=document.getElementById(id);if(!e){e=document.createElement("div");e.id=id;e.style.cssText="position:fixed;z-index:2147483000;top:calc(12px + env(safe-area-inset-top,0px));left:calc(12px + env(safe-area-inset-left,0px));max-width:62vw;display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:16px;color:#fff;font:500 14px/1.3 -apple-system,BlinkMacSystemFont,\"SF Pro Text\",sans-serif;background:rgba(60,60,67,.38);-webkit-backdrop-filter:blur(18px) saturate(1.3);backdrop-filter:blur(18px) saturate(1.3);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);pointer-events:none;opacity:0;transform:translateY(-8px);transition:opacity .5s,transform .5s";document.body.appendChild(e)}e.textContent=txt;return e}function tipOn(e,on){void e.offsetWidth;e.style.opacity=on?"1":"0";e.style.transform=on?"none":"translateY(-8px)"}var LPK="birthday-laptop-started2",lapTip=null;function lapShow(on){try{on&&localStorage.getItem(LPK)&&(on=!1)}catch(e){}if(!lapTip&&!on)return;lapTip=lapTip||tipEl("tiplap","Click on the screen to start the desktop PC");tipOn(lapTip,on)}var rc=new THREE.Raycaster,v2=new THREE.Vector2;function pick(cx,cy){v2.set(cx/innerWidth*2-1,-cy/LVH()*2+1);rc.setFromCamera(v2,camera);var hs=rc.intersectObjects(inter,!1).filter(function(h){return canInteract(h.object,camera.position)});for(var pi=0;pi<hs.length;pi++)if("Phone"===hs[pi].object.userData.n||hs[pi].object.userData.pri)return hs[pi];return hs[0]||null}function tap(cx,cy){
  if(!(awake||sitting)||echoOpen||tw)return false;
  var h=pick(cx,cy);
  if(!h||h.distance>h.object.userData.r)return false;
  h.object.userData.f(h);
  return true;
}function canInteract(obj,player){
  if(obj.userData.available)return obj.userData.available(player);
  var zone=houseZone(player.x,player.z);
  return !!obj.userData.roomDevice && zone===deviceRooms.active;
}
var echoSave=null,eEl=$("#echo"),epg=$("#epg"),enav=$("#enav"),ePage="home";var IX={bulb:ico('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>'),spark:ico('<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z"/><path d="M19 15v4M17 17h4"/>'),tv:ico('<rect x="2" y="5" width="20" height="13" rx="2"/><path d="M8 21h8M12 18v3"/>'),spk:ico('<rect x="6" y="3" width="12" height="18" rx="3"/><circle cx="12" cy="14" r="3"/><circle cx="12" cy="7.5" r=".8"/>'),door:ico('<path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M4 21h16"/><circle cx="14.5" cy="12.5" r=".9"/>'),moon:ico('<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>'),film:ico('<rect x="3" y="10" width="18" height="11" rx="2"/><path d="M3 10l2.5-5 14-1-.5 6M8 5l-1.5 5M13 4.5L11.5 10"/>'),bed:ico('<path d="M3 19V6M3 15h18v4M21 15v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11.5" r="1.6"/>'),party:ico('<path d="M4 20l4-11 7 7z"/><path d="M13 5l1-2M17 8l2-1M16 12l3 1"/>'),sun:ico('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19"/>'),cloud:ico('<path d="M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 9a4.5 4.5 0 0 1 0 9z"/>'),x:ico('<path d="M6 6l12 12M18 6L6 18"/>')};function hubTime(d) {
  return d.toLocaleTimeString([], {hour:"numeric", minute:"2-digit", hour12:true}).replace(/\s*[AP]M$/i, "");
}
function hubDate(d) {
  return d.toLocaleDateString([], {weekday:"short", month:"short", day:"numeric"});
}
function ewxLoad() {
  if (document.hidden) return;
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
ewxLoad();
setInterval(ewxLoad, 6e5);
$("#eexit").innerHTML = IX.x;
var NAV=[["home","Home"],["lights","Lights"],["dev","Devices"],["scn","Scenes"],["gfx","Graphics"],["av","Audio & Video"]];var COLS=[["warm","Warm","#ffe2b0"],["pink","Pink","#ffa8d2"],["lilac","Lilac","#c9b3ff"],["blue","Blue","#9cc8ff"],["mint","Mint","#a8ffd9"],["rainbow","Aurora","linear-gradient(90deg,#ff7eb6,#ffe08a,#8affc1,#7ab8ff,#c9a0ff)"]];function sw(on,a,t,s,dis){return'<button class="rw'+(dis?" dis":"")+'"'+(dis?" disabled":"")+' data-a="'+a+'"><span><b>'+t+"</b>"+(s?"<small>"+s+"</small>":"")+'</span><i class="sw'+(on?" on":"")+'"></i></button>'}function tile(a,ic,t,on,dis,status){return'<button class="tl'+(on?" on":"")+(dis?" dis":"")+'"'+(dis?" disabled":"")+' data-a="'+a+'"><em>'+ic+"</em><b>"+t+"</b><small>"+(status || (on?"On":"Off"))+"</small></button>"}function card(a,ic,t,s,bt){return'<div class="cd"><em>'+ic+"</em><b>"+t+"</b><small>"+s+'</small><button data-a="'+a+'">'+bt+"</button></div>"}var FR=new THREE.Frustum(),FM=new THREE.Matrix4();
function hdrK(){return output.hdr}
function mergeGeos(gs,cs){var i,pc=0,ic=0;gs.forEach(function(g){pc+=g.attributes.position.count;ic+=g.index?g.index.count:g.attributes.position.count});var pos=new Float32Array(3*pc),nor=new Float32Array(3*pc),uv=new Float32Array(2*pc),col=cs?new Float32Array(3*pc):null,idx=new(pc>65535?Uint32Array:Uint16Array)(ic),po=0,io=0;gs.forEach(function(g,gi){var a=g.attributes,n=a.position.count;pos.set(a.position.array,3*po);a.normal&&nor.set(a.normal.array,3*po);a.uv&&uv.set(a.uv.array,2*po);if(col){var c=cs[gi];for(i=0;i<n;i++){col[3*(po+i)]=c.r;col[3*(po+i)+1]=c.g;col[3*(po+i)+2]=c.b}}if(g.index){for(i=0;i<g.index.count;i++)idx[io+i]=g.index.array[i]+po;io+=g.index.count}else{for(i=0;i<n;i++)idx[io+i]=po+i;io+=n}po+=n});var r=new THREE.BufferGeometry;r.setAttribute("position",new THREE.BufferAttribute(pos,3));r.setAttribute("normal",new THREE.BufferAttribute(nor,3));r.setAttribute("uv",new THREE.BufferAttribute(uv,2));col&&r.setAttribute("color",new THREE.BufferAttribute(col,3));r.setIndex(new THREE.BufferAttribute(idx,1));r.computeBoundingSphere();return r}function mergeByMat(list,parent){
  var materials=new Map(), inverse=parent.matrixWorld.clone().invert(), transform=new THREE.Matrix4();
  for(var mesh of list){
    var peers=materials.get(mesh.material);
    if(!peers)materials.set(mesh.material,peers=[]);
    peers.push(mesh);
  }
  for(var [material,peers] of materials){
    if(peers.length<2)continue;
    var geos=peers.map(function(o){return o.geometry.clone().applyMatrix4(transform.multiplyMatrices(inverse,o.matrixWorld))});
    var mesh=new THREE.Mesh(mergeGeos(geos),material);
    mesh.matrixAutoUpdate=false;
    mesh.userData.merged=1;
    parent.add(mesh);
    for(var geo of geos)geo.dispose();
    for(var previous of peers)previous.parent.remove(previous);
  }
}function dedupeMats(list){var c={};list.forEach(function(o){var m=o.material;if(!(!m.isMeshStandardMaterial||m.map||m.emissiveMap)){var k=[m.color.getHex(),m.roughness,m.metalness,m.side,m.transparent?1:0,m.opacity,m.emissive.getHex(),m.emissiveIntensity,m.flatShading?1:0].join();c[k]?o.material=c[k]:c[k]=m}})}
function optScene(){scene.updateMatrixWorld(!0);var dyn=home.groups.concat(deviceRooms.roots),cand=[];scene.traverse(function(o){if(o.isMesh&&o.userData.st&&!Array.isArray(o.material)&&!1!==o.material.visible){for(var p=o.parent;p;p=p.parent)if(dyn.indexOf(p)>=0)return;cand.push(o)}});dedupeMats(cand);mergeByMat(cand,scene);
for(var root of [dk,tg,bd]){
  mergeByMat(root.children.filter(function(o){return o.isMesh&&o.userData.st&&!Array.isArray(o.material)}),root);
}
}
var resolutionScales=[1,.88,.77,.67,.58,.5],scaleDirty=false;
function drsApply(){
  drs.s=resolutionScales[drs.lv];
  scaleDirty=true;
}
function resetResolutionSamples(){
  drs.sum=drs.n=drs.slow=0;
}
function reduceResolution(now,levels){
  if(now<drs.hold||drs.lv===resolutionScales.length-1)return;
  if(drs.raised&&now-drs.raised<5000)drs.lt=Math.min(90000,2*drs.lt);
  drs.lv=Math.min(drs.lv+levels,resolutionScales.length-1);
  drs.good=0;
  drs.lock=now+drs.lt;
  drs.hold=now+(mobileVideoBudget?350:900);
  drsApply();
}
function drsAdapt(gapMs,now,limit){
  if(!G.drs||gapMs===undefined)return;
  var raw=gapMs/1000;
  var target=1/(limit||60);
  drs.sum+=Math.min(raw,.25);
  if(raw>1.8*target)drs.slow++;
  if(++drs.n<(mobileVideoBudget?12:36))return;

  var average=drs.sum/drs.n;
  var frequentHitches=drs.slow>=2;
  resetResolutionSamples();
  if(now<drs.hold)return;

  if((average>1.14*target||frequentHitches)&&drs.lv<resolutionScales.length-1){
    reduceResolution(now,1);
  }else if(!frequentHitches&&average<1.05*target){
    if(++drs.good>=(mobileVideoBudget?24:8)&&drs.lv>0&&now>drs.lock){
      drs.lv--;
      drs.good=0;
      drs.raised=now;
      drs.hold=now+900;
      drsApply();
    }
  }else{
    drs.good=0;
  }
}
function applyDetail(){var on=!!G.md,Wt=new THREE.Color(1,1,1),seen=new Set;scene.traverse(function(o){var m=o.material;m&&(Array.isArray(m)?m:[m]).forEach(function(mm){if(seen.has(mm)||!mm.isMeshPhysicalMaterial)return;seen.add(mm);var u=mm.userData,s;if(u.fabric){s=on?.55:0;var was=mm.sheen>0;mm.sheen=s;if(s){mm.sheenRoughness=.5;mm.sheenColor.copy(mm.color).lerp(Wt,.5)}was!==s>0&&(mm.needsUpdate=!0)}if(u.coat){var wc=mm.clearcoat>0;mm.clearcoat=on?u.coat:0;mm.clearcoatRoughness=.18;wc!==on&&(mm.needsUpdate=!0)}})})}function applyAniso(){var a=Math.min(+G.an,renderer.getMaxAnisotropy());scene.traverse(function(o){var m=o.material;m&&(Array.isArray(m)?m:[m]).forEach(function(mm){["map","emissiveMap"].forEach(function(k){var t=mm[k];if(t&&t.anisotropy!==a){t.anisotropy=a;t.needsUpdate=!0}})})})}function setGfx(k,v){
  var reset=k==="q"||k==="res"||k==="drs";
  if(reset||k==="fps"||k==="reflections")resetResolutionSamples();
  if(k==="q") Object.assign(G,GRAPHICS_PRESETS[v]);
  else G[k]=["meter","drs","md"].includes(k)?+v:v;
  if(reset){
    Object.assign(drs,{lv:0,good:0,lock:0,hold:performance.now()+1500});
    drsApply();
  }
  if(k==="reflections")drsApply();
  if(k==="q"||k==="an")applyAniso();
  if(k==="q"||k==="md")applyDetail();
  roomReflections.setMode(G.reflections);
  fpsEl.style.display=G.meter?"block":"none";
  try{localStorage.setItem(GRAPHICS_KEY,JSON.stringify(G))}catch(e){}
}function seg(k,t,o){
return'<div class="gp"><div class="lbl">'+t+'</div><div class="sg">'+o.map(function(x){return'<button class="'+(String(G[k])===x[0]?"on":"")+'" data-a="g:'+k+":"+x[0]+'">'+x[1]+"</button>"}).join("")+"</div></div>"}var AVx=window.AV||(window.AV={vol:"100",sfx:1,amb:1,spatial:1,hdrb:0,capt:0,hap:1,silent:0,p3:0,lowlat:1,surr:"auto",sr:"48",hrtf:0,plat:"pc"});function segA(k,t,o){return'<div class="gp"><div class="lbl">'+t+'</div><div class="sg">'+o.map(function(x){return'<button class="'+(String(AVx[k])===x[0]?"on":"")+'" data-a="av:'+k+":"+x[0]+'">'+x[1]+"</button>"}).join("")+"</div></div>"}function swA(k,t,s){return sw(AVx[k],"av:"+k+":"+(AVx[k]?0:1),t,s)}function avSet(k,v){AVx[k]=/^(vol|surr|sr)$/.test(k)?v:+v;try{localStorage.setItem("birthday-av2",JSON.stringify(AVx))}catch(e){}if("vol"===k)AU.vol(+v/100);else if("amb"===k)AU.amb(AVx.amb?1:0);else if("hdrb"===k)lamps.forEach(function(o){o.ap(o.cur)});else if(/^(surr|sr|lowlat|silent|p3)$/.test(k))toast("Restart to apply this setting")}function avPage(){var P=AVx.plat,c3;c3="ios"===P?swA("hap","Haptic Feedback","Taptic Engine feedback on supported room taps")+swA("silent","Play Over Silent Switch","Keep sound on when the ringer is muted")+swA("p3","Vivid Colors (Display P3)","Richer colors on iPhone screens"):"and"===P?swA("lowlat","Low-Latency Audio","Faster sound response")+swA("p3","Vivid Colors (Display P3)","Richer colors on wide-gamut screens"):segA("surr","Speaker Layout",[["auto","Auto"],["stereo","Stereo"],["5.1","5.1"],["7.1","7.1"]])+segA("sr","Sample Rate",[["44","44.1 kHz"],["48","48 kHz"],["96","96 kHz"]])+swA("hrtf","Headphone Virtualization","Surround-style 3D sound on headphones");return'<div class="lt"><div class="col">'+segA("vol","Room Volume",[["50","50%"],["80","80%"],["100","100%"]])+swA("sfx","Sound Effects","Room, lamp, drawer and TV sounds")+swA("amb","Ambient Room Sound","Soft night atmosphere outside")+'</div><div class="col">'+swA("spatial","Spatial Audio","3D positioned sound around the room")+swA("hdrb","HDR Highlight Boost","Brighter TV screen on HDR displays")+swA("capt","Captions","Shown on TV videos when available")+'</div><div class="col"><div class="lbl">'+{ios:"iPhone",and:"Android",pc:"PC"}[P]+' Options</div>'+c3+'<div class="lbl" style="font-size:10.5px;line-height:1.45">Some settings apply after restarting.</div></div></div>'}function gfxPage(){return'<div class="lt"><div class="col">'+seg("q","Quality Preset",[["low","Low"],["med","Medium"],["high","High"],["ultra","Ultra"]])+seg("res","Render Scale",[["auto","Auto"],["0.75","75%"],["1","100%"],["1.5","150%"],["2","200%"]])+'<div class="lbl">Render Scale sets the internal resolution. Higher is sharper but heavier on the GPU.</div></div><div class="col">'+seg("an","Texture Sharpness",[["1","Off"],["2","2×"],["8","8×"],["16","16×"]])+seg("fps","Frame Rate Limit",[["0","Max"],["60","60 FPS"],["30","30 FPS"]])+'</div><div class="col">'+sw(G.drs,"g:drs:"+(G.drs?0:1),"Dynamic Resolution","Lowers the Render Scale automatically to keep the frame rate stable")+sw(G.meter,"g:meter:"+(G.meter?0:1),"FPS Counter","Shows frames per second on screen")+sw(G.md,"g:md:"+(G.md?0:1),"Material Detail","Fabric sheen and polished clearcoat on furniture and floors")+seg("reflections","Reflections",REFLECTION_OPTIONS)+'<div class="lbl">Live probes update while desktop movement is idle. High sharpens reflections and adds bloom.</div>'+'</div></div>'}function greet(d){var h=d.getHours();return h<12?"Good morning":h<18?"Good afternoon":"Good evening"}function hubDashboard(d) {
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
for(i=0;i<b.attributes.length;i++){t=b.attributes[i];a.getAttribute(t.name)!==t.value&&a.setAttribute(t.name,t.value)}if(a.childNodes.length===b.childNodes.length)for(i=0;i<b.childNodes.length;i++)morph(a.childNodes[i],b.childNodes[i]);else a.innerHTML=b.innerHTML}else a.nodeValue!==b.nodeValue&&(a.nodeValue=b.nodeValue);else a.replaceWith(b)}function tick1(){if(document.hidden)return;if(hubIdle)hubSync();if(echoOpen){var d=new Date,t=pad(d.getHours())+":"+pad(d.getMinutes());$("#eclk").textContent=t;var b=$("#ebig");if(b){b.textContent=hubTime(d);$("#hub-date").textContent=hubDate(d);$("#hub-greeting").textContent=greet(d)}}}setInterval(tick1,1e3);function refresh(){render()}eEl.addEventListener("click",function(e){var b=e.target.closest("[data-a]");if(b){var a=b.getAttribute("data-a").split(":"),k=a[0],v=a[1];AU.click();if("party"===k){window.dispatchEvent(new Event("mansion:party-settings"));return}if("nav"===k)ePage=v;else"col"===k?L.col=v:"g"===k?setGfx(v,a[2]):"av"===k?avSet(v,a[2]):"scene"===k?function(){Sc[v]()}():null!=L[k]&&(L[k]=L[k]?0:1);render();if("nav"!==k){var el=epg.querySelector('[data-a="'+b.getAttribute("data-a")+'"]');if(el){el.classList.remove("bmp");el.offsetWidth;el.classList.add("bmp")}}}});eEl.addEventListener("input",function(e){"ebri"===e.target.id&&(L.bri=e.target.value/100)});eEl.addEventListener("change",function(e){var t=e.target;if(t.getAttribute&&"rtm"===t.getAttribute("data-sel")){AU.click();setGfx("rtm",t.value);render()}});function hubPose(){var n=new THREE.Vector3(0,0,1).applyQuaternion(ep.getWorldQuaternion(new THREE.Quaternion)),fz=.42,w=innerWidth,h=LVH(),px=w<h?Math.min(.92*h,1.46*w):Math.min(.92*w,1.44*h),d=.307*h/(2*Math.tan(fovBase*fz*Math.PI/360)*px),p=ep.getWorldPosition(new THREE.Vector3).addScaledVector(n,d);return{x:p.x,y:p.y,z:p.z,yaw:Math.atan2(n.x,n.z),pitch:-Math.asin(n.y),rz:w<h?Math.PI/2:0,fz:fz}}
// Pin the Hub's 512x320 DOM interface onto the four projected corners of the 3D screen.
/* Idle Hub: show the real DOM dashboard on the wall panel, so it is sharp and HDR. It repaints only when its content changes. */
var hubIdle=!1,hubKey="",hubT=0,hubIW=0,hubClk=null,hubCt=null,hubWall=ep.material.map;
// Idle clock face: one small canvas texture redrawn once a minute. No DOM is built, projected or composited until the Hub is opened.
function hubSync(){var k=hubTime(new Date);if(k===hubKey&&hubClk)return;hubKey=k;if(!hubClk){hubClk=document.createElement("canvas");hubClk.width=1024;hubClk.height=640;hubCt=new THREE.CanvasTexture(hubClk);hubCt.anisotropy=8;hubCt.generateMipmaps=!1;hubCt.minFilter=THREE.LinearFilter}var x=hubClk.getContext("2d"),fs=143.36;x.setTransform(2,0,0,2,0,0);x.fillStyle="#000";x.fillRect(0,0,512,320);x.font="300 "+fs+"px "+getComputedStyle(eEl).fontFamily;"letterSpacing"in x&&(x.letterSpacing=-.065*fs+"px");x.textAlign="center";x.textBaseline="middle";x.fillStyle="#fff";x.fillText(k,256,160);hubIW=x.measureText(k).width;hubCt.needsUpdate=!0}
function hubShow(on){if(on===hubIdle)return;hubIdle=on;if(on){hubKey="";hubSync()}ep.material.map=on?hubCt:hubWall;ep.material.color.setHex(16777215);ep.material.needsUpdate=!0}
function hubOff(e){for(var x=0,y=0,s=$("#escr"),n=e;n&&n!==s;n=n.offsetParent)x+=n.offsetLeft,y+=n.offsetTop;return{x:x,y:y,w:e.offsetWidth}}
function hubFly(a){var b=$("#ebig");if(a&&b&&a.w){var z=hubOff(b),s=b.style;s.transition="none";s.transformOrigin="0 0";s.transform="translate("+(a.x-z.x)+"px,"+(a.y-z.y)+"px) scale("+a.w/z.w+")";b.offsetWidth;s.transition="transform 1.15s cubic-bezier(.22,1,.3,1)";s.transform="none";eEl.classList.add("fl");setTimeout(function(){s.transition=s.transform=s.transformOrigin="";eEl.classList.remove("fl")},1700)}}
function hubGate(){if(!(awake||sitting)||tw||cupBusy||window.WINFULL||(window.PHN&&PHN.held)||!deviceRooms.isBedroom(houseZone(camera.position.x,camera.position.z)))return!1;var d=camera.position.clone().sub(ep.getWorldPosition(new THREE.Vector3));return d.length()<6&&d.dot(new THREE.Vector3(0,0,1).applyQuaternion(ep.getWorldQuaternion(new THREE.Quaternion)))>0}
function hubStep(){if(!echoOpen){var hn=performance.now();if(hn-hubT<250)return;hubT=hn}ep.updateWorldMatrix(!0,!1);camera.updateMatrixWorld();if(!echoOpen){var on=hubGate()&&[[-1,1],[1,1],[1,-1],[-1,-1]].every(function(c){return new THREE.Vector3(.1535*c[0],.096*c[1],0).applyMatrix4(ep.matrixWorld).applyMatrix4(camera.matrixWorldInverse).z<-camera.near});hubShow(on);return}var W=innerWidth,H=LVH(),q=[[-1,1],[1,1],[1,-1],[-1,-1]].map(function(c){var v=new THREE.Vector3(.1535*c[0],.096*c[1],0).applyMatrix4(ep.matrixWorld).project(camera);return[(.5*v.x+.5)*W,(.5-.5*v.y)*H]}),p0=q[0],p1=q[1],p2=q[2],p3=q[3],dx1=p1[0]-p2[0],dx2=p3[0]-p2[0],dx3=p0[0]-p1[0]+p2[0]-p3[0],dy1=p1[1]-p2[1],dy2=p3[1]-p2[1],dy3=p0[1]-p1[1]+p2[1]-p3[1],den=dx1*dy2-dx2*dy1,g=(dx3*dy2-dx2*dy3)/den,k=(dx1*dy3-dx3*dy1)/den;var soft=echoOpen?"":"blur("+Math.min(3,Math.round(2.4*512/Math.max(1,Math.hypot(p1[0]-p0[0],p1[1]-p0[1])))/4)+"px)",es=$("#escr").style;es.filter!==soft&&(es.filter=soft);$("#escr").style.transform="matrix3d("+[(p1[0]-p0[0]+g*p1[0])/512,(p1[1]-p0[1]+g*p1[1])/512,0,g/512,(p3[0]-p0[0]+k*p3[0])/320,(p3[1]-p0[1]+k*p3[1])/320,0,k/320,0,0,1,0,p0[0],p0[1],0,1].join(",")+")"}
function openEcho(){if(!(echoOpen||tw||sitting)){var fa=hubIdle&&hubIW?{x:(512-hubIW)/2,y:90.47,w:hubIW}:null;hubShow(!1);$("#escr").style.filter="";echoOpen=!0;awake=!1;standBtn.style.display="none";echoSave={x:camera.position.x,y:camera.position.y,z:camera.position.z,yaw:yaw,pitch:pitch};AU.chime();ePage="home";epg.dataset.p="";render();hubStep();eEl.classList.add("on");hubFly(fa);goTo(hubPose(),1200)}}function hubBack(){var b=$("#ebig");eEl.classList.add("bk");if(!b||!hubIW)return;var z=hubOff(b),t=b.style;t.transformOrigin="0 0";t.transition="transform .95s cubic-bezier(.65,0,.35,1)";t.transform="translate("+((512-hubIW)/2-z.x)+"px,"+(90.47-z.y)+"px) scale("+hubIW/z.w+")"}
function closeEcho(){if(echoOpen&&!tw){AU.click();var s=echoSave;hubBack();goTo({x:s.x,y:s.y,z:s.z,yaw:s.yaw,pitch:s.pitch,rz:0,fz:1},1100,function(){eEl.classList.remove("on","bk");var b=$("#ebig");b&&(b.style.transition=b.style.transform=b.style.transformOrigin="");echoOpen=!1;awake=!0;pvx=pvz=0})}}$("#eexit").onclick=closeEcho;eEl.addEventListener("click",function(e){e.target===eEl&&closeEcho()});addEventListener("keydown",function(event){if(event.key==="Escape"&&eEl.classList.contains("on"))closeEcho()});function resize(){var w=innerWidth,h=LVH(),a=w/h;renderer.setSize(w,h,!1);camera.aspect=a;fovBase=a<1?Math.min(104,2*Math.atan(Math.tan(.7)/a)*180/Math.PI):70;setFov();sitting&&"chair"===sitting.k&&!tw&&(chairFit(sitting),goTo({x:sitting.x,y:sitting.y,z:sitting.z,yaw:sitting.yaw,pitch:sitting.pitch},500))}addEventListener("resize",resize);addEventListener("resize",function(){echoOpen&&goTo(hubPose(),300)});addEventListener("keydown",function(e){e.target&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||(keys[e.code]=!0)});addEventListener("keyup",function(e){delete keys[e.code]});addEventListener("blur",function(){keys={}});var acceptedHapticTap=false;
var hapticLayer=AVx.plat==="ios"?mountRoomHaptics(stage,function(){
  var accepted=acceptedHapticTap;
  acceptedHapticTap=false;
  return accepted;
},function(){return !!AVx.hap}):null;
stage.addEventListener("pointerdown",function(e){acceptedHapticTap=false;if("mouse"===e.pointerType&&mlOk&&(awake||sitting)&&!echoOpen&&!tw){if(document.pointerLockElement===stage){var br=stage.getBoundingClientRect(),hh=pick(br.left+br.width/2,br.top+br.height/2),nn=hh&&hh.object.userData&&hh.object.userData.n||"";tap(br.left+br.width/2,br.top+br.height/2);/phone|tv|laptop|hub|screen|echo|note|card|photo/i.test(nn)&&setTimeout(function(){document.exitPointerLock()},60)}else{try{stage.requestPointerLock()}catch(x){}}return}td={x:e.clientX,y:e.clientY,t:performance.now(),id:e.pointerId,haptic:e.target===hapticLayer};if(awake||sitting){drag={x0:e.clientX,y0:e.clientY,x:e.clientX,y:e.clientY};try{(td.haptic?hapticLayer:stage).setPointerCapture(e.pointerId)}catch(x){}}});stage.addEventListener("pointermove",function(e){if(drag){drag.x=e.clientX;drag.y=e.clientY}});var mdx=0,mdy=0,mlOk=matchMedia("(pointer:fine)").matches&&!/Mobi|Android|iPhone|iPad/.test(navigator.userAgent);document.addEventListener("pointerlockchange",function(){mdx=mdy=0});document.addEventListener("mousemove",function(e){document.pointerLockElement===stage&&(mdx+=e.movementX,mdy+=e.movementY)});["pointerup","pointercancel"].forEach(function(n){addEventListener(n,function(e){if(!td||td.id!==e.pointerId)return;
  var touch=td;
  td=null;
  drag=null;
  if(e.type==="pointerup"&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)<12&&performance.now()-touch.t<420){
    var interacted=tap(e.clientX,e.clientY);
    acceptedHapticTap=touch.haptic&&interacted;
  }})});var last=performance.now();function surface(){
  var p=camera.position,zone=houseZone(p.x,p.z);
  if(zone==="grounds")return "gravel";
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
  view.screen.style.transform="translate(-50%,-50%) rotate("+(portrait?90:0)+"deg) scale("+(1.18*pixels/960)+")";
  var normal=view.mesh.getWorldDirection(new THREE.Vector3());
  var eye=view.mesh.getWorldPosition(new THREE.Vector3()).addScaledVector(normal,1.26);
  return {x:eye.x,y:eye.y,z:eye.z,yaw:Math.atan2(normal.x,normal.z),pitch:0,rz:portrait?Math.PI/2:0,fz:fov/fovBase};
}
function leaveStudioMonitor(){
  if(!studioFocus)return;
  var view=studioFocus;
  studioFocus=null;
  view.screen.hidden=true;
  view.close();
  goTo(view.previous,420,function(){awake=true});
}
addEventListener("studio:focus",function(event){
  if(studioFocus||tw||!awake)return;
  if(document.pointerLockElement)document.exitPointerLock();
  studioFocus=event.detail;
  studioFocus.previous={x:camera.position.x,y:camera.position.y,z:camera.position.z,yaw:yaw,pitch:pitch,rz:roll,fz:fz};
  awake=false;
  pvx=pvz=mdx=mdy=0;
  drag=null;
  goTo(fitStudioMonitor(),460,function(){
    studioFocus.screen.hidden=false;
    studioFocus.screen.focus();
  });
});
addEventListener("studio:leave",leaveStudioMonitor);
addEventListener("resize",function(){
  if(!studioFocus)return;
  var pose=fitStudioMonitor();
  if(tw)tw.t=pose;
  else {roll=pose.rz;fz=pose.fz;setFov()}
});
var roomDrawDue=createRoomDrawGate(), frameMeter=createFrameMeter();
var previousFrameStats=frameMeter.stats;
document.addEventListener("visibilitychange",function(){
  last=performance.now();
  frameMeter.reset();
  resetResolutionSamples();
});
function tick(now){
var videoBudget=mobileVideoBudget&&(hasPhoneVideo()||tv.hasVideo());
var limit=videoBudget?30:(+G.fps||0);
var canDraw=!document.hidden&&(awake||sitting||echoOpen||tw||studioFocus)&&!window.WINFULL&&!(window.PHVID&&PHN.held&&PHN.mx);
if(!canDraw){
  frameMeter.reset();
  resetResolutionSamples();
}
var rawDt=Math.max(0,(now-last)/1000),dt=Math.min(rawDt,.05),spd=0;
last=now;
window.updatePartyAvatars?.(dt);
document.pointerLockElement===stage&&(!(awake||sitting)||echoOpen||window.PhoneIntro&&PhoneIntro.active&&PhoneIntro.active())&&document.exitPointerLock();if(tw)twStep(now);else if(awake){var walkDt=rawDt<.25?Math.min(rawDt,.12):0;var f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0),s=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),yr=0;if(drag){var dx=(drag.x-drag.x0)/(.22*innerWidth),dy=(drag.y-drag.y0)/(.18*LVH());dx=Math.abs(dx)<.1?0:Math.max(-1,Math.min(1,dx))
;dy=Math.abs(dy)<.1?0:Math.max(-1,Math.min(1,dy));yr=1.6*-dx;yaw+=yr*walkDt;f-=dy}if(mdx||mdy){yaw-=.0022*mdx;pitch=Math.max(-1.35,Math.min(1.35,pitch-.0022*mdy));yr=Math.max(-1,Math.min(1,-.03*mdx));mdx=mdy=0}f=Math.max(-1,Math.min(1,f));var sin=Math.sin(yaw),cos=Math.cos(yaw);
var steps=Math.max(1,Math.ceil(walkDt/.025)),stepDt=walkDt/steps;
for(var step=0;step<steps;step++){
  var blend=1-Math.exp(-stepDt*(f||s?7:5));
  pvx+=(2*(-sin*f+cos*s)-pvx)*blend;
  pvz+=(2*(-cos*f-sin*s)-pvz)*blend;
  var oldX=camera.position.x,oldZ=camera.position.z,ox=oldX+pvx*stepDt,oz=oldZ+pvz*stepDt;
  camera.position.x=ox;camera.position.z=oz;
  collide(camera.position,oldX,oldZ);
  if(Math.abs(camera.position.x-ox)>1e-4)pvx*=.3;
  if(Math.abs(camera.position.z-oz)>1e-4)pvz*=.3;
}
spd=Math.hypot(pvx,pvz);headBob+=walkDt*spd*4.5;camera.position.y=EYE+floorHeight(camera.position.x,camera.position.z)+.028*Math.sin(headBob)*Math.min(1,spd/1.5)+.005*Math.sin(.0013*now);roll+=(.018*yr-roll)*Math.min(1,6*dt);var phs=Math.floor(headBob/Math.PI);if(spd>.5&&phs!==lastPh){lastPh=phs;side=-side;var cr=Math.cos(yaw),sr=-Math.sin(yaw);AU.step(surface(),{x:camera.position.x+.2*cr*side,y:camera.position.y-EYE+.03,z:camera.position.z+.2*sr*side},Math.min(1.2,.5+spd/2.5))}}else if(sitting&&!echoOpen&&(drag||mdx||mdy)){if(drag){yaw-=(drag.x-drag.x0)/innerWidth*dt*3;pitch-=(drag.y-drag.y0)/LVH()*dt*2.2}else{yaw-=.0022*mdx;pitch-=.0022*mdy;mdx=mdy=0}yaw=Math.max(sitting.yaw-1.3,Math.min(sitting.yaw+1.3,yaw));pitch=Math.max(-.9,Math.min(.7,pitch))}awake||echoOpen||(roll+=(0-roll)*Math.min(1,6*dt));home.step(camera.position,dt);
for(var lm of lamps){lm.cur+=(lm.t()-lm.cur)*Math.min(1,6*dt);lm.ap(lm.cur)}
home.bedroomLighting(L.room*(.4+.6*L.bri));
var zone=houseZone(camera.position.x,camera.position.z);
if(!tw&&!sitting&&!echoOpen&&!PHN.held&&!cupBusy)deviceRooms.anchor(zone);
var day=daySample(now);

spk&&spk.el&&null!=L.spk&&(spk.el.volume=L.spk?1:0);camera.rotation.y=yaw;camera.rotation.x=pitch+.004*Math.sin(2*headBob)*Math.min(1,spd/1.5);camera.rotation.z=roll;AU.listen(camera.position.x,camera.position.y,camera.position.z,yaw,pitch);AU.env(zone==="grounds",dt,zone==="auditorium");echoOpen&&AU.keep();camera.updateMatrixWorld();nbStep();window.PHN&&PHN.step();window.DRW&&DRW.step();window.LAPF&&window.LAPF();hubStep();
if(videoBudget)resetResolutionSamples();
if(output.lost)recoverRenderer();
var gpuAge=output.backlog.oldestAge(now);
if(canDraw)frameMeter.observeQueue(gpuAge);
if(canDraw&&G.drs&&!videoBudget&&gpuAge>2.5*1000/(limit||60)){
  reduceResolution(now,gpuAge>100?2:1);
}
var drawRoom=canDraw&&!output.lost&&output.backlog.ready&&roomDrawDue(now,limit);
if(drawRoom){
if(scaleDirty){renderer.setPixelRatio(gfxPR());scaleDirty=false;}
scene.background.copy(day.sky);
scene.fog.color.copy(day.sky);

home.view(camera,zone,day);
updateFixtures();
updateBakedFixtures();
if(G.reflections!=="off"&&!videoBudget){
  try{roomReflections.update(camera,zone,now,spd>.08||!!tw||!!drag)}
  catch(e){roomReflections.setMode("off");console.warn("Live reflections unavailable",e)}
}
try{
  effects.draw(G.reflections);
  output.backlog.submitted(now);
  var frameGap=frameMeter.record(now);
  if(!videoBudget)drsAdapt(frameGap,now,limit);
  if(G.meter&&frameMeter.stats!==previousFrameStats){
    previousFrameStats=frameMeter.stats;
    fpsEl.textContent=previousFrameStats.fps+" FPS · "+previousFrameStats.worstMs+" ms max"+(previousFrameStats.queueMs?" · "+previousFrameStats.queueMs+" ms queue":"");
  }
  if(!videoBudget)PHN.post();
}catch(error){
  output.lost=true;
  console.error("Room rendering failed",error);
  if(output.native)recoverRenderer();
  else {hint.textContent="The renderer stopped. Reload to resume.";hint.style.opacity=1}
}
}
if(drawRoom||!canDraw)tvStep(now);
requestAnimationFrame(tick)}var spk={el:null,play:function(url,loop){spk.stop();var el=new Audio;el.src=url;el.loop=!1!==loop;spk.el=el;el.play().catch(function(){})},stop:function(){if(spk.el){spk.el.pause();spk.el=null}}};var S=window.Room={scene:scene,camera:camera,rooms:{ids:ROOM_IDS,current:function(){return houseZone(camera.position.x,camera.position.z)},inspect:home.inspectRoom},frameStats:()=>({...frameMeter.stats,gpuPending:output.backlog.pending}),state:L,speaker:spk,scenes:Sc,onComputer:null,refresh:refresh};
function ico(p,f){return'<svg viewBox="0 0 24 24" width="20" height="20" fill="'+(f?"currentColor":"none")+'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+"</svg>"}
var deviceRooms=mountDeviceRooms({desk:dk,tv:tg,hub:bd,phone:PHN.root,phoneRest:PHN.rp});
for(var deviceRoot of deviceRooms.roots)deviceRoot.traverse(function(o){if(o.userData.f)o.userData.roomDevice=true});
var tvGainAt = 0, tvSource=new THREE.Vector3();
var tv = createTVOS($("#tvl"), tvs, { powerOn: function() { if (!L.tv) tog("tv"); }, scene: scene });
function tvStep(now) {
  var p=camera.position, zone=houseZone(p.x,p.z), inRoom=deviceRooms.active!==null&&zone===deviceRooms.active;
  var idle=!PHN.held&&!echoOpen&&!window.WINFULL;
  tvs.getWorldPosition(tvSource);
  var dx=tvSource.x-p.x,dz=tvSource.z-p.z,dy=tvSource.y-p.y;
  tv.update(camera,!!L.tv,inRoom&&idle,document.pointerLockElement!==stage,Math.hypot(dx,dz)<3.4);
  if(now-tvGainAt<60)return;
  tvGainAt=now;
  var face=(-Math.sin(yaw)*dx-Math.cos(yaw)*dz)/(Math.hypot(dx,dz)||1);
  var range=Math.max(.6,Math.hypot(dx,dy,dz));
  tv.setVolume(.8*Math.min(1,1.4/range)*(.78+.22*face)*(inRoom?1:0));
}
window.TVC = tv;
var black=$("#black"),hint=$("#hint");resize();
optScene();
installFixtureLighting(...home.groups);
var updateBakedFixtures=installBakedFixtures(scene,home.groups);
var updateFixtures=keepFixtureLights(scene,home.groups,[dk,tg,bd]);
var roomReflections,effects,recovery;
function attachEffects(){
  roomReflections=createRoomReflections(home.estate,home.cinema,renderer,scene,mobileVideoBudget);
  effects=roomEffects(renderer,scene,camera,mobileVideoBudget);
  roomReflections.setMode(G.reflections);
}
function recoverRenderer(){
  if(!output.native||recovery)return;
  var nextCanvas=glEl.cloneNode(false);
  recovery=createRoomRenderer(nextCanvas,{forceWebGL:true,mobile:mobileVideoBudget})
    .then(next=>{
      roomReflections.setMode("off");
      try{renderer.dispose()}catch(e){console.warn("Lost renderer cleanup failed",e)}
      glEl.replaceWith(nextCanvas);
      glEl=nextCanvas;output=next;renderer=next.renderer;
      KittyBridge.settings.mode=0;
      renderer.setPixelRatio(gfxPR());resize();applyAniso();attachEffects();
      hint.textContent="Using WebGL 2 compatibility mode.";
      setTimeout(()=>{if(!output.lost)hint.style.opacity=0},2500);
    }).catch(error=>{
      console.error("Graphics recovery failed",error);
      hint.textContent="The graphics device reset. Reload to resume in compatibility mode.";
    });
}
attachEffects();
applyAniso();applyDetail();fpsEl.style.display=G.meter?"block":"none";
requestAnimationFrame(tick);
var RES=null,svT=0,warmup;
var lastRoomSave="",lastStoredSave="";
function saveRoom(){
  if(!awake||sitting||echoOpen||houseZone(camera.position.x,camera.position.z)==="elevator")return;
  try{
    var key="birthday-save1",stored=localStorage.getItem(key);
    if(!stored)return;
    var x=camera.position.x,z=camera.position.z;
    var room={version:3,L,x,z,floor:floorHeight(x,z),yaw};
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
  svT=setInterval(function(){if(!document.hidden)saveRoom()},2500);
  addEventListener("pagehide",saveRoom);
  document.addEventListener("visibilitychange",function(){if(document.hidden)saveRoom()});
}
function resumeRoom(r){
  if(r.L){
    for(var k in L)if(r.L[k]!=null)L[k]=r.L[k];
  }
  yaw=Number(r.yaw)||0;pitch=0;roll=0;pvx=pvz=0;fz=1;setFov()
;
  var rx=Number(r.x),rz=Number(r.z), savedFloor=Number(r.floor)||0;
  if(r.version===2&&savedFloor<-.05&&rz<=-33){
    var relocated=convertOldCinemaSave(rx,savedFloor,rz);
    rx=relocated.x;rz=relocated.z;yaw+=Math.PI;
  }
  if(!r.version||!Number.isFinite(rx)||!Number.isFinite(rz)||savedFloor<-.05&&
      (r.version<3&&Number(r.z)>-33||!cinemaSurface(rx,rz,savedFloor))){
    rx=18;rz=18.25;savedFloor=0;yaw=0;
  }
  camera.position.set(rx,EYE+floorHeight(rx,rz,savedFloor),rz);
  stage.style.filter="none";stage.style.transition="none";black.style.opacity=0;sitting=null;tw=null;awake=!0;lastPh=Math.floor(headBob/Math.PI);try{refresh()}catch(e){}hint.textContent=mlOk?"WASD or arrows to move. Click to look. Esc frees the cursor for the TV.":"Welcome back.";hint.style.opacity=1;setTimeout(function(){if(!output.lost)hint.style.opacity=0},3500)}return{start:async function(state){if(state?.st?.a)AU.setFmt(state.st.a.k);RES=state&&state.resume?state.resume:null;startSaver();awake=!1;AU.init();AU.amb(1);black.style.transition="none";black.style.opacity=1;black.offsetWidth;black.style.transition="";warmup ||= warmRoomPipelines(renderer,scene,camera,[...home.groups,...deviceRooms.roots],updateFixtures,G.reflections==="high"?effects.bloomTarget:undefined)
  .catch(error=>console.warn("Room pipeline warm-up incomplete",error));
await Promise.all([warmup,new Promise(function(r){setTimeout(r,1400)})]);black.style.opacity=0;if(state&&state.onWake)try{state.onWake(1100)}catch(e){}resumeRoom(RES||{})}}}}();
