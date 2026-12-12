// @ts-nocheck
// Migrated from the original standalone experience; type coverage can be added incrementally.
import * as THREE from "three";
import { AU } from "../audio";
import { mountRoomHaptics } from "../haptics";
import { ROOM_IDS } from "./index";
import { AUDITORIUM, TERRACE } from "./auditorium";
import { bedroomOpening, createHouse, floorHeight, houseZone } from "../house";
import { mountDeviceRooms } from "./mansion/device-rooms";
import { applyWorldDaylight } from "./mansion/sunlight";
import { createDaylight, WARM_INTERIOR } from "./mansion/daylight";
import { bedroomLinen, buildBedroomTrim, buildBedroomWindow, BEDROOM_NORTH_WINDOW, BEDROOM_STUDY_WINDOW } from "./mansion/bedroom";
import { createTVOS } from "../tvos";
import { createRoomDrawGate, hasPhoneVideo, isMobileScreen } from "../video-render";
import { ICN } from "../icons";
import { createCaptureGate, getTracingQuality } from "../tracing";
import { RTDECL, RTMAIN, BLP, BLC } from "../shaders";

// Skip lighting maths for lights that add nothing to a pixel (switched off or out of range). Same image, less GPU work.
const KittyBridge = window.KittyBridge;
!function(){if(window.THREE){
var RUGIMG="img/rug.png"
;var $=function(s){return document.querySelector(s)},core=null;window.AU=AU;window.prepAudio=function(){AU.init()};window.startWakeUp=function(state){core||(core=buildRoom());return core.start(state)}}function pad(n){return n<10?"0"+n:""+n}function buildRoom(){var glEl=$("#gl"),hdrEl=$("#hdr"),stage=$("#stage");var renderer=new THREE.WebGLRenderer({canvas:glEl,antialias:!0,powerPreference:"high-performance",stencil:!1});var G;try{G=JSON.parse(localStorage.getItem("birthday-gfx5"))}catch(e){}G=Object.assign({q:"ultra",res:"2",an:"16",fps:"0",meter:0,drs:0,rt:0,rtm:"hw",pt:0},G||{});delete G.hdrx;null==G.md&&(G.md="high"===G.q||"ultra"===G.q?1:0);G.rt||(G.pt=0);try{if(localStorage.getItem("birthday-hdr-try")){localStorage.setItem("birthday-hdr-off","1");localStorage.removeItem("birthday-hdr-try");G.pt=0}}catch(x){}glEl.addEventListener("webglcontextlost",function(){if(G.pt){G.pt=0;try{localStorage.setItem("birthday-gfx5",JSON.stringify(G))}catch(x){}}},!1);var drs={lv:0,s:1,sum:0,n:0,good:0,hold:0,lock:0,lt:6e3,raised:0};var fpsEl=document.createElement("div"),fpsN=0,fpsT=0;fpsEl.id="fpsm";document.body.appendChild(fpsEl);function gfxPR(){var d=devicePixelRatio||1,css=Math.max(1,innerWidth*LVH()),auto="auto"===G.res,want=auto?Math.min(d,matchMedia("(pointer:coarse)").matches?1.5:2):Math.min(+G.res,d*1.5),cap=auto?Math.min({low:.55,med:1.9,high:2.9,ultra:3}[G.q]||1.9,RTON()?G.pt?"hw"===G.rtm?2.5:2:"hw"===G.rtm?1.1:1.5:9):9,mx=Math.sqrt(1e6*cap/css);return Math.max(.35,Math.min(want,mx)*drs.s)}try{var gl0=renderer.getContext();window.AV&&AV.p3&&"drawingBufferColorSpace"in gl0&&(gl0.drawingBufferColorSpace="display-p3")}catch(e){}renderer.setPixelRatio(gfxPR());var scene=new THREE.Scene;scene.background=new THREE.Color(0xa2b9ce);scene.fog=new THREE.Fog(0xa2b9ce,36,135);var camera=new THREE.PerspectiveCamera(70,1,.1,200),fovBase=70,fz=1;var i,EYE=1.6,H=3.2,solids=[],inter=[];camera.position.set(3.2,.88,3.45);camera.rotation.order="YXZ";var L={room:1,desk:1,bed:1,tv:1,spk:0,passageOpen:0,bri:1,col:"warm",strip:[1,1,1,1]};var COL={warm:16769712,pink:16754898,lilac:13218815,blue:10275071,mint:11075545,rainbow:16777215};var toastEl=$("#toast"),toastT=0,popsEl=$("#pops"),standBtn=$("#stand");function toast(m){toastEl.textContent=m;toastEl.classList.add("on");clearTimeout(toastT);toastT=setTimeout(function(){toastEl.classList.remove("on")},1900)}function M(c,o){var m=new THREE.MeshPhysicalMaterial(Object.assign({color:c,roughness:.85},o||{}));o&&o.roughness>=.9&&(m.userData.fabric=1);m.onBeforeCompile=rtHook;m.userData.rtH=1;return m}function glow(c){return new THREE.MeshBasicMaterial({color:c})}function B(w,h,d,x,y,z,mat,p){var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);(p||scene).add(m);m.userData.st=1;return m}function C(rt,rb,h,x,y,z,mat,p){var m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,20),mat);m.position.set(x,y,z);(p||scene).add(m);m.userData.st=1;return m}var RBC={};function rbg(w,h,d,r){r=Math.min(r,.49*w,.49*h,.49*d);var key=[w,h,d,r].map(function(v){return v.toFixed(4)}).join();if(RBC[key])return RBC[key];var i,ix,iy,iz,a,b,c,l,g=new THREE.BoxGeometry(2,2,2,6,6,6),p=g.attributes.position,nr=g.attributes.normal,CC=[-1,-1,-1,0,1,1,1],OO=[-1,-.5,0,0,0,.5,1],ax=w/2-r,ay=h/2-r,az=d/2-r;for(i=0;i<p.count;i++){ix=Math.round(3*(p.getX(i)+1));iy=Math.round(3*(p.getY(i)+1));iz=Math.round(3*(p.getZ(i)+1));a=OO[ix];b=OO[iy];c=OO[iz];l=Math.sqrt(a*a+b*b+c*c)||1;a/=l;b/=l;c/=l;p.setXYZ(i,CC[ix]*ax+a*r,CC[iy]*ay+b*r,CC[iz]*az+c*r);nr.setXYZ(i,a,b,c)}return RBC[key]=g}function RB(w,h,d,x,y,z,mat,p,r){var m=new THREE.Mesh(rbg(w,h,d,null==r?Math.min(.022,.35*Math.min(w,h,d)):r),mat);m.position.set(x,y,z);(p||scene).add(m);m.userData.st=1;return m}function plankTex(){var c=document.createElement("canvas");c.width=c.height=512;var k,j,l,x=c.getContext("2d"),n=8,ph=512/n;for(k=0;k<n;k++){var off=512*Math.random();for(j=0;j<2;j++){var x0=j?off%512:0,x1=j?512:off%512;if(!(x1<=x0)){l=44+10*Math.random();x.fillStyle="hsl(20,38%,"+l+"%)";x.fillRect(x0,k*ph,x1-x0,ph);for(var q=0;q<26;q++){x.strokeStyle="hsla(18,45%,"+(l-10+8*Math.random())+"%,.35)";x.lineWidth=.6+1.2*Math.random();x.beginPath();var yy=k*ph+Math.random()*ph;x.moveTo(x0,yy);x.bezierCurveTo(x0+.3*(x1-x0),yy+5*(Math.random()-.5),x0+.6*(x1-x0),yy+5*(Math.random()-.5),x1,yy+3*(Math.random()-.5));x.stroke()}x.fillStyle="rgba(30,12,8,.75)";x.fillRect(x0,k*ph,x1-x0,1.5);x.fillRect(x0,k*ph,1.5,ph)}}}var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,3);t.anisotropy=8;return t}function blobShadow(x,z,w,d){var m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),BSM);m.rotation.x=-Math.PI/2;m.position.set(x,.006,z);m.renderOrder=1;scene.add(m);return m}var U=new THREE.SphereGeometry(1,18,12),GC={};function cyl(rt,rb,h,n){var k=[rt,rb,h,n].join();return GC[k]||(GC[k]=new THREE.CylinderGeometry(rt,rb,h,n||16))}function lathe(pts,n){return new THREE.LatheGeometry(pts.map(function(p){return new THREE.Vector2(p[0],p[1])}),n||24)}function PT(g,mat,x,y,z,p,rx,ry,rz){var m=new THREE.Mesh(g,mat);m.position.set(x,y,z);(rx||ry||rz)&&m.rotation.set(rx||0,ry||0,rz||0);(p||scene).add(m);m.userData.st=1;return m}function smoothN(g){var i,k,a,x,y,z,l,p=g.attributes.position,n=g.attributes.normal,map={};for(i=0;i<p.count;i++){k=Math.round(2e3*p.getX(i))+","+Math.round(2e3*p.getY(i))+","+Math.round(2e3*p.getZ(i));(map[k]||(map[k]=[])).push(i)}for(k in map){a=map[k];if(!(a.length<2)){x=y=z=0;for(i=0;i<a.length;i++){x+=n.getX(a[i]);y+=n.getY(a[i]);z+=n.getZ(a[i])}l=Math.hypot(x,y,z)||1;for(i=0;i<a.length;i++)n.setXYZ(a[i],x/l,y/l,z/l)}}return g}function softGeo(w,h,d,o){o=o||{};var i,X,Y,Z,k,yy,e=o.e||.5,pn=o.pinch||0,wr=o.wr||0,g=new THREE.SphereGeometry(1,o.sx||28,o.sy||18),p=g.attributes.position;function sp(v){return Math.sign(v)*Math.pow(Math.abs(v),e)}for(i=0;i<p.count;i++){X=sp(p.getX(i));Y=sp(p.getY(i));Z=sp(p.getZ(i));k=1-pn*Math.pow(Math.abs(X*Z),1.5);yy=Y*k;wr&&Y>0&&(yy+=wr*(Math.sin(7.3*X+3.1*Z)*Math.sin(6.1*Z-2.3*X)+.5*Math.sin(13*X+11*Z)));p.setXYZ(i,X*w/2,yy*h/2,Z*d/2)}g.computeVertexNormals();return smoothN(g)}function beanGeo(){var i,x,y,z,th,k,yy,t,g=new THREE.SphereGeometry(.45,40,28),p=g.attributes.position;for(i=0;i<p.count;i++){x=p.getX(i);y=p.getY(i);z=p.getZ(i);th=Math.atan2(z,x);k=1+.045*Math.sin(5*th+9*y)+.03*Math.sin(9*th-6*y)+.02*Math.sin(3*th+15*y);yy=.62*y;yy<-.2&&(yy=-.2-.25*(-.2-yy));if(y>.35){t=Math.min(1,(y-.35)/.1);yy-=.025*t*Math.exp(40*-(x*x+z*z))}p.setXYZ(i,x*k,yy,z*k)}g.computeVertexNormals();return smoothN(g)}function texFrom(sz,fn,rep){var c=document.createElement("canvas");c.width=c.height=sz;fn(c.getContext("2d"),sz);var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep,rep);t.anisotropy=8;return t}function grainTex(){return texFrom(256,function(x,n){x.fillStyle="#e2e2e2";x.fillRect(0,0,n,n);for(var i=0;i<150;i++){var g=150+90*Math.random()|0;x.strokeStyle="rgb("+g+","+g+","+g+")";x.lineWidth=.6+1.8*Math.random();x.beginPath();var y=Math.random()*n;x.moveTo(0,y);x.bezierCurveTo(.3*n,y+6*(Math.random()-.5),.6*n,y+6*(Math.random()-.5),n,y+4*(Math.random()-.5));x.stroke()}},1)}function plant(x,z,sc){var i,pot=M(16773877,{roughness:.35}),soil=M(3811874,{roughness:1}),lm=[M(3120730,{roughness:.55}),M(4174698,{roughness:.55}),M(2327626,{roughness:.6})],lf=softGeo(.1,.012,.3,{e:.8,sx:14,sy:8}).translate(0,0,.15);PT(lathe([[0,0],[.1,0],[.14,.02],[.18,.26],[.2,.3],[.17,.3],[.17,.27],[0,.27]]),pot,x,0,z).scale.setScalar(sc);PT(cyl(.165,.165,.02,16),soil,x,.26*sc,z).scale.setScalar(sc);for(i=0;i<26;i++){var m=PT(lf,lm[i%3],x,.28*sc,z);m.rotation.order="YXZ";m.rotation.set(-(.35+.75*Math.random()+i%5*.08),2.399*i+.3*Math.random(),0);m.scale.setScalar(sc*(.8+.6*Math.random())*(1+.02*i));m.position.x+=.02*Math.cos(2.399*i)*sc;m.position.z+=.02*Math.sin(2.399*i)*sc}solids.push([x-.28*sc,x+.28*sc,z-.28*sc,z+.28*sc])}function drapeGeo(a,b,top,floor){var r,j,TS=14,SS=40,NT=200,R=TS+SS,g=new THREE.BufferGeometry,pos=new Float32Array((R+1)*(NT+1)*3),idx=[],n=8,sm=function(e0,e1,x){x=Math.max(0,Math.min(1,(x-e0)/(e1-e0)));return x*x*(3-2*x)};for(r=0;r<=R;r++)for(j=0;j<=NT;j++){var x,y,z,th=j/NT*Math.PI*2,c=Math.cos(th),sn=Math.sin(th),ex=a*Math.sign(c)*Math.pow(Math.abs(c),2/n),ez=b*Math.sign(sn)*Math.pow(Math.abs(sn),2/n),o=3*(r*(NT+1)+j);if(r<=TS){var t=r/TS;x=ex*t;z=ez*t;y=top+.035*(1-t*t)+.012*Math.sin(7.3*x+3.1*z)*Math.sin(6.1*z-2.3*x)*t+.008*Math.sin(13*x+11*z)*t}else{var q=(r-TS)/SS,nx=ex/(a*a),nz=ez/(b*b),nl=Math.hypot(nx,nz)||1;nx/=nl;nz/=nl;var out=.04*(1-Math.exp(16*-q))+.075*q+(.03*Math.sin(24*th+2*Math.sin(3*th))+.012*Math.sin(61*th))*Math.pow(q,.8)+.03*sm(.9,1,q)*q;ez>0&&(nz*=1-sm(.55,.95,ez/b));x=ex+nx*out;z=ez+nz*out;y=top+0-q*(top-floor)}pos[o]=x;pos[o+1]=y;pos[o+2]=z}for(r=0;r<R;r++)for(j=0;j<NT;j++){var A=r*(NT+1)+j,Bq=A+1,Cq=A+NT+1,D=Cq+1;idx.push(A,Bq,Cq,Bq,D,Cq)}g.setAttribute("position",new THREE.BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return smoothN(g)}function buildBed(){var sheetT=bedroomLinen(),pil=M(16777215,{roughness:.92});sheetT.anisotropy=8;var sheet=M(16777215,{map:sheetT,roughness:1});sheet.onBeforeCompile=function(sh){sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vWp;varying vec3 vWn;").replace("#include <begin_vertex>","#include <begin_vertex>\nvWp=(modelMatrix*vec4(transformed,1.)).xyz;vWn=normalize(mat3(modelMatrix)*normal);");sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 vWp;varying vec3 vWn;").replace("#include <map_fragment>","vec2 wu=abs(vWn.y)>.5?vWp.xz:(abs(vWn.z)>.5?vWp.xy:vWp.zy);diffuseColor*=texture2D(map,wu*.9);{vec2 th=wu*130.;float fw=fwidth(th.x)+fwidth(th.y);float kk=1.-smoothstep(.18,.75,fw);float wv=.5+.25*sin(th.x*6.2832)+.25*sin(th.y*6.2832);float sl=sin(th.x*.37+th.y*.21)*.5+.5;diffuseColor.rgb*=1.+kk*(.075*(wv*2.-1.)+.03*(sl-.5));}");rtHook.call(this,sh);sh.fragmentShader=sh.fragmentShader.replace("#include <aomap_fragment>","{float shF=pow(1.-clamp(dot(normalize(normal),normalize(vViewPosition)),0.,1.),3.);reflectedLight.directSpecular+=reflectedLight.directDiffuse*(shF*1.8+.1);reflectedLight.indirectSpecular+=reflectedLight.indirectDiffuse*shF*.6;}\n#include <aomap_fragment>")}
;RB(1.5,.18,2,3.2,.21,2.95,woodM,null,.04);[[-.68,-.93],[.68,-.93],[-.68,.93],[.68,.93]].forEach(function(q){PT(cyl(.04,.028,.12,14),woodM,3.2+q[0],.06,2.95+q[1])});PT(drapeGeo(.8,1.02,.54,.012),sheet,3.2,0,2.91);RB(1.58,.98,.09,3.2,.78,3.95,woodM,null,.05);PT(softGeo(.74,.2,.44,{e:.5,pinch:.55,sx:40,sy:20,wr:.05}),pil,3.2,.665,3.64,null,-.1,0,0)}function rrPlane(w,h,r){var s=new THREE.Shape,x=-w/2,y=-h/2,g,p,uv,i;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.absarc(x+w-r,y+r,r,-Math.PI/2,0,!1);s.lineTo(x+w,y+h-r);s.absarc(x+w-r,y+h-r,r,0,Math.PI/2,!1);s.lineTo(x+r,y+h);s.absarc(x+r,y+h-r,r,Math.PI/2,Math.PI,!1);s.lineTo(x,y+r);s.absarc(x+r,y+r,r,Math.PI,1.5*Math.PI,!1);g=new THREE.ShapeGeometry(s,10);p=g.attributes.position;uv=g.attributes.uv;for(i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/w+.5,p.getY(i)/h+.5);return g}
function DR(p,x,y,z,w,h,th,mat,hl,hy,td,out){var D=window.DRW||(window.DRW={L:[],step:function(){var n=performance.now(),i,d,k,e;for(i=0;i<D.L.length;i++){d=D.L[i];if(d.k<1){d.k=Math.min(1,(n-d.t0)/d.dur);k=d.k-1;e=d.open?1+1.9*k*k*k+.9*k*k:d.k<.5?4*d.k*d.k*d.k:1-Math.pow(2-2*d.k,3)/2;d.g.position.z=d.z+d.c0+(d.ct-d.c0)*e}}}}),g=new THREE.Group,tm=D.tm||(D.tm=woodM),cm=D.cm||(D.cm=M(1314829,{roughness:.9})),f=new THREE.Mesh(rbg(w,h,th,.007),mat),hd=new THREE.Mesh(cyl(.008,.008,hl,8),metalM),zc=-th/2-td/2,pc;g.position.set(x,y,z);(p||scene).add(g);g.add(f);hd.rotation.z=Math.PI/2;hd.position.set(0,hy,th/2+.012);g.add(hd);
function bx(bw,bh,bd,px,py,pz,m){var b=new THREE.Mesh(new THREE.BoxGeometry(bw,bh,bd),m);b.position.set(px,py,pz);g.add(b)}
bx(w-.05,.012,td,0,-h/2+.03,zc,tm);bx(.012,h-.07,td,w/2-.03,-.005,zc,tm);bx(.012,h-.07,td,-w/2+.03,-.005,zc,tm);bx(w-.05,h-.07,.012,0,-.005,-th/2-td,tm);
pc=new THREE.Mesh(new THREE.BoxGeometry(w-.012,h-.012,.0024),cm);pc.position.set(x,y,z-.0033);(p||scene).add(pc);
var d={g:g,z:z,c0:0,ct:0,k:1,t0:0,dur:500,open:!1};D.L.push(d);hit(w,h,th+.1,0,0,0,g,"Drawer",2.6,function(){d.open=!d.open;d.c0=g.position.z-d.z;d.ct=d.open?out:0;d.k=0;d.t0=performance.now();d.dur=d.open?520:420;window.AU&&AU.drawer&&AU.drawer(g.getWorldPosition(new THREE.Vector3),d.open)})}
function buildDesk(dk){var drw=woodM;RB(2.4,.05,.8,0,.755,0,woodM,dk,.02);RB(2.3,.07,.7,0,.7,0,woodM,dk,.015);[[1.1,-.32],[1.1,.32]].forEach(function(q){PT(cyl(.032,.02,.72,12),woodM,q[0],.36,q[1],dk)});RB(.46,.64,.68,-.85,.35,0,woodM,dk,.02);[.5,.24].forEach(function(y){DR(dk,-.85,y,.345,.42,.24,.02,drw,.12,0,.45,.27)})}function buildChair(dk){var i,a,fabric=M(0xd0bfaa,{roughness:.85});PT(cyl(.025,.025,.3,12),metalM,0,.3,.8,dk);PT(cyl(.045,.055,.12,14),darkM,0,.17,.8,dk);for(i=0;i<5;i++){a=1.2566*i;var lg=RB(.26,.03,.045,.13*Math.sin(a),.07,.8+.13*Math.cos(a),darkM,dk,.012);lg.rotation.y=a+Math.PI/2;PT(U,metalM,.25*Math.sin(a),.035,.8+.25*Math.cos(a),dk).scale.set(.03,.03,.03)}PT(softGeo(.5,.1,.48,{e:.55,sx:30,sy:14}),fabric,0,.5,.8,dk);RB(.04,.3,.04,0,.64,.98,darkM,dk,.012);PT(softGeo(.48,.46,.1,{e:.55,sx:30,sy:16}),fabric,0,.82,1.03,dk,-.1,0,0);[-1,1].forEach(function(sd){RB(.03,.17,.03,.26*sd,.6,.82,darkM,dk,.01);RB(.06,.04,.3,.26*sd,.7,.84,darkM,dk,.015)})}function buildTV(tg){var door=woodM;RB(3.2,.3,.5,0,.25,0,woodM,tg,.03);RB(3.24,.03,.52,0,.405,0,woodM,tg,.012);[[-1.5,-.18],[1.5,-.18],[-1.5,.18],[1.5,.18]].forEach(function(q){PT(cyl(.035,.025,.1,12),woodM,q[0],.05,q[1],tg)});[-1.05,0,1.05].forEach(function(x){DR(tg,x,.25,.254,1,.24,.015,door,.14,.06,.38,.32)});RB(2.32,1.31,.06,0,1.2,0,darkM,tg,.012);RB(1.9,1,.08,0,1.2,-.07,darkM,tg,.02);RB(.2,.15,.06,0,.5,-.04,darkM,tg,.015);RB(1.1,.02,.3,0,.43,.04,darkM,tg,.008);RB(1.5,.06,.1,0,.46,.2,darkM,tg,.025);RB(.5,.06,.28,1,.45,.06,M(15329776,{roughness:.35}),tg,.025)}function buildBench(){var i,door=woodM,cush=M(0xd0bfaa,{roughness:.9}),btn=M(14969498,{roughness:.5});RB(3.6,.4,.6,0,.25,-3.7,woodM,null,.035);[[-1.7,-3.5],[1.7,-3.5],[-1.7,-3.9],[1.7,-3.9]].forEach(function(q){PT(cyl(.035,.025,.05,12),woodM,q[0],.025,q[1])});[-1.2,0,1.2].forEach(function(x){DR(null,x,.26,-3.395,1.1,.26,.015,door,.14,.06,.42,.34)});PT(softGeo(3.5,.14,.56,{e:.5,sx:56,sy:16,wr:.015}),cush,0,.52,-3.7);for(i=-5;i<=5;i++)PT(U,btn,.3*i,.585,-3.7).scale.set(.016,.01,.016);PT(softGeo(.5,.4,.16,{e:.5,pinch:.6,sx:32,sy:20}),M(16773365,{roughness:.9}),-1.2,.79,-3.82,null,0,0,.15);PT(softGeo(.5,.4,.16,{e:.5,pinch:.6,sx:32,sy:20}),M(0xd0bfaa,{roughness:.9}),1,.79,-3.82,null,0,0,-.12)}var BSM=function(){var c=document.createElement("canvas");c.width=c.height=64;var x=c.getContext("2d"),g=x.createRadialGradient(32,32,6,32,32,32);g.addColorStop(0,"rgba(0,0,0,.55)");g.addColorStop(.55,"rgba(0,0,0,.28)");g.addColorStop(1,"rgba(0,0,0,0)");x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2})}();function hit(w,h,d,x,y,z,p,n,r,f){var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshBasicMaterial({visible:!1}));m.position.set(x,y,z);(p||scene).add(m);m.userData={n:n,r:r,f:f};inter.push(m);return m}var wallM=M(0xd4c6b2,{roughness:.83}),trimM=M(0xfff0d9),woodM=M(0x75513b,{roughness:.6}),pinkM=M(0xb5a590),darkM=M(2827312,{roughness:.5}),shadeM=M(16777215,{side:THREE.DoubleSide});var grainT=grainTex(),metalM=M(14474468,{metalness:.9,roughness:.22}),brassM=M(14201706,{metalness:.85,roughness:.28});woodM.map=grainT;woodM.roughness=.5;woodM.userData.coat=.22;var plT=plankTex(),floorM=M(16777215,{map:plT,roughness:.42});floorM.onBeforeCompile=floorHook;floorM.userData.rtFloor=1;floorM.userData.noEnv=1;var floor=new THREE.Mesh(new THREE.PlaneGeometry(8,8),floorM);floor.rotation.x=-Math.PI/2;scene.add(floor);var ceil=new THREE.Mesh(new THREE.PlaneGeometry(8,8),M(13609397));ceil.rotation.x=Math.PI/2;ceil.position.y=H;scene.add(ceil);var roof=new THREE.Mesh(new THREE.BoxGeometry(8.6,.8,8.6),new THREE.MeshStandardMaterial({colorWrite:!1,depthWrite:!1}));roof.position.y=H+.4;scene.add(roof);function wall(x,z,ry,opening,windowGlass){
   var g=new THREE.Group();
   g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
   function panel(left,right,base,top){B(right-left,top-base,.2,(left+right)/2,(top+base)/2,-.1,wallM,g)}
   if(opening){panel(-4,opening[0],0,H);panel(opening[1],4,0,H);panel(opening[0],opening[1],opening[3],H);if(opening[2]>0){panel(opening[0],opening[1],0,opening[2]);buildBedroomWindow(g,opening,windowGlass)}}
   else panel(-4,4,0,H);
 }
 wall(0,-4,0,BEDROOM_NORTH_WINDOW,true);
 wall(4,0,-Math.PI/2,BEDROOM_STUDY_WINDOW,false);
 wall(-4,0,Math.PI/2);
 wall(0,4,Math.PI,[-bedroomOpening[1],-bedroomOpening[0],0,bedroomOpening[3]]);
 buildBedroomTrim(scene,bedroomOpening);
 var PTU={uP:{value:0}};
var HV="uniform float uP;varying vec2 vUv;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);mv.xy+=position.xy*(1.+.75*uP)*vec2(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz));gl_Position=projectionMatrix*mv;}";
var HF="uniform vec3 uC;uniform float uO,uK,uP;varying vec2 vUv;float h3(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}void main(){vec2 d=(vUv-.5)*2.;float r2=dot(d,d);float e=max(0.,1.-r2);float a=(exp(-r2*3.2)*.6+exp(-r2*30.)*.4)*e*e*uO*uK;vec3 hc=uC;if(uP>.5){float an=atan(d.y,d.x+1e-4);float rr=sqrt(r2);float core=exp(-r2*160.)*1.6;float mid=exp(-r2*14.)*.75;float scat=exp(-r2*2.2)*.22;float sp=pow(abs(cos(an*3.+.35)),90.)*exp(-rr*3.4)*.5+pow(abs(cos(an*2.+1.1)),240.)*exp(-rr*2.2)*.35;float rq=(rr-.62)*9.;float rg=exp(-rq*rq)*.05;a=(core+mid+scat+sp+rg)*e*uO*uK*.8;hc=mix(vec3(1.,.98,.92),uC,smoothstep(0.,.38,rr));hc=mix(hc,uC*vec3(1.,.82,.7),smoothstep(.45,1.,rr)*.6);}vec3 nz=vec3(h3(gl_FragCoord.xy),h3(gl_FragCoord.xy+17.),h3(gl_FragCoord.xy+43.))-.5;gl_FragColor=vec4(max(vec3(0.),hc*a+nz/255.*clamp(a*40.,0.,1.)),1.);}";
var NOPT=[];
function halo(x,y,z,s,p,col){var u={uC:{value:new THREE.Color(col||16769712)},uO:{value:1},uK:{value:1},uP:PTU.uP},mt=new THREE.ShaderMaterial({uniforms:u,vertexShader:HV,fragmentShader:HF,transparent:!0,depthWrite:!1,blending:THREE.AdditiveBlending});mt.color=u.uC.value;Object.defineProperty(mt,"opacity",{get:function(){return u.uO.value},set:function(v){u.uO.value=v},configurable:!0});var m=new THREE.Sprite(mt);m.position.set(x,y,z);m.scale.set(s,s,1);(p||scene).add(m);return m}
var daySample=createDaylight();
var hemi=new THREE.HemisphereLight(WARM_INTERIOR.ambient,3809328,.26);scene.add(hemi);function shadeKit(p,x,yb,z,Rb,Rt,h,col,key,own){var n=48,tk=.0035,pl=function(r0){var g=lathe([[r0(Rb),0],[r0(Rt),h]],n),a=g.attributes.position;for(var q=0;q<a.count;q++){var X=a.getX(q),Z=a.getZ(q),f=1+.018*Math.sin(28*Math.atan2(Z,X));a.setX(q,X*f);a.setZ(q,Z*f)}g.computeVertexNormals();return g};var o=M(col,{roughness:.93,side:THREE.DoubleSide,emissive:col,emissiveIntensity:0}),i=new THREE.MeshBasicMaterial({color:col,side:THREE.BackSide}),tr=M(col,{roughness:.8});o.color.multiplyScalar(.92);PT(pl(function(r){return r}),o,x,yb,z,p);PT(pl(function(r){return r-tk}),i,x,yb,z,p);[[Rb,0],[Rt,h]].forEach(function(e){PT(new THREE.TorusGeometry(e[0]-tk/2,.0045,6,n),tr,x,yb+e[1],z,p,Math.PI/2)});PT(new THREE.TorusGeometry(.35*Rt,.002,4,20),brassM,x,yb+h,z,p,Math.PI/2);for(var s=0;s<3;s++){var a=2.094*s;PT(cyl(.0018,.0018,.65*Rt,4),brassM,x+Math.cos(a)*.67*Rt,yb+h,z+Math.sin(a)*.67*Rt,p,0,-a,Math.PI/2)}var reg=function(){lamp(function(){return L[key]},function(c){o.emissiveIntensity=.55*c*(.5+.5*L.bri);own&&i.color.setHex(col).multiplyScalar(.2+.8*c)})};reg();return{o:o,i:i}}function lampKit(p,x,y0,z,bh,Rb,Rt,h,bc,sc,key){var cer=M(bc,{roughness:.28}),hb=.6*bh,rs=.55*Rb,nk=bh-.93*hb,ys=y0+bh,ht=ys+h+.012;PT(lathe([[0,0],[.5,0],[.55,.025],[.6,.2],[.66,.42],[.58,.62],[.36,.8],[.2,.88],[.16,.93],[0,.93]].map(function(v){return[v[0]*rs,v[1]*hb]}),40),cer,x,y0,z,p);PT(cyl(.03,.03,.008,24),brassM,x,y0+.004,z,p);PT(cyl(.008,.011,nk,12),brassM,x,y0+.93*hb+nk/2,z,p);PT(cyl(.016,.014,.035,16),brassM,x,ys-.005,z,p);[-1,1].forEach(function(sd){PT(cyl(.0022,.0022,ht-ys,6),brassM,x+sd*.33*Rt,(ys+ht)/2,z,p)});PT(U,brassM,x,ht+.012,z,p).scale.setScalar(.011);return shadeKit(p,x,ys,z,Rb,Rt,h,sc,key).i}function ceilingFixture(x,z,parent=scene,withLight=true) {
  var group = new THREE.Group();
  group.position.set(x,H,z);
  parent.add(group);
  var light = withLight ? new THREE.PointLight(16757611,.6,10) : null;
  if(light){light.position.set(0,-.75,0);group.add(light)}
  C(.01,.01,.5,0,-.25,0,darkM,group);
  var shade = new THREE.Mesh(new THREE.ConeGeometry(.28,.22,20,1,!0),shadeM);
  shade.position.set(0,-.6,0);
  group.add(shade);
  var bulb = new THREE.Mesh(new THREE.SphereGeometry(.07,12,8),glow(16773840));
  bulb.position.set(0,-.67,0);
  group.add(bulb);
  var glowHalo = halo(0,-.7,0,1.3,group,16769200);
  glowHalo.material.uniforms.uP={value:0};
  return { group:group, light:light, bulb:bulb, halo:glowHalo };
}
var bedroomLamp=ceilingFixture(0,0),pg=bedroomLamp.group,pend=bedroomLamp.light,ph=bedroomLamp.halo;

hit(.7,.6,.7,0,-.55,0,pg,"Ceiling light",4.5,function(){tog("room")});
var lamps=[];function hdrK(){var b=window.KittyBridge;return b&&b.settings&&b.settings.mode>0?1:0}function lamp(t,ap){var o={cur:t(),t:t,ap:ap};lamps.push(o);ap(o.cur);return o}function warm(m,s){m.color.setRGB(s,.95*s,.8*s)}function dimCeiling(fixture,c,intensity) {
  if(fixture.light)fixture.light.intensity=intensity*c*(.5+.5*L.bri);
  warm(fixture.bulb.material,.12+.88*c);
  fixture.halo.material.opacity=(G.pt?.3:.7)*c;
}
lamp(function(){return L.room},function(c){dimCeiling(bedroomLamp,c,.62)});
var home = createHouse({
  root:scene,
  floor:new THREE.MeshStandardMaterial({color:0xffffff,map:plT,roughness:.63}),
  state:L,
  sit:function(s){sit(s)},
  interact:function(size,pos,label,range,available,action){
    var target=hit(size[0],size[1],size[2],pos.x,pos.y,pos.z,null,label,range,action);
    target.userData.available=available;
  },
  doorSound:function(pos){AU.rustle(pos,6,.6);AU.thud(pos,.22)}
});
var bedroomSwitchX=bedroomOpening[1]+.11;
B(.12,.20,.025,bedroomSwitchX,1.2,3.975,trimM);
B(.045,.092,.017,bedroomSwitchX,1.2,3.956,brassM);
hit(.28,.38,.22,bedroomSwitchX,1.2,3.95,null,"Light switch",2.5,function(){tog("room")});var sm=[],cs=[1,1,1,1];function cove(si,x0,z0,x1,z1){
  var mat=sm[si]=new THREE.MeshBasicMaterial({color:16769712});
  var len=Math.hypot(x1-x0,z1-z0);
  var strip=B(len,.018,.035,(x0+x1)/2,3.105,(z0+z1)/2,mat);
  strip.rotation.y=Math.atan2(z0-z1,x1-x0);
}cove(0,-3.9,-3.9,3.9,-3.9);cove(1,-3.9,-3.9,-3.9,3.9);cove(2,3.9,-3.9,3.9,3.9);cove(3,-3.9,3.9,3.9,3.9);var scol=new THREE.Color,wh=new THREE.Color(1,1,1);function stripStep(dt){"rainbow"===L.col?scol.setHSL(performance.now()/9e3%1,.75,.7):scol.setHex(COL[L.col]);for(var s=0;s<4;s++){cs[s]+=(L.strip[s]-cs[s])*Math.min(1,6*dt);sm[s].color.copy(scol).lerp(wh,.5).multiplyScalar(.15+.85*cs[s]*(.55+.45*L.bri));}}var SCR={};
function screen(name,w,h,def,fps){var c=document.createElement("canvas");c.width=w;c.height=h;var o={canvas:c,ctx:c.getContext("2d"),tex:new THREE.CanvasTexture(c),draw:null,source:null,def:def,T:0,fps:fps||12,w:w,h:h};SCR[name]=o;return o}
function updScreens(now){for(var n in SCR){var s=SCR[n];if(!(now-s.T<1e3/s.fps)){s.T=now;if(s.key){var key=s.key();if(key===s.k)continue;s.k=key}if(s.source)try{s.ctx.drawImage(s.source,0,0,s.w,s.h)}catch(e){}else s.draw?s.draw(s.ctx,now/1e3,s.w,s.h):s.def(s.ctx,now/1e3,s.w,s.h);s.tex.needsUpdate=!0}}}
var SClap=screen("laptop",256,160,function(x,_time,w,h){x.fillStyle="#070608";x.fillRect(0,0,w,h);var g=x.createLinearGradient(0,0,w,h);g.addColorStop(0,"rgba(255,255,255,.05)");g.addColorStop(.5,"rgba(255,255,255,0)");x.fillStyle=g;x.fillRect(0,0,w,h)});
var hubWeather = null;
var spkHalo,chairSpot={k:"chair",n:"desk chair",x:-1,y:1.2,z:2.66,yaw:Math.PI,pitch:-.28,out:{x:-1,z:2.05,yaw:Math.PI}};
var dk=new THREE.Group;
dk.position.set(-1,0,3.6);
dk.rotation.y=Math.PI;
scene.add(dk);buildDesk(dk);RB(.36,.015,.24,0,.79,.03,darkM,dk);var ls=RB(.36,.232,.012,0,.916,-.09,darkM,dk);ls.rotation.x=-.18;var lp=new THREE.Mesh(new THREE.PlaneGeometry(.35,.2188),new THREE.MeshBasicMaterial({map:SClap.tex}));lp.position.set(0,.916,-.083);lp.rotation.x=-.18;dk.add(lp);window.LAP={v:new THREE.Vector3,c:[[-.175,.1094],[.175,.1094],[.175,-.1094],[-.175,-.1094]],q:function(){lp.updateWorldMatrix(!0,!1);var o=[],v=this.v,i;for(i=0;i<4;i++){v.set(this.c[i][0],this.c[i][1],0).applyMatrix4(lp.matrixWorld).applyMatrix4(camera.matrixWorldInverse);if(v.z>-camera.near)return null;v.applyMatrix4(camera.projectionMatrix);o.push([(.5*v.x+.5)*innerWidth,(.5-.5*v.y)*LVH()])}return o}};var cupG=new THREE.Group;cupG.position.set(.62,.775,.05);dk.add(cupG);var cupB=new THREE.Mesh(lathe([[0,0],[.03,0],[.036,.003],[.04,.014],[.041,.06],[.04,.088],[.0385,.0905],[.0365,.088],[.0355,.06],[.034,.014],[.03,.009],[0,.009]],72),pinkM);cupB.userData.st=0;cupG.add(cupB);var cupH=new THREE.Mesh(new THREE.TorusGeometry(.022,.0065,10,24,1.1*Math.PI),pinkM);cupH.position.set(.046,.055,0);cupH.rotation.z=-.55*Math.PI;cupH.userData.st=0;cupG.add(cupH);var teaM=M(11561516,{roughness:.08}),teaP=new THREE.Group,teaPl=new THREE.Plane(new THREE.Vector3(0,-1,0),0),teaB=new THREE.MeshBasicMaterial({color:13138478,side:THREE.BackSide}),teaG=lathe([[0,.0095],[.0295,.0095],[.0338,.0145],[.0348,.06],[.0358,.088],[0,.088]],48),teaS=new THREE.Mesh(teaG,teaM),teaS2=new THREE.Mesh(teaG,teaB);teaM.clippingPlanes=teaB.clippingPlanes=[teaPl];renderer.localClippingEnabled=!0;teaS.userData.st=0;teaS2.userData.st=0;teaP.add(teaS);teaP.add(teaS2);cupG.add(teaP);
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
hit(.13,.16,.13,.62,.83,.05,dk,"Tea cup",2.4,cupSip);hit(.42,.3,.28,0,.9,-.02,dk,"Laptop",2.6,function(){if(sitting&&"chair"===sitting.k){try{localStorage.setItem(LPK,"1")}catch(e){}lapShow(!1);window.dispatchEvent(new CustomEvent("room:computer"));S.onComputer&&S.onComputer()}else sit(chairSpot)});var dshM=lampKit(dk,-.98,.78,-.24,.35,.12,.085,.15,16771816,16777215,"desk");var dlb=new THREE.Mesh(new THREE.SphereGeometry(.035,8,6),glow(16773840));dlb.position.set(-.98,1.15,-.24);dk.add(dlb);var dpl=new THREE.PointLight(16761466,.9,3.6);dpl.position.set(-.98,1.2,-.24);dk.add(dpl);var dh2=halo(-.98,1.15,-.24,.4,dk,16767392);hit(.3,.5,.3,-.98,1,-.24,dk,"Desk lamp",2.8,function(){tog("desk")});lamp(function(){return L.desk},function(c){var k=hdrK()?1.7:1.05;dpl.intensity=.42*c*(.5+.5*L.bri);warm(dlb.material,(.12+.88*c)*(hdrK()?2.2:1.1));dshM.color.setRGB(1*(.18+.82*c)*(c>.02?.9*k:1),.96*(.18+.82*c)*(c>.02?.9*k:1),.9*(.18+.82*c)*(c>.02?.9*k:1));dh2.material.opacity=.4*c});C(.085,.095,.28,.85,.92,-.1,darkM,dk);C(.07,.07,.02,.85,1.065,-.1,M(4538444),dk);var led=new THREE.Mesh(new THREE.TorusGeometry(.06,.008,6,24),new THREE.MeshBasicMaterial({color:16744118}));led.rotation.x=Math.PI/2;led.position.set(.85,1.07,-.1);dk.add(led);spkHalo=halo(.85,1.07,-.1,.55,dk,16744118);C(.035,.035,.01,.85,.97,-.005,M(1380634),dk);hit(.24,.36,.24,.85,.93,-.1,dk,"Speaker",2.8,function(){tog("spk")});lamp(function(){return L.spk},function(c){led.material.color.setRGB(1*(.15+.85*c),.49*(.15+.85*c),.71*(.15+.85*c));spkHalo.material.opacity=.7*c});buildChair(dk);hit(.5,1,.55,0,.55,.85,dk,"Desk chair",2.9,function(){sit(chairSpot)});solids.push([-2.2,.2,2.5,4])
;var tg=new THREE.Group;tg.position.set(-3.72,0,.5);tg.rotation.y=Math.PI/2;scene.add(tg);buildTV(tg);var tvsM=new THREE.MeshBasicMaterial({color:0x030407});tvsM.onBeforeCompile=tvHook;tvsM.customProgramCacheKey=function(){return"tvrt"};var tvs=new THREE.Mesh(new THREE.PlaneGeometry(2.3,1.294),tvsM);tvs.position.set(0,1.2,.032);tg.add(tvs);var tl=new THREE.PointLight(12109055,.9,5);tl.position.set(0,1.2,1);tg.add(tl);var tvh=halo(0,1.2,.2,3.4,tg,12109055);NOPT.push(tvh);lamp(function(){return L.tv},function(c){tl.intensity=.45*c*(.5+.5*L.bri);tvh.material.opacity=.08*c});solids.push([-4,-3.45,-1.1,2.1]);var BEAN=beanGeo();function bean(x,z,c){PT(BEAN,M(c,{roughness:.95}),x,.22,z);solids.push([x-.38,x+.38,z-.38,z+.38]);hit(.95,.55,.95,x,.3,z,null,"Bean bag",2.9,function(){sit({k:"bean",n:"bean bag",x:x,y:.82,z:z,yaw:Math.PI/2,pitch:.12,out:{x:x+.95,z:z,yaw:Math.PI/2}})})}bean(-1.5,-.1,0xd0bfaa);bean(-1.45,1.05,0xa6a69b);plant(-3.45,-3.4,1.5);plant(3.45,-3.4,1.2);buildBench();solids.push([-1.8,1.8,-4,-3.4]);var rugP=M(16757708,{roughness:1}),rugW=M(16773365,{roughness:1});rugP.userData.noRefl=rugW.userData.noRefl=1;[[1.4,.011,rugP],[.9,.021,rugW]].forEach(function(d){var m=new THREE.Mesh(new THREE.CylinderGeometry(d[0],d[0],.02,96),d[2]);m.position.set(0,d[1],.3);m.userData.st=1;scene.add(m)});var kr=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshStandardMaterial({transparent:!0,roughness:.9,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));kr.rotation.set(-Math.PI/2,0,Math.PI/2);kr.position.set(0,.034,.3);kr.visible=!1;scene.add(kr);(new THREE.TextureLoader).load(RUGIMG,function(t){t.anisotropy=8;kr.material.map=t;kr.material.needsUpdate=!0;var im=t.image,W=1.35;kr.scale.set(W,W*im.height/im.width,1);kr.visible=!0});var benchSpot={k:"bench",n:"reading bench",x:0,y:1.08,z:-3.45,yaw:0,pitch:-.04,out:{x:0,z:-2.6,yaw:0}};hit(3.4,.55,.62,0,.5,-3.7,null,"Reading bench",3,function(){sit(benchSpot)});buildBed();var bedSpot={k:"bed",n:"bed",x:2.85,y:1.05,z:2.4,yaw:1.3,pitch:-.1,out:{x:2.05,z:2.3,yaw:1.3}};var laySpot={k:"bed",n:"bed",x:3.2,y:.88,z:3.45,yaw:.2,pitch:1.1,out:{x:2.05,z:2.3,yaw:1.3}};hit(1.5,.55,2,3.2,.5,2.95,null,"Bed",3,function(){bedPick()});solids.push([2.45,4,1.9,4]);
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
var bd=new THREE.Group;bd.position.set(1.95,0,3.4);scene.add(bd);var tbM=M(9066048,{roughness:.55});C(.31,.31,.03,0,.015,0,woodM,bd);C(.27,.27,.44,0,.25,0,tbM,bd);C(.278,.278,.012,0,.4,0,darkM,bd);C(.34,.34,.05,0,.5,0,tbM,bd)
;var tk=new THREE.Mesh(new THREE.SphereGeometry(.02,10,8),M(14201706,{metalness:.6,roughness:.3}));tk.position.set(-.285,.33,0);bd.add(tk);var ed = new THREE.Group();
ed.position.set(-.03, .525, -.09);
ed.rotation.y = 2.99;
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
NOPT.push(eh);
hit(.36, .32, .23, 0, .163, 0, ed, "Home Hub", 2.8, openEcho);
var ns={material:lampKit(bd,-.12,.525,.22,.27,.15,.1,.2,15257816,16769712,"bed")};var nl=new THREE.PointLight(16760688,.9,3.6);nl.position.set(-.12,.8,.22);bd.add(nl);var nh=halo(-.12,.85,.22,.55,bd,16764816);var nbulb=new THREE.Mesh(new THREE.SphereGeometry(.035,12,8),glow(16773840));nbulb.position.set(-.12,.82,.22);bd.add(nbulb);hit(.36,.4,.36,-.12,.8,.22,bd,"Bedside lamp",2.8,function(){tog("bed")});lamp(function(){return L.bed},function(c){var k=hdrK()?1.55:1.05;nl.intensity=.42*c*(.5+.5*L.bri);ns.material.color.setRGB(1*(.2+.8*c)*(c>.02?k:1),.89*(.2+.8*c)*(c>.02?k:1),.69*(.2+.8*c)*(c>.02?k:1));warm(nbulb.material,(.12+.88*c)*(hdrK()?2.2:1.1));nh.material.opacity=.42*c});solids.push([1.62,2.28,3.06,3.74])
;var PHOTO="img/photo.jpg"
;!function(){var fx=1.15,fy=1.75,fz=3.985,g=new THREE.Group;g.position.set(fx,fy,fz);scene.add(g);RB(.5,.66,.03,0,0,0,M(14725200,{roughness:.28,metalness:.75,emissive:2759686}),g,.014);B(.44,.6,.006,0,0,-.0165,M(16775408,{roughness:.9}),g);var pm=new THREE.Mesh(new THREE.PlaneGeometry(.415,.557),new THREE.MeshStandardMaterial({color:16777215,roughness:.8}));pm.rotation.y=Math.PI;pm.position.z=-.021;g.add(pm);(new THREE.TextureLoader).load(PHOTO,function(t){t.anisotropy=8;pm.material.map=t;pm.material.emissiveMap=t;pm.material.emissive.set(16777215);pm.material.emissiveIntensity=.2;pm.material.needsUpdate=!0});}();blobShadow(3.2,2.95,2,2.7);blobShadow(-1,3.6,2.9,1.3);blobShadow(-1,2.8,.8,.8);blobShadow(-3.72,.5,1,3.9);blobShadow(0,-3.7,4.3,1.2);blobShadow(-1.5,-.1,1.2,1.2);blobShadow(-1.45,1.05,1.2,1.2);blobShadow(1.95,3.4,.85,.85);var pw={ax:0,az:0,vx:0,vz:0},pvx=0,pvz=0;function stepPhysics(dt){
  var prox=Math.max(0,1-Math.hypot(camera.position.x,camera.position.z)/2.2);
  // Substeps keep the hanging fixture stable when the frame rate drops.
  var steps=Math.max(1,Math.ceil(dt/.0125)),step=dt/steps;
  for(var i=0;i<steps;i++){
    pw.vx+=(-13*Math.sin(pw.ax)-2.2*pw.vx+pvz*prox*1.2)*step;
    pw.vz+=(-13*Math.sin(pw.az)-2.2*pw.vz-pvx*prox*1.2)*step;
    pw.ax=Math.max(-.3,Math.min(.3,pw.ax+pw.vx*step));
    pw.az=Math.max(-.3,Math.min(.3,pw.az+pw.vz*step));
  }
  pg.rotation.x=pw.ax;pg.rotation.z=pw.az;
}function collide(p,oldX,oldZ){
   if(houseZone(oldX,oldZ)==="L1"){
     for(var q of solids){
       var r=.28, left=q[0]-r, right=q[1]+r, near=q[2]-r, far=q[3]+r;
       if(p.x<=left||p.x>=right||p.z<=near||p.z>=far)continue;
       if(oldX<=left||oldX>=right)p.x=oldX;
       else if(oldZ<=near||oldZ>=far)p.z=oldZ;
       else {p.x=oldX;p.z=oldZ}
     }
   }
   home.move(p,oldX,oldZ);
 }var POS={room:{x:0,y:2.4,z:0},desk:{x:-.02,y:1.15,z:3.4},bed:{x:2.1,y:.95,z:3.7},tv:{x:-3.7,y:1.1,z:.5},spk:{x:-1.85,y:.92,z:3.7}};function toggleCeiling(get,set,pos){
  if(G.pt){toast("The Ceiling Light is locked while Path Tracing is on");return}
  var value=get()?0:1;
  set(value);
  AU.lamp(pos,value);
  refresh();
}
function tog(k){if(k==="room"){toggleCeiling(function(){return L.room},function(v){L.room=v},POS.room);return}L[k]=L[k]?0:1;"tv"===k?AU.tv(POS.tv,L[k]):AU.lamp(POS[k],L[k]);refresh()}var Sc={movie:function(){L.room=0;L.desk=0;L.bed=0;L.tv=1;L.strip=[1,1,1,1];L.col="blue";L.bri=.35},bed:function(){L.room=0;L.desk=0;L.bed=1;L.tv=0;L.spk=0;L.strip=[0,0,0,0];L.bri=.4},party:function(){L.room=0;L.desk=0;L.bed=0;L.tv=1;L.spk=1;L.strip=[1,1,1,1];L.col="rainbow";L.bri=1},morn:function(){L.room=1;L.desk=1;L.bed=1;L.tv=0;L.strip=[1,1,1,1];L.col="warm";L.bri=1},off:function(){L.room=L.desk=L.bed=L.tv=L.spk=0;L.strip=[0,0,0,0]}};var yaw=0,pitch=0,roll=0,awake=!1,sitting=null,tw=null,echoOpen=!1,keys={},drag=null,td=null,headBob=0,lastPh=0,side=1;function setFov(){camera.fov=fovBase*fz;camera.updateProjectionMatrix()}function ease(k){return k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2}function goTo(t,ms,cb,ez){tw={ez:ez,f:{x:camera.position.x,y:camera.position.y,z:camera.position.z,yaw:yaw,pitch:pitch,fz:fz,rz:roll},t:t,t0:performance.now(),ms:ms,cb:cb}}function ezS(k){return k*k*k*(k*(6*k-15)+10)}function goS(t,cb,min){var dy=0,dp=0;if(null!=t.yaw){dy=t.yaw-yaw;dy=Math.abs(Math.atan2(Math.sin(dy),Math.cos(dy)))}null!=t.pitch&&(dp=Math.abs(t.pitch-pitch));var ax=null!=t.x?t.x-camera.position.x:0,ay=null!=t.y?t.y-camera.position.y:0,az=null!=t.z?t.z-camera.position.z:0,ms=Math.max(min||700,1e3*Math.max(Math.hypot(dy,dp)/.9,Math.sqrt(ax*ax+ay*ay+az*az)/.8));goTo(t,ms,cb,ezS)}function twStep(now){var k=Math.min(1,(now-tw.t0)/tw.ms),e=(tw.ez||ease)(k),F=tw.f,T=tw.t;function mx(a,b){return a+(b-a)*e}null!=T.x&&(camera.position.x=mx(F.x,T.x));null!=T.y&&(camera.position.y=mx(F.y,T.y));null!=T.z&&(camera.position.z=mx(F.z,T.z));if(null!=T.yaw){var d=T.yaw-F.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));yaw=F.yaw+d*e}null!=T.pitch&&(pitch=mx(F.pitch,T.pitch));null!=T.rz&&(roll=mx(F.rz,T.rz));if(null!=T.fz){fz=mx(F.fz,T.fz);setFov()}if(k>=1){var cb=tw.cb;tw=null;cb&&cb()}}function cpos(y){return{x:camera.position.x,y:null==y?.1:y,z:camera.position.z}}function chairFit(s){
  var t=Math.tan(camera.fov*Math.PI/360),d=Math.max(.22,.35/(1.6*t*innerWidth/LVH()),.2188/(1.6*t));
  var seat=dk.localToWorld(new THREE.Vector3(0,.916+.179*d,-.083+.984*d));
  var out=dk.localToWorld(new THREE.Vector3(0,0,1.55));
  s.x=seat.x;s.y=seat.y;s.z=seat.z;s.yaw=dk.rotation.y;s.pitch=-.18;
  s.out={x:out.x,z:out.z,yaw:s.yaw};
}function sit(s){if(!(sitting||tw||echoOpen)){sitting=s;"chair"===s.k&&chairFit(s);awake=!1;AU.rustle(cpos(.6),5);AU.creak(cpos(.4));AU.sit(cpos(.5));goTo({x:s.x,y:s.y,z:s.z,yaw:s.yaw,pitch:s.pitch,fz:s.fit?Math.max(1,Math.min(100,2*Math.atan(.5543/(innerWidth/LVH()))*180/Math.PI)/fovBase):null},1e3,function(){standBtn.style.display="block";"chair"===s.k&&lapShow(!0)})}}function stand(){var s=sitting;if(s&&!tw){standBtn.style.display="none";lapShow(!1);try{window.WinOS&&WinOS.close()}catch(e){}AU.rustle(cpos(.6),4);goTo({x:s.out.x,y:EYE+floorHeight(s.out.x,s.out.z),z:s.out.z,yaw:s.out.yaw,pitch:0,fz:s.fit?1:null},900,function(){sitting=null;awake=!0;pvx=pvz=0;AU.step("wood",cpos(0),.8)})}}standBtn.onclick=stand;var bedC=null,bedT=0;function bedHide(){clearTimeout(bedT);bedC&&(bedC.style.transition="opacity .18s ease,transform .2s cubic-bezier(.4,0,1,1)",bedC.style.opacity="0",bedC.style.transform="translateX(-50%) translateY(14px) scale(.82)",bedC.style.pointerEvents="none")}function bedPick(){if(sitting||tw||echoOpen)return;if(!bedC){bedC=document.createElement("div");bedC.id="bedc";bedC.style.cssText="position:fixed;z-index:2147482990;left:50%;bottom:calc(env(safe-area-inset-bottom,0px) + 96px);transform:translateX(-50%) translateY(14px) scale(.82);transform-origin:50% 100%;display:flex;gap:10px;padding:10px;border-radius:20px;background:rgba(255,170,200,.16);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);box-shadow:inset 0 0 0 .5px rgba(255,255,255,.25),0 8px 28px rgba(0,0,0,.3);transition:opacity .2s ease,transform .2s ease;opacity:0";var bs="width:64px;height:64px;border:0;border-radius:14px;background:rgba(255,255,255,.12);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;font:600 11px -apple-system,system-ui,sans-serif;cursor:pointer",sv='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">';bedC.innerHTML='<button data-b="s" style="'+bs+'" aria-label="Sit">'+sv+'<circle cx="12" cy="5" r="2"/><path d="M12 7v6h5l1 6M12 13l-4 6M5 13h7"/></svg>Sit</button><button data-b="l" style="'+bs+'" aria-label="Lay">'+sv+'<path d="M3 18V8M3 14h18v4M21 14v-2a2 2 0 0 0-2-2h-8v4"/><circle cx="7" cy="11" r="1.6"/></svg>Lay</button>';bedC.addEventListener("pointerdown",function(e){e.stopPropagation()});bedC.addEventListener("click",function(e){var b=e.target.closest("button");if(!b)return;e.stopPropagation();bedHide();AU.click();sit("l"===b.dataset.b?laySpot:bedSpot)});document.body.appendChild(bedC);addEventListener("pointerdown",function(e){bedC.contains(e.target)||bedHide()},!0)}bedC.style.pointerEvents="auto";bedC.offsetWidth;bedC.style.transition="opacity .22s ease,transform .38s cubic-bezier(.34,1.56,.64,1)";bedC.style.opacity="1";bedC.style.transform="translateX(-50%) translateY(0) scale(1)";clearTimeout(bedT);bedT=setTimeout(bedHide,6e3)}var nbEl=null,nbV=new THREE.Vector3,nbUn=!0;try{nbUn=!localStorage.getItem("birthday-ntf-opened2")}catch(e){}addEventListener("ntf:read",function(){nbUn=!1;nbEl&&(nbEl.style.display="none")});var chkEl=null,chkDone=0;function chkStep(){if(chkDone)return;var on=nbUn&&awake&&!PHN.held&&!echoOpen&&!document.querySelector("#winmsg.on");if(!chkEl){if(!on)return;chkEl=tipEl("tipchk","");chkEl.style.display="flex";chkEl.style.alignItems="center";chkEl.style.gap="8px";chkEl._on=-1;chkEl.innerHTML='<i style="flex:none;width:10px;height:10px;border-radius:50%;background:#ff4d1f;box-shadow:0 0 8px rgba(255,77,31,.8);transition:background .4s,box-shadow .4s"></i><span>Check your phone for unread notifications</span>'}on=on?1:0;if(chkEl._on!==on){chkEl._on=on;tipOn(chkEl,on)}}addEventListener("ntf:read",function(){if(!chkEl)return;var d=chkEl.querySelector("i");d.style.background="rgba(255,255,255,.85)";d.style.boxShadow="none";chkEl.querySelector("span").textContent="No unread notifications";chkEl._on=1;tipOn(chkEl,!0);setTimeout(function(){chkDone=1;tipOn(chkEl,!1)},1600)});function nbStep(){chkStep();if(!nbUn||!PHN.root)return;if(!nbEl){nbEl=document.createElement("div");nbEl.style.cssText="position:fixed;left:0;top:0;z-index:7;pointer-events:none;display:none;align-items:center;gap:6px;padding:5px 10px 5px 7px;border-radius:999px;background:rgba(20,20,24,.62);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:#fff;font:600 12px -apple-system,system-ui,sans-serif;white-space:nowrap";nbEl.innerHTML='<i style="width:11px;height:11px;border-radius:50%;background:#ff5a1f;box-shadow:0 0 8px rgba(255,90,31,.8);display:block"></i><span>2 unread notifications</span>';document.body.appendChild(nbEl)}var ok=(awake||sitting)&&!PHN.held&&!echoOpen&&!tw&&camera.position.distanceTo(PHN.root.position)<5;if(ok){nbV.copy(PHN.root.position);nbV.y+=.07;nbV.project(camera);ok=nbV.z<1&&Math.abs(nbV.x)<1.1&&Math.abs(nbV.y)<1.1}if(!ok){nbEl._s&&(nbEl._s=0,nbEl.style.display="none");return}nbEl._s||(nbEl._s=1,nbEl.style.transition="none",nbEl.style.opacity=0,nbEl.style.display="flex",void nbEl.offsetWidth,nbEl.style.transition="opacity .6s ease",nbEl.style.opacity=1);nbEl.style.transform="translate("+((.5*nbV.x+.5)*innerWidth).toFixed(1)+"px,"+((.5-.5*nbV.y)*LVH()).toFixed(1)+"px) translate(-50%,-130%)"}function tipEl(id,txt){var e=document.getElementById(id);if(!e){e=document.createElement("div");e.id=id;e.style.cssText="position:fixed;z-index:2147483000;top:calc(12px + env(safe-area-inset-top,0px));left:calc(12px + env(safe-area-inset-left,0px));max-width:62vw;display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:16px;color:#fff;font:500 14px/1.3 -apple-system,BlinkMacSystemFont,\"SF Pro Text\",sans-serif;background:rgba(60,60,67,.38);-webkit-backdrop-filter:blur(18px) saturate(1.3);backdrop-filter:blur(18px) saturate(1.3);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);pointer-events:none;opacity:0;transform:translateY(-8px);transition:opacity .5s,transform .5s";document.body.appendChild(e)}e.textContent=txt;return e}function tipOn(e,on){void e.offsetWidth;e.style.opacity=on?"1":"0";e.style.transform=on?"none":"translateY(-8px)"}var LPK="birthday-laptop-started2",lapTip=null;function lapShow(on){try{on&&localStorage.getItem(LPK)&&(on=!1)}catch(e){}if(!lapTip&&!on)return;lapTip=lapTip||tipEl("tiplap","Click on the screen to start the laptop");tipOn(lapTip,on)}var rc=new THREE.Raycaster,v2=new THREE.Vector2;function pick(cx,cy){v2.set(cx/innerWidth*2-1,-cy/LVH()*2+1);rc.setFromCamera(v2,camera);var hs=rc.intersectObjects(inter,!1).filter(function(h){return canInteract(h.object,camera.position)});for(var pi=0;pi<hs.length;pi++)if("Phone"===hs[pi].object.userData.n||hs[pi].object.userData.pri)return hs[pi];return hs[0]||null}function tap(cx,cy){
  if(!(awake||sitting)||echoOpen||tw)return false;
  var h=pick(cx,cy);
  if(!h||h.distance>h.object.userData.r)return false;
  h.object.userData.f(h);
  return true;
}function canInteract(obj,player){
  if(obj.userData.available)return obj.userData.available(player);
  var zone=houseZone(player.x,player.z);
  return obj.userData.roomDevice ? zone===deviceRooms.active : zone==="L1";
}
ICN["Bedside lamp"]=ICN["Desk lamp"];
ICN["Light switch"]=ICN["Ceiling light"];
ICN["Room door"]=ICN["Door"];
ICN["Passage door"]=ICN["Door"];var PD={"Photo frame":2.4,Door:2.2,TV:2.6,"Ceiling light":2.4,Bed:1.9,Phone:1.9,Speaker:2.2},pops=[],pv3=new THREE.Vector3,nv=new THREE.Vector3;function buildPops(){inter.forEach(function(o){var u=o.userData;if(u&&"Ball"!==u.n&&"Bookshelf"!==u.n&&"Drawer"!==u.n){var el=document.createElement("div");el.className="pop";el.setAttribute("aria-label",u.n);el.innerHTML='<i class="d"></i><span class="g">'+(ICN[u.n]||ICN.def)+"</span>";popsEl.appendChild(el);pops.push({el:el,o:o,n:u.n,h:o.geometry.parameters.height/2+.07,d:PD[u.n]||1.5,on:!1})}});scene.updateMatrixWorld(!0);pops.forEach(function(p){p.bx=(new THREE.Box3).setFromObject(p.o)})}function showPops(){var live=(awake||sitting)&&!echoOpen&&!tw,sn=sitting?sitting.n.toLowerCase():"",W=innerWidth,Hh=LVH(),cp=camera.position,sx=0,sy=0;function pp(x,y,z){pv3.set(x,y,z).project(camera);if(pv3.z>-1&&pv3.z<1&&Math.abs(pv3.x)<1.05&&Math.abs(pv3.y)<1.05){sx=(.5*pv3.x+.5)*W;sy=Math.max(54,Math.min(Hh-70,(.5*-pv3.y+.5)*Hh));return!0}return!1}for(var i=0;i<pops.length;i++){var p=pops[i],ok=!1,nr=!1;"Phone"===p.n&&p.u!==nbUn&&(p.u=nbUn,p.el.classList.toggle("unr",!!nbUn));if(live&&canInteract(p.o,cp)&&p.n.toLowerCase()!==sn&&!(window.PHN&&PHN.held&&"Phone"===p.n)){
var bx=p.bx;"Door"===p.n&&bx.setFromObject(p.o);bx.clampPoint(cp,nv);var dd=nv.distanceTo(cp);if(dd<1.35*p.d){ok=p.o.userData.available?pp(p.o.position.x,p.o.position.y,p.o.position.z):pp((bx.min.x+bx.max.x)/2,bx.max.y+.07,(bx.min.z+bx.max.z)/2)||pp(nv.x,nv.y+.07,nv.z);nr=ok&&dd<.85*p.d}}if(ok){var tf="translate("+sx.toFixed(1)+"px,"+sy.toFixed(1)+"px) translate(-50%,-50%)";if(p.tf!==tf){p.tf=tf;p.el.style.transform=tf}if(p.nr!==nr){p.nr=nr;p.el.classList.toggle("near",nr)}if(!p.on){p.el.classList.add("on");p.on=!0}}else if(p.on){p.el.classList.remove("on","near");p.on=!1;p.nr=!1}}}var echoSave=null,eEl=$("#echo"),epg=$("#epg"),enav=$("#enav"),ePage="home";var IX={bulb:ico('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>'),spark:ico('<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z"/><path d="M19 15v4M17 17h4"/>'),tv:ico('<rect x="2" y="5" width="20" height="13" rx="2"/><path d="M8 21h8M12 18v3"/>'),spk:ico('<rect x="6" y="3" width="12" height="18" rx="3"/><circle cx="12" cy="14" r="3"/><circle cx="12" cy="7.5" r=".8"/>'),door:ico('<path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M4 21h16"/><circle cx="14.5" cy="12.5" r=".9"/>'),moon:ico('<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>'),film:ico('<rect x="3" y="10" width="18" height="11" rx="2"/><path d="M3 10l2.5-5 14-1-.5 6M8 5l-1.5 5M13 4.5L11.5 10"/>'),bed:ico('<path d="M3 19V6M3 15h18v4M21 15v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11.5" r="1.6"/>'),party:ico('<path d="M4 20l4-11 7 7z"/><path d="M13 5l1-2M17 8l2-1M16 12l3 1"/>'),sun:ico('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19"/>'),cloud:ico('<path d="M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 9a4.5 4.5 0 0 1 0 9z"/>'),x:ico('<path d="M6 6l12 12M18 6L6 18"/>')};function hubTime(d) {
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
var NAV=[["home","Home"],["lights","Lights"],["dev","Devices"],["scn","Scenes"],["gfx","Graphics"],["av","Audio & Video"]];var COLS=[["warm","Warm","#ffe2b0"],["pink","Pink","#ffa8d2"],["lilac","Lilac","#c9b3ff"],["blue","Blue","#9cc8ff"],["mint","Mint","#a8ffd9"],["rainbow","Aurora","linear-gradient(90deg,#ff7eb6,#ffe08a,#8affc1,#7ab8ff,#c9a0ff)"]];var SN=["Back wall","Left wall","Right wall","Front wall"];function sw(on,a,t,s,dis){return'<button class="rw'+(dis?" dis":"")+'"'+(dis?" disabled":"")+' data-a="'+a+'"><span><b>'+t+"</b>"+(s?"<small>"+s+"</small>":"")+'</span><i class="sw'+(on?" on":"")+'"></i></button>'}function tile(a,ic,t,on,dis,status){return'<button class="tl'+(on?" on":"")+(dis?" dis":"")+'"'+(dis?" disabled":"")+' data-a="'+a+'"><em>'+ic+"</em><b>"+t+"</b><small>"+(status || (on?"On":"Off"))+"</small></button>"}function card(a,ic,t,s,bt){return'<div class="cd"><em>'+ic+"</em><b>"+t+"</b><small>"+s+'</small><button data-a="'+a+'">'+bt+"</button></div>"}var FR=new THREE.Frustum(),FM=new THREE.Matrix4();
 function bx3(a,b,c,d,e,f){return new THREE.Box3(new THREE.Vector3(a,b,c),new THREE.Vector3(d,e,f))}
 function updateFrustum(){FR.setFromProjectionMatrix(FM.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))}
 var RTU={rtPT:{value:0},ptLP:{value:[0,1,2,3,4,5].map(function(){return new THREE.Vector3})},ptLC:{value:[0,1,2,3,4,5].map(function(){return new THREE.Vector3})},rtOn:{value:0},rtRefl:{value:null},rtTM:{value:new THREE.Matrix4},rtReflOn:{value:0},rtPx:{value:new THREE.Vector2(1/512,1/512)},rtBlur:{value:2.2},rtGI:{value:0},rtGIlod:{value:5},rtAO:{value:0},rtBoxMin:{value:new THREE.Vector3(-4,0,-4)},rtBoxMax:{value:new THREE.Vector3(4,3.2,4)},rtBoxCenter:{value:new THREE.Vector3(0,1.6,0)}};var RTFLOOR="\nif(rtOn>.5&&rtReflOn>.5){\n vec4 rcc=rtTM*vec4(vRP,1.);vec2 ru=rcc.xy/rcc.w;\n float lm=dot(texture2D(map,vMapUv,4.).rgb,vec3(.3,.59,.11));\n float pl=clamp(lm*2.3,0.,1.);\n ru+=vec2((lm-.4)*.0015,(lm-.4)*.002);\n vec2 e=rtPx*rtBlur;\n vec3 rs=texture2D(rtRefl,ru).rgb*.25;\n rs+=(texture2D(rtRefl,ru+vec2(e.x,0.)).rgb+texture2D(rtRefl,ru-vec2(e.x,0.)).rgb+texture2D(rtRefl,ru+vec2(0.,e.y)).rgb+texture2D(rtRefl,ru-vec2(0.,e.y)).rgb)*.125;\n rs+=(texture2D(rtRefl,ru+e).rgb+texture2D(rtRefl,ru-e).rgb+texture2D(rtRefl,ru+vec2(e.x,-e.y)).rgb+texture2D(rtRefl,ru+vec2(-e.x,e.y)).rgb)*.0625;\n vec3 vd=normalize(cameraPosition-vRP);float nv=clamp(vd.y,0.,1.);\n float fr=.2+.8*pow(1.-nv,4.);\n float ed=min(min(ru.x,1.-ru.x),min(ru.y,1.-ru.y));\n rs*=smoothstep(0.,.07,ed);\n if(rtPT>.5){vec3 rx=vec3(0.);for(int j=0;j<8;j++){float ja=float(j)*2.39996;float jr=sqrt((float(j)+.5)/8.)*3.4;rx+=texture2D(rtRefl,ru+vec2(cos(ja),sin(ja))*jr*e).rgb;}rs=mix(rs,rx/8.,.55);}\n float rlum=dot(rs,vec3(.333));rs/=1.+rlum*.6;rs*=1.+smoothstep(.7,.92,rlum)*(rtPT>.5?2.:2.4);\n reflectedLight.indirectSpecular+=min(rs*fr*mix(.55,1.,pl)*1.1,vec3(1.25));\n}\n";
function rtHook(sh){var k;for(k in RTU)sh.uniforms[k]=RTU[k];sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vRP;varying vec3 vRN;").replace("#include <begin_vertex>","#include <begin_vertex>\nvRP=(modelMatrix*vec4(transformed,1.)).xyz;vRN=normalize(mat3(modelMatrix)*objectNormal);");var decl=RTDECL.replace("uniform float rtOn,rtReflOn,rtBlur;","uniform float rtOn,rtReflOn,rtBlur;uniform vec3 rtBoxMin,rtBoxMax,rtBoxCenter;").replace("vec3 bmn=vec3(-3.98,0.,-3.98),bmx=vec3(3.98,3.2,3.98),cc=vec3(0.,1.6,0.),ro=vRP;","vec3 bmn=rtBoxMin,bmx=rtBoxMax,cc=rtBoxCenter,ro=vRP;").replace("vec3 bmn=vec3(-4.,0.,-4.),bmx=vec3(4.,3.2,4.);","vec3 bmn=rtBoxMin,bmx=rtBoxMax;");var main=RTMAIN.replace("vec3(-4.06,-.06,-4.06)","rtBoxMin-.06").replace("vec3(4.06,3.26,4.06)","rtBoxMax+.06").replace("vec3(-4.1,-.1,-4.1)","rtBoxMin-.1").replace("vec3(4.1,3.3,4.1)","rtBoxMax+.1");var fs=sh.fragmentShader.replace("#include <common>","#include <common>\n"+decl).replace("#include <aomap_fragment>",main+"\n#include <aomap_fragment>");var ch=THREE.ShaderChunk.envmap_physical_pars_fragment,key="reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );";ch&&ch.indexOf(key)>=0&&(fs=fs.replace("#include <envmap_physical_pars_fragment>",ch.replace(key,key+"\nreflectVec = rtBoxProj( reflectVec );")));sh.fragmentShader=fs}
function floorHook(sh){rtHook.call(this,sh);sh.fragmentShader=sh.fragmentShader.replace("#include <aomap_fragment>",RTFLOOR+"\n#include <aomap_fragment>")}var floorCapture=createCaptureGate(110,32), tvCapture=createCaptureGate(140,45);
var floorBounds=new THREE.Box3(new THREE.Vector3(-4,-.01,-4),new THREE.Vector3(4,.01,4));
function RTON(){return G.rt||G.pt}
function QQ(){
  var level=G.drs?drs.lv:0;
  return getTracingQuality(!!G.pt,G.rtm,level,DL[level],G.q==="ultra");
}
var reflRT=null,vcam=new THREE.PerspectiveCamera,vN=new THREE.Vector3(0,1,0),vPl=new THREE.Plane,vQ=new THREE.Vector4,vCP=new THREE.Vector4,vT=new THREE.Vector3,vL=new THREE.Vector3,vV=new THREE.Vector3,vR=new THREE.Matrix4,vSz=new THREE.Vector2,cubeRT=null,cubeCam=null,cubeI=0,cubeSz=0,lastCubeAt=-Infinity,rtMats=[],rtProbeZone="",traceQuietUntil=0;function mkCube(sz){cubeRT&&cubeRT.forEach(function(r){r.dispose()});cubeRT=[0,1].map(function(){var o=hdrOpts();o.generateMipmaps=!0;o.minFilter=THREE.LinearMipmapLinearFilter;return hdrFix(new THREE.WebGLCubeRenderTarget(sz,o))});cubeCam=new THREE.CubeCamera(.1,120,cubeRT[0]);cubeSz=sz;cubeI=0;rtMats.forEach(function(m){m.userData.rtEnv=0})}function lampHalos(){return[nh,dh2,ph].filter(Boolean)}function dimScreen(fn){
   var color=tvs.material.color, before=color.clone();
   color.setScalar(.4);
   try{fn()}finally{color.copy(before)}
 }function cubeStep(zone){var tgt=cubeRT[1^cubeI],keep=RTU.rtReflOn.value,hs=lampHalos(),hv=hs.map(function(h){return h.visible});cubeCam.renderTarget=tgt;if(zone==="auditorium")cubeCam.position.copy(camera.position);else cubeCam.position.set(0,1.6,0);RTU.rtBoxCenter.value.copy(cubeCam.position);RTU.rtReflOn.value=0;hs.forEach(function(h){h.visible=!1});try{dimScreen(function(){cubeCam.update(renderer,scene)})}finally{hs.forEach(function(h,i){h.visible=hv[i]})}RTU.rtReflOn.value=keep;cubeI^=1;rtMats.forEach(function(m){var had=!!m.envMap;m.envMap=tgt.texture;had||(m.needsUpdate=!0);m.userData.rtEnv=1})}function planarStep(Q){renderer.getDrawingBufferSize(vSz);var w=Math.max(128,Math.round(vSz.x*Q.pl)),h=Math.max(128,Math.round(vSz.y*Q.pl));if(!reflRT||reflRT.width!==w||reflRT.height!==h||reflRT.hk!==RTK()){reflRT&&reflRT.dispose();reflRT=hdrFix(new THREE.WebGLRenderTarget(w,h,hdrOpts()));RTU.rtRefl.value=reflRT.texture;RTU.rtPx.value.set(1/w,1/h)}RTU.rtBlur.value=Q.bl*Q.pl;var cp=camera.position;vV.set(0,0,0).sub(cp).reflect(vN).negate();vR.extractRotation(camera.matrixWorld);vL.set(0,0,-1).applyMatrix4(vR).add(cp);vT.set(0,0,0).sub(vL).reflect(vN).negate();vcam.position.copy(vV);vcam.up.set(0,1,0).applyMatrix4(vR).reflect(vN);vcam.lookAt(vT);vcam.far=camera.far;vcam.near=camera.near;vcam.updateMatrixWorld();vcam.projectionMatrix.copy(camera.projectionMatrix);RTU.rtTM.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);vPl.setFromNormalAndCoplanarPoint(vN,vL.set(0,0,0));vPl.applyMatrix4(vcam.matrixWorldInverse);vCP.set(vPl.normal.x,vPl.normal.y,vPl.normal.z,vPl.constant);var pm=vcam.projectionMatrix.elements;vQ.x=(Math.sign(vCP.x)+pm[8])/pm[0];vQ.y=(Math.sign(vCP.y)+pm[9])/pm[5];vQ.z=-1;vQ.w=(1+pm[10])/pm[14];vCP.multiplyScalar(2/vCP.dot(vQ));pm[2]=vCP.x;pm[6]=vCP.y;pm[10]=vCP.z+1-.003;pm[14]=vCP.w;var cur=renderer.getRenderTarget();floor.visible=!1;try{renderer.setRenderTarget(reflRT);dimScreen(function(){renderer.render(scene,vcam)})}finally{renderer.setRenderTarget(cur);floor.visible=!0}}var PTS=null,PTL=[],_ptp=new THREE.Vector3;var PTSV="varying vec3 vN;varying vec3 vV;varying float vY;void main(){vY=uv.y;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}";var PTSF="uniform vec3 uC;uniform float uI;varying vec3 vN;varying vec3 vV;varying float vY;float h3(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}void main(){float f=abs(dot(normalize(vN),normalize(vV)));float a=pow(clamp(vY,0.,1.),1.6)*pow(f,1.5)*uI*.13;vec3 nz=vec3(h3(gl_FragCoord.xy),h3(gl_FragCoord.xy+17.),h3(gl_FragCoord.xy+43.))-.5;gl_FragColor=vec4(max(vec3(0.),uC*a+nz/255.*clamp(a*40.,0.,1.)),1.);}";function ptShaft(len,rb,up,l,s){var m=new THREE.ShaderMaterial({uniforms:{uC:{value:new THREE.Color(16769712)},uI:{value:0}},vertexShader:PTSV,fragmentShader:PTSF,transparent:!0,depthWrite:!1,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,fog:!1});var o=new THREE.Mesh(new THREE.CylinderGeometry(.1,rb,len,40,1,!0),m);l.updateWorldMatrix(!0,!1);_ptp.setFromMatrixPosition(l.matrixWorld);o.position.set(_ptp.x,_ptp.y+(up?len/2:-len/2),_ptp.z);up&&(o.rotation.x=Math.PI);o.frustumCulled=!1;o.userData.st=1;PTS.add(o);s.m.push(m)}function ptBuild(){PTS=new THREE.Group;scene.add(PTS);PTL=[];SH.list.forEach(function(s){if(s.pt){var q={l:s.l,m:[],mx:.05};if(s.shaft){if(s.l===pend)ptShaft(2.4,1.5,!1,s.l,q);else{ptShaft(.85,.5,!1,s.l,q);ptShaft(.6,.45,!0,s.l,q)}}PTL.push(q)}})}function ptStep(Q){var on=!!Q&&!!G.pt;PTU.uP.value=on?1:0;NOPT.forEach(function(h){h.visible=!on});RTU.rtPT.value=on?1:0;PTS&&(PTS.visible=on);if(on){PTS||ptBuild();var lc=RTU.ptLC.value,lp=RTU.ptLP.value,i;for(i=0;i<6;i++)lc[i].set(0,0,0);PTL.forEach(function(q,i){if(!(i>5)){var l=q.l,it=Math.max(0,l.intensity);l.updateWorldMatrix(!0,!1);lp[i].setFromMatrixPosition(l.matrixWorld);q.mx=Math.max(q.mx,it);lc[i].set(l.color.r*it,l.color.g*it,l.color.b*it).multiplyScalar(1.1);q.m.forEach(function(m){m.uniforms.uC.value.copy(l.color);m.uniforms.uI.value=it/q.mx})}})}}function setTraceVolume(zone){if(zone!=="auditorium"){RTU.rtBoxMin.value.set(-4,0,-4);RTU.rtBoxMax.value.set(4,3.2,4);return"L1"}RTU.rtBoxMin.value.set(AUDITORIUM.x1-.2,0,AUDITORIUM.z1-.2);RTU.rtBoxMax.value.set(TERRACE.x2+.2,AUDITORIUM.height,AUDITORIUM.z2+.2);return"auditorium"}function rtPasses(now,zone,moving){
   RTU.rtReflOn.value=TVU.tvK.value=0;
   if(!RTON()){ptStep(null);return}
   var Q=QQ(), traceZone=setTraceVolume(zone);
   if(rtProbeZone!==traceZone){
     rtProbeZone=traceZone;
     lastCubeAt=now;
     traceQuietUntil=now+350;
   }
   if(now<traceQuietUntil){ptStep(null);return}
   RTU.rtGI.value=Q.gi;
   RTU.rtGIlod.value=Math.log2(Q.cube)-3;
   RTU.rtAO.value=Q.ao;
   try{ptStep(Q);shStep(now,zone)}catch{if(G.pt)setGfx("pt",0)}
   try{
     if(!cubeRT||cubeSz!==Q.cube||cubeRT[0].hk!==RTK()){mkCube(Q.cube);lastCubeAt=-Infinity}
     if(!(mobileVideoBudget&&moving)&&now-lastCubeAt>=Q.cubeMs){
       renderer.shadowMap.needsUpdate=false;
       cubeStep(zone);lastCubeAt=now;
       if(zone==="L1"&&reflRT&&FR.intersectsBox(floorBounds))RTU.rtReflOn.value=1;
       return;
     }
     if(zone==="L1"&&FR.intersectsBox(floorBounds)){
       floorCapture(camera,now,glEl.width,glEl.height,Q,function(){planarStep(Q)});
       RTU.rtReflOn.value=1;
     }
     if(zone==="L1")tvPass(Q,now);
   }catch(e){RTU.rtReflOn.value=TVU.tvK.value=0}
 }
 function rtSurfaces(on){
   var seen=new Set(),Q=QQ();rtMats=[];
   scene.traverse(function(o){
     if(!o.material)return;
     var mats=Array.isArray(o.material)?o.material:[o.material];
     var estate=false;
     for(var group=o.parent;group;group=group.parent)if(home.estateGroups.includes(group)){estate=true;break}
     if(estate){
       o.castShadow=false;o.receiveShadow=false;
       mats.forEach(applyWorldDaylight);
       return;
     }
     for(var material of mats)material.toneMapped=false;
     rtShFlags(o,mats[0],on);
     for(var m of mats){
       if(!m.isMeshStandardMaterial||seen.has(m))continue;
       seen.add(m);
       if(m.onBeforeCompile===THREE.Material.prototype.onBeforeCompile){
         m.onBeforeCompile=rtHook;m.customProgramCacheKey=function(){return"rt"}
       }
       applyWorldDaylight(m);
       if(m.userData.r0==null)m.userData.r0=m.roughness;
       var r=m.userData.r0, fl=!!m.userData.rtFloor, gl=r<.8&&!m.userData.noEnv&&!fl;
       var mt=!!m.userData.rtH&&!gl&&!m.userData.noRefl;
       // Keep narrow highlights on exposed metal from turning into subpixel bands with tracing.
       var minReflectionRoughness=(m.metalness||0)>.65?.23:G.pt?.09:.22;
       m.roughness=!on?r:fl?(G.pt?.26:.3):gl?Math.max(minReflectionRoughness,(G.pt?.44:.68)*r):mt?Math.min(1,(G.pt?.78:.92)*r):r;
       if(on&&(gl||mt||fl)){
         var metal=Math.min(1,m.metalness||0);
         m.envMapIntensity=fl?(G.pt?.075:.03):gl?Q.ei*(G.pt?Math.max(.28,1.18-1.15*r)*(1+.2*metal):1.15-r):(G.pt?.058:.07)*Q.ei;
         rtMats.push(m);
       }else if(m.userData.rtEnv){m.envMap=null;m.userData.rtEnv=0}
       m.needsUpdate=true;
     }
   });
   if(!on)RTU.rtReflOn.value=TVU.tvK.value=0;
   lampHalos().forEach(function(h){h.material.uniforms.uK.value=on?G.pt?.75:.4:1});
   rtShadows(on);
 }
 function rtFrame(){RTU.rtOn.value=RTON()?1:0}var SH={list:[]},_bx=new THREE.Box3;SH.list=[{l:pend,pt:1,sw:1,shaft:1,rad:2.4,b:-.0015,nb:.02},{l:dpl,pt:1,sw:1,shaft:1,rad:1.7,b:-.002,nb:.02},{l:nl,pt:1,sw:1,shaft:1,rad:1.7,b:-.002,nb:.02},{l:tl,pt:1,sw:0,rad:1.7,b:-.002,nb:.02}].concat(home.tracingLights.map(function(l){return{l:l,pt:1,sw:1,house:1,rad:2.2,b:-.0015,nb:.035}}));var _lp=new THREE.Vector3;function nearLight(b){for(var i=0;i<SH.list.length;i++){var q=SH.list[i];if(q.pt){q.l.updateWorldMatrix(!0,!1);_lp.setFromMatrixPosition(q.l.matrixWorld);if(b.distanceToPoint(_lp)<.2)return!0}}return!1}function rtArea(b){var bedroom=b.min.x>-4.6&&b.max.x<4.6&&b.min.z>-4.6&&b.max.z<4.6&&b.max.y<6.5&&b.min.y>-.7;var auditorium=b.min.x>AUDITORIUM.x1-.5&&b.max.x<AUDITORIUM.x2+.5&&b.min.z>AUDITORIUM.z1-.5&&b.max.z<AUDITORIUM.z2+.5&&b.max.y<AUDITORIUM.height+.5&&b.min.y>-.7;return bedroom||auditorium}function rtShFlags(o,m,on){if(o.isMesh&&m){var std=!!m.isMeshStandardMaterial;o.receiveShadow=!(!on||!std);if(!on||!std||o===floor||m.transparent||m===shadeM||m.opacity<1)o.castShadow=!1;else{_bx.setFromObject(o);o.castShadow=!_bx.isEmpty()&&rtArea(_bx)&&!nearLight(_bx)}}}function rtShadows(on){var hw="hw"===G.rtm,pt=!!G.pt;renderer.shadowMap.enabled=!!on;renderer.shadowMap.autoUpdate=false;BSM.opacity=on?.55:1;SH.list.forEach(function(s){var l=s.l,use=!!on&&(hw||pt||!!s.sw),sd=l.shadow;if(use){var res=pt?s.pt?hw?l===pend?1536:1024:l===pend?1280:640:2048:s.pt?hw&&l===pend?1024:512:hw?1024:512;res=Math.min(res,renderer.capabilities.maxTextureSize/(s.pt?4:1));if(sd.mapSize.x!==res){sd.mapSize.set(res,res);if(sd.map){sd.map.dispose();sd.map=null}}sd.bias=s.b;sd.normalBias=pt?.6*s.nb:s.nb;sd.radius=pt?1.9*s.rad:s.rad;s.pt&&(sd.camera.near=.12);s.house&&(sd.camera.far=32);sd.autoUpdate=!1;s.was=0;s.nextShadow=-Infinity}l.castShadow=use});if(!on)blFree()} function shStep(now,zone){
   var due;
   for(var entry of SH.list){
     var light=entry.l;
     light.shadow.needsUpdate=false;
     if(!light.castShadow||light.intensity<=.01||!!entry.house!==(zone==="auditorium"))continue;
     if(now>=(entry.nextShadow??-Infinity)&&(!due||entry.nextShadow<due.nextShadow))due=entry;
   }
   if(due){
     due.l.shadow.needsUpdate=true;
     due.nextShadow=now+(mobileVideoBudget?800:due.l===pend?180:420);
   }
   renderer.shadowMap.needsUpdate=!!due;
 }
var BLM={ok:1,mats:null,rt:null,mips:[],w:0,h:0,n:0,hdr:!0,chk:0,dark:0,sc:new THREE.Scene,cam:new THREE.OrthographicCamera(-1,1,1,-1,0,1),q:null};var BLV="varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}";var BLD="uniform sampler2D tS;uniform vec2 px;varying vec2 vUv;vec4 T(vec2 o){return texture2D(tS,vUv+o*px);}void main(){vec4 o=T(vec2(0.))*.125+(T(vec2(-2.,2.))+T(vec2(2.,2.))+T(vec2(-2.,-2.))+T(vec2(2.,-2.)))*.03125+(T(vec2(0.,2.))+T(vec2(-2.,0.))+T(vec2(2.,0.))+T(vec2(0.,-2.)))*.0625+(T(vec2(-1.,1.))+T(vec2(1.,1.))+T(vec2(-1.,-1.))+T(vec2(1.,-1.)))*.125;gl_FragColor=o;}";var BLU="uniform sampler2D tS;uniform vec2 px;uniform float wg;varying vec2 vUv;vec3 T(vec2 o){return texture2D(tS,vUv+o*px).rgb;}void main(){vec3 s=T(vec2(0.))*4.+(T(vec2(-1.,0.))+T(vec2(1.,0.))+T(vec2(0.,1.))+T(vec2(0.,-1.)))*2.+T(vec2(-1.,1.))+T(vec2(1.,1.))+T(vec2(-1.,-1.))+T(vec2(1.,-1.));gl_FragColor=vec4(s/16.,wg);}";function blMat(fs,u,add){return new THREE.ShaderMaterial({uniforms:u,vertexShader:BLV,fragmentShader:fs,depthTest:!1,depthWrite:!1,blending:add?THREE.AdditiveBlending:THREE.NoBlending})}function blInit(){var ex=renderer.extensions;if(renderer.capabilities.isWebGL2){BLM.hdr=!(!ex.has("EXT_color_buffer_float")&&!ex.has("EXT_color_buffer_half_float"));BLM.mats={pre:blMat(BLP,{tS:{value:null},px:{value:new THREE.Vector2},thr:{value:.6},knee:{value:.5}}),dn:blMat(BLD,{tS:{value:null},px:{value:new THREE.Vector2}}),up:blMat(BLU,{tS:{value:null},px:{value:new THREE.Vector2},wg:{value:.8}},!0),cp:blMat(BLC,{tS:{value:null},tB:{value:null},tL:{value:null},str:{value:1},lim:{value:0},hd:{value:0}})};BLM.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),BLM.mats.pre);BLM.q.frustumCulled=!1;BLM.sc.add(BLM.q)}else BLM.ok=0}function blFree(){var B=BLM;if(B.rt){B.rt.dispose();B.rt=null}B.mips.forEach(function(r){r.dispose()});B.mips=[];B.w=0}function blSm(){return Math.min(mobileVideoBudget?2:4,renderer.capabilities.maxSamples||4)}function blAlloc(W,Hh,Q){var i,B=BLM,T=B.hdr?THREE.HalfFloatType:THREE.UnsignedByteType,w=W,h=Hh;blFree();B.rt=new THREE.WebGLRenderTarget(W,Hh,{type:T,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:!0,stencilBuffer:!1});B.rt.samples=blSm();for(i=0;i<Q.bln;i++){w=Math.max(4,w>>1);h=Math.max(4,h>>1);B.mips.push(new THREE.WebGLRenderTarget(w,h,{type:T,format:THREE.RGBAFormat,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,depthBuffer:!1,stencilBuffer:!1}))}B.w=W;B.h=Hh;B.n=Q.bln}function blPass(m,tgt){BLM.q.material=m;renderer.setRenderTarget(tgt);renderer.render(BLM.sc,BLM.cam)}function blRender(){var i,j,n,P,D,U,C,s,B=BLM,Q=QQ(),gl=renderer.getContext(),ac=renderer.autoClear;B.mats||blInit();if(!B.ok)return!1;renderer.getDrawingBufferSize(vSz);var W=Math.max(32,Math.round(vSz.x)),Hh=Math.max(32,Math.round(vSz.y));B.rt&&B.w===W&&B.h===Hh&&B.n===Q.bln&&B.rt.samples===blSm()||blAlloc(W,Hh,Q);if(0===B.chk)for(var errors=0;errors<8&&gl.getError()!==gl.NO_ERROR;errors++);renderer.setRenderTarget(B.rt);renderer.render(scene,camera);renderer.autoClear=!1;try{n=B.mips.length;P=B.mats.pre;P.uniforms.tS.value=B.rt.texture;P.uniforms.px.value.set(1/W,1/Hh);P.uniforms.thr.value=B.hdr?Q.bth:Q.bth-.2;P.uniforms.knee.value=Q.bkn;blPass(P,B.mips[0]);for(i=1;i<n;i++){D=B.mats.dn;s=B.mips[i-1];D.uniforms.tS.value=s.texture;D.uniforms.px.value.set(1/s.width,1/s.height);blPass(D,B.mips[i])}for(i=n-2;i>=0;i--){U=B.mats.up;s=B.mips[i+1];U.uniforms.tS.value=s.texture;U.uniforms.px.value.set(1/s.width,1/s.height);U.uniforms.wg.value=Q.bsc;blPass(U,B.mips[i])}C=B.mats.cp;C.uniforms.tS.value=B.rt.texture;C.uniforms.tB.value=B.mips[0].texture;C.uniforms.str.value=Q.bst;C.uniforms.tL.value=B.mips[n-1].texture;C.uniforms.lim.value=G.pt?1:0;C.uniforms.hd.value=G.pt&&hdrK()?1:0;blPass(C,null)}finally{renderer.autoClear=ac}if(B.chk<4){B.chk++;var bad=gl.getError()!==gl.NO_ERROR;if(!bad&&!mobileVideoBudget){var px=new Uint8Array(4),any=0,pts=[[.5,.5],[.3,.6],[.7,.4],[.5,.8],[.2,.3]];for(j=0;j<pts.length;j++){gl.readPixels(Math.floor(W*pts[j][0]),Math.floor(Hh*pts[j][1]),1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);px[0]+px[1]+px[2]>0&&(any=1)}any||B.dark++
;B.dark>=3&&(bad=!0)}if(bad){blFree();B.dark=0;B.chk=0;B.hdr?B.hdr=!1:B.ok=0}}return!0}function rtRender(){if(RTON()&&BLM.ok)try{if(blRender())return}catch(e){BLM.ok=0;try{renderer.autoClear=!0;renderer.setRenderTarget(null)}catch(x){}}renderer.render(scene,camera)}var TVU={tvRefl:{value:null},tvTM:{value:new THREE.Matrix4},tvPx:{value:new THREE.Vector2(1/896,1/504)},tvK:{value:0}};var tvRT=null;function tvHook(sh){for(var k in TVU)sh.uniforms[k]=TVU[k];sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vTP;").replace("#include <begin_vertex>","#include <begin_vertex>\nvTP=(modelMatrix*vec4(transformed,1.)).xyz;")
;sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nuniform sampler2D tvRefl;uniform mat4 tvTM;uniform vec2 tvPx;uniform float tvK;varying vec3 vTP;").replace("#include <tonemapping_fragment>","\nif(tvK>.001){\n vec4 c4=tvTM*vec4(vTP,1.);vec2 u=c4.xy/c4.w;\n vec3 vd=normalize(cameraPosition-vTP);float nv=clamp(vd.x,0.,1.);\n float fr=.11+.89*pow(1.-nv,4.);\n float sm=.82+.18*sin(vTP.y*43.+sin(vTP.z*23.)*2.)*sin(vTP.z*31.+vTP.y*7.);\n float rad=3.2+(1.-sm)*14.;\n vec3 rs=vec3(0.);float ws=0.;\n for(int i=0;i<8;i++){float fi=float(i);float a=fi*2.39996;float rr=sqrt((fi+.5)/8.)*rad;vec2 o=vec2(cos(a),sin(a))*rr*tvPx;float w=1.-.55*rr/rad;\n  vec3 s=texture2D(tvRefl,u+o).rgb;rs+=s*w;ws+=w;}\n rs/=ws;\n vec3 bl=vec3(0.);\n for(int j=0;j<4;j++){float a=float(j)*1.570796;bl+=max(texture2D(tvRefl,u+vec2(cos(a),sin(a))*24.*tvPx).rgb-.5,0.);}\n bl/=4.;\n float ed=min(min(u.x,1.-u.x),min(u.y,1.-u.y));\n gl_FragColor.rgb=gl_FragColor.rgb*(1.-.15*min(tvK,1.))+(rs*1.7+bl*1.3)*fr*smoothstep(0.,.12,ed)*tvK;\n}\n#include <tonemapping_fragment>")}var _sv=new THREE.Vector3,_sd=new THREE.Vector3;function seenAt(x,y,z,maxD,mar){_sv.set(x,y,z).sub(camera.position);if(_sv.length()>maxD)return!1;camera.getWorldDirection(_sd);if(_sv.dot(_sd)<0)return!1;_sv.set(x,y,z).project(camera);return Math.abs(_sv.x)<mar&&Math.abs(_sv.y)<mar}var mA=new THREE.Vector3,mB=new THREE.Vector3,mU=new THREE.Vector3,mPl=new THREE.Plane,mC=new THREE.Vector4,mQ=new THREE.Vector4,mR=new THREE.Matrix4,tvN=new THREE.Vector3(1,0,0),tvQ=new THREE.Vector3(-3.69,1.2,.5);function mirror(rt,n,q,tmOut,hide){var i,cp=camera.position,vis=[];mA.copy(cp).sub(q);mA.addScaledVector(n,-2*mA.dot(n)).add(q);mR.extractRotation(camera.matrixWorld);mB.set(0,0,-1).applyMatrix4(mR).add(cp).sub(q);mB.addScaledVector(n,-2*mB.dot(n)).add(q);mU.set(0,1,0).applyMatrix4(mR);mU.addScaledVector(n,-2*mU.dot(n));vcam.position.copy(mA);vcam.up.copy(mU);vcam.lookAt(mB);vcam.near=camera.near;vcam.far=camera.far;vcam.updateMatrixWorld();vcam.projectionMatrix.copy(camera.projectionMatrix);tmOut.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);mPl.setFromNormalAndCoplanarPoint(n,q);mPl.applyMatrix4(vcam.matrixWorldInverse);mC.set(mPl.normal.x,mPl.normal.y,mPl.normal.z,mPl.constant);var pm=vcam.projectionMatrix.elements;mQ.x=(Math.sign(mC.x)+pm[8])/pm[0];mQ.y=(Math.sign(mC.y)+pm[9])/pm[5];mQ.z=-1;mQ.w=(1+pm[10])/pm[14];mC.multiplyScalar(2/mC.dot(mQ));pm[2]=mC.x;pm[6]=mC.y;pm[10]=mC.z+1-.003;pm[14]=mC.w;var cur=renderer.getRenderTarget();for(i=0;i<hide.length;i++){vis.push(hide[i].visible);hide[i].visible=!1}try{renderer.setRenderTarget(rt);renderer.render(scene,vcam)}finally{renderer.setRenderTarget(cur);for(i=0;i<hide.length;i++)hide[i].visible=vis[i]}}var HDRP=void 0;function hdrCfg(){if(!G.pt)return null;if(void 0===HDRP){HDRP=null;try{if(localStorage.getItem("birthday-hdr-off"))throw 0;var gl=renderer.getContext();if(!(window.WebGL2RenderingContext&&gl instanceof WebGL2RenderingContext)||!BLM.hdr)throw 0;if(!matchMedia("(pointer:coarse)").matches)HDRP={k:"h"};else{var c=document.createElement("canvas"),g=c.getContext("webgl2");if(g&&g.getExtension("EXT_color_buffer_float")){var t=g.createTexture(),f=g.createFramebuffer();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.R11F_G11B10F,4,4,0,g.RGB,g.HALF_FLOAT,null);g.bindFramebuffer(g.FRAMEBUFFER,f);g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,t,0);if(g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE&&!g.getError())HDRP={k:"p"};var l=g.getExtension("WEBGL_lose_context");l&&l.loseContext()}}}catch(e){HDRP=null}}return HDRP}function RTK(){var c=hdrCfg();return c?c.k:"u"}function hdrOpts(){var c=hdrCfg(),o={minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,format:THREE.RGBAFormat};if(c){o.type=THREE.HalfFloatType;"p"===c.k&&(o.format=THREE.RGBAFormat);try{localStorage.setItem("birthday-hdr-try","1");setTimeout(function(){try{localStorage.removeItem("birthday-hdr-try")}catch(e){}},12e3)}catch(e){}}return o}function hdrFix(r){var c=hdrCfg();r.hk=c?c.k:"u";c&&"p"===c.k&&(r.texture.internalFormat="R11F_G11B10F");return r} function mkRT(old,w,h){if(old&&old.width===w&&old.height===h&&old.hk===RTK())return old;old&&old.dispose();return hdrFix(new THREE.WebGLRenderTarget(w,h,hdrOpts()))}
function tvPass(Q,now){
  TVU.tvK.value=0;
  // The powered screen is covered by the projected TV interface.
  if(L.tv||camera.position.x<-3.6||!seenAt(-3.69,1.2,.5,16,1.5))return;
  tvCapture(camera,now,glEl.width,glEl.height,Q,function(){
    tvRT=mkRT(tvRT,Q.tvw,Q.tvh);
    TVU.tvRefl.value=tvRT.texture;
    TVU.tvPx.value.set(1/Q.tvw,1/Q.tvh);
    mirror(tvRT,tvN,tvQ,TVU.tvTM.value,[tvs,tvh]);
  });
  TVU.tvK.value=1;
}

function rtSel(){return'<div class="gp"><div class="lbl">Ray / Path Tracing Mode</div><select class="rsel" data-sel="rtm"'+(RTON()?"":" disabled")+'><option value="sw"'+("sw"===G.rtm?" selected":"")+'>Software (Compatible)</option><option value="hw"'+("hw"===G.rtm?" selected":"")+">Hardware (Higher Quality)</option></select></div>"}function mergeGeos(gs,cs){var i,pc=0,ic=0;gs.forEach(function(g){pc+=g.attributes.position.count;ic+=g.index?g.index.count:g.attributes.position.count});var pos=new Float32Array(3*pc),nor=new Float32Array(3*pc),uv=new Float32Array(2*pc),col=cs?new Float32Array(3*pc):null,idx=new(pc>65535?Uint32Array:Uint16Array)(ic),po=0,io=0;gs.forEach(function(g,gi){var a=g.attributes,n=a.position.count;pos.set(a.position.array,3*po);a.normal&&nor.set(a.normal.array,3*po);a.uv&&uv.set(a.uv.array,2*po);if(col){var c=cs[gi];for(i=0;i<n;i++){col[3*(po+i)]=c.r;col[3*(po+i)+1]=c.g;col[3*(po+i)+2]=c.b}}if(g.index){for(i=0;i<g.index.count;i++)idx[io+i]=g.index.array[i]+po;io+=g.index.count}else{for(i=0;i<n;i++)idx[io+i]=po+i;io+=n}po+=n});var r=new THREE.BufferGeometry;r.setAttribute("position",new THREE.BufferAttribute(pos,3));r.setAttribute("normal",new THREE.BufferAttribute(nor,3));r.setAttribute("uv",new THREE.BufferAttribute(uv,2));col&&r.setAttribute("color",new THREE.BufferAttribute(col,3));r.setIndex(new THREE.BufferAttribute(idx,1));r.computeBoundingSphere();return r}function mergeByMat(list,parent){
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
}function dedupeMats(list){var c={};list.forEach(function(o){var m=o.material;if(!(!m.isMeshStandardMaterial||m.map||m.emissiveMap||m.onBeforeCompile!==THREE.Material.prototype.onBeforeCompile&&m.onBeforeCompile!==rtHook)){var k=[m.color.getHex(),m.roughness,m.metalness,m.side,m.transparent?1:0,m.opacity,m.emissive.getHex(),m.emissiveIntensity,m.flatShading?1:0].join();c[k]?o.material=c[k]:c[k]=m}})}
function warmUp(){renderer.compileAsync(scene,camera).catch(function(){}).then(function(){renderer.render(scene,camera)})}
function optScene(){scene.updateMatrixWorld(!0);var dyn=[pg].concat(home.groups,deviceRooms.roots),cand=[];scene.traverse(function(o){if(o.isMesh&&o.userData.st&&!Array.isArray(o.material)&&!1!==o.material.visible){for(var p=o.parent;p;p=p.parent)if(dyn.indexOf(p)>=0)return;cand.push(o)}});dedupeMats(cand);mergeByMat(cand,scene);home.batches.forEach(function(group){
  var meshes=group.children.filter(function(o){return o.isMesh&&o.userData.st});
  dedupeMats(meshes);mergeByMat(meshes,group);
});
for(var root of [dk,tg,bd]){
  mergeByMat(root.children.filter(function(o){return o.isMesh&&o.userData.st&&!Array.isArray(o.material)}),root);
}
}var DL=[1,.88,.77,.67,.58,.5];function drsApply(){drs.s=DL[drs.lv];renderer.setPixelRatio(gfxPR());resize()}function drsAdapt(raw,now){if(!G.drs||document.hidden){drs.sum=0;drs.n=0}else{drs.sum+=Math.min(raw,.25);if(!(++drs.n<36)){var avg=drs.sum/drs.n,tg=1/(+G.fps||60);drs.sum=0;drs.n=0;if(!(now<drs.hold))if(avg>1.14*tg&&drs.lv<DL.length-1){drs.raised&&now-drs.raised<5e3&&(drs.lt=Math.min(9e4,2*drs.lt));drs.lv++;drs.good=0;drs.lock=now+drs.lt;drs.hold=now+900;drsApply()}else if(avg<1.05*tg){if(++drs.good>=8&&drs.lv>0&&now>drs.lock){drs.lv--;drs.good=0;drs.raised=now;drs.hold=now+900;drsApply()}}else drs.good=0}}}var PRE={low:{q:"low",res:"0.75",an:"2",fps:"0",rt:0,md:0},med:{q:"med",res:"auto",an:"8",fps:"0",rt:0,md:0},high:{q:"high",res:"1.5",an:"16",fps:"0",rt:1,rtm:"sw",pt:0,md:1},ultra:{q:"ultra",res:"2",an:"16",fps:"0",rtm:"hw",pt:0,md:1}};function applyDetail(){var on=!!G.md,Wt=new THREE.Color(1,1,1),seen=new Set;scene.traverse(function(o){var m=o.material;m&&(Array.isArray(m)?m:[m]).forEach(function(mm){if(seen.has(mm)||!mm.isMeshPhysicalMaterial)return;seen.add(mm);var u=mm.userData,s;if(u.fabric){s=on?.55:0;var was=mm.sheen>0;mm.sheen=s;if(s){mm.sheenRoughness=.5;mm.sheenColor.copy(mm.color).lerp(Wt,.5)}was!==s>0&&(mm.needsUpdate=!0)}if(u.coat){var wc=mm.clearcoat>0;mm.clearcoat=on?u.coat:0;mm.clearcoatRoughness=.18;wc!==on&&(mm.needsUpdate=!0)}})})}function applyAniso(){var a=Math.min(+G.an,renderer.capabilities.getMaxAnisotropy());scene.traverse(function(o){var m=o.material;m&&(Array.isArray(m)?m:[m]).forEach(function(mm){["map","emissiveMap"].forEach(function(k){var t=mm[k];if(t&&t.anisotropy!==a){t.anisotropy=a;t.needsUpdate=!0}})})})}function setGfx(k,v){var r=G.res,an=G.an,q=G.q;if("pt"===k&&+v&&!G.rt)return;"q"===k?(Object.assign(G,PRE[v]),0===PRE[v].rt&&(G.pt=0)):G[k]="meter"===k||"drs"===k||"rt"===k||"pt"===k||"md"===k?+v:v;"rt"===k&&!G.rt&&(G.pt=0);if("q"===k||"drs"===k||"res"===k||"rt"===k||"pt"===k||"rtm"===k){drs.lv=0;drs.s=1;drs.good=0;drs.lock=0;drs.hold=performance.now()+1500}try{localStorage.setItem("birthday-gfx5",JSON.stringify(G))}catch(e){}if(G.res!==r||G.q!==q||"drs"===k||"rt"===k||"pt"===k||"rtm"===k){renderer.setPixelRatio(gfxPR());resize()}G.an===an&&G.q===q||applyAniso();"md"!==k&&"q"!==k||applyDetail();if("rt"===k||"pt"===k||"rtm"===k||"q"===k)rtSurfaces(!!RTON());fpsEl.style.display=G.meter?"block":"none"}function seg(k,t,o){
return'<div class="gp"><div class="lbl">'+t+'</div><div class="sg">'+o.map(function(x){return'<button class="'+(String(G[k])===x[0]?"on":"")+'" data-a="g:'+k+":"+x[0]+'">'+x[1]+"</button>"}).join("")+"</div></div>"}var AVx=window.AV||(window.AV={vol:"100",sfx:1,amb:1,spatial:1,hdrb:0,capt:0,hap:1,silent:0,p3:0,lowlat:1,surr:"auto",sr:"48",hrtf:0,plat:"pc"});function segA(k,t,o){return'<div class="gp"><div class="lbl">'+t+'</div><div class="sg">'+o.map(function(x){return'<button class="'+(String(AVx[k])===x[0]?"on":"")+'" data-a="av:'+k+":"+x[0]+'">'+x[1]+"</button>"}).join("")+"</div></div>"}function swA(k,t,s){return sw(AVx[k],"av:"+k+":"+(AVx[k]?0:1),t,s)}function avSet(k,v){AVx[k]=/^(vol|surr|sr)$/.test(k)?v:+v;try{localStorage.setItem("birthday-av2",JSON.stringify(AVx))}catch(e){}if("vol"===k)AU.vol(+v/100);else if("amb"===k)AU.amb(AVx.amb?1:0);else if("hdrb"===k)lamps.forEach(function(o){o.ap(o.cur)});else if(/^(surr|sr|lowlat|silent|p3)$/.test(k))toast("Restart to apply this setting")}function avPage(){var P=AVx.plat,c3;c3="ios"===P?swA("hap","Haptic Feedback","Taptic Engine feedback on supported room taps")+swA("silent","Play Over Silent Switch","Keep sound on when the ringer is muted")+swA("p3","Vivid Colors (Display P3)","Richer colors on iPhone screens"):"and"===P?swA("lowlat","Low-Latency Audio","Faster sound response")+swA("p3","Vivid Colors (Display P3)","Richer colors on wide-gamut screens"):segA("surr","Speaker Layout",[["auto","Auto"],["stereo","Stereo"],["5.1","5.1"],["7.1","7.1"]])+segA("sr","Sample Rate",[["44","44.1 kHz"],["48","48 kHz"],["96","96 kHz"]])+swA("hrtf","Headphone Virtualization","Surround-style 3D sound on headphones");return'<div class="lt"><div class="col">'+segA("vol","Room Volume",[["50","50%"],["80","80%"],["100","100%"]])+swA("sfx","Sound Effects","Room, lamp, drawer and TV sounds")+swA("amb","Ambient Room Sound","Soft night atmosphere outside")+'</div><div class="col">'+swA("spatial","Spatial Audio","3D positioned sound around the room")+swA("hdrb","HDR Highlight Boost","Brighter TV screen on HDR displays")+swA("capt","Captions","Shown on TV videos when available")+'</div><div class="col"><div class="lbl">'+{ios:"iPhone",and:"Android",pc:"PC"}[P]+' Options</div>'+c3+'<div class="lbl" style="font-size:10.5px;line-height:1.45">Some settings apply after restarting.</div></div></div>'}function gfxPage(){return'<div class="lt"><div class="col">'+seg("q","Quality Preset",[["low","Low"],["med","Medium"],["high","High"],["ultra","Ultra"]])+seg("res","Render Scale",[["auto","Auto"],["0.75","75%"],["1","100%"],["1.5","150%"],["2","200%"]])+'<div class="lbl">Render Scale sets the internal resolution. Higher is sharper but heavier on the GPU.</div></div><div class="col">'+seg("an","Texture Sharpness",[["1","Off"],["2","2×"],["8","8×"],["16","16×"]])+seg("fps","Frame Rate Limit",[["0","Max"],["60","60 FPS"],["30","30 FPS"]])+'</div><div class="col">'+sw(G.drs,"g:drs:"+(G.drs?0:1),"Dynamic Resolution","Lowers the Render Scale automatically to keep the frame rate stable")+sw(G.meter,"g:meter:"+(G.meter?0:1),"FPS Counter","Shows frames per second on screen")+sw(G.md,"g:md:"+(G.md?0:1),"Material Detail","Fabric sheen and polished clearcoat on furniture and floors")+sw(G.rt,"g:rt:"+(G.rt?0:1),"Ray Tracing","Real-time reflections, shadows and ambient occlusion")+sw(G.pt,"g:pt:"+(G.pt?0:1),"Path Tracing",G.rt?"Realistic light bounce, soft shadows and light shafts":"Requires Ray Tracing. Turn it on first",!G.rt)+'<div class="lbl" style="font-size:10.5px;line-height:1.45">Path Tracing simulates how light and reflections bounces off the room in real time. Path tracing is heavy, Recommend only for PC’s with:<ul style="margin:4px 0 0 16px;padding:0;list-style:disc"><li>NVIDIA GeForce RTX 40 Series or higher</li><li>AMD RADEON RX 7000 Series or higher</li></ul></div>'+rtSel()+'</div></div>'}function greet(d){var h=d.getHours();return h<12?"Good morning":h<18?"Good afternoon":"Good evening"}function hubDashboard(d) {
  var weather = hubWeather;
  var scenes = [["morn","Good morning","Warm lights"],["movie","Movie night","Dim lights · TV on"],["bed","Bedtime","Quiet lighting"]];
  var sceneButtons = scenes.map(function(item) {
    return '<button type="button" data-a="scene:'+item[0]+'"><b>'+item[1]+'</b><small>'+item[2]+'</small></button>';
  }).join("");
  return '<div class="hub-home"><header class="hub-heading"><div><div id="hub-date">'+hubDate(d)+'</div><div id="ebig">'+hubTime(d)+'</div></div><div class="hub-greeting"><span class="hub-profile" aria-hidden="true">Z</span><div><span id="hub-greeting">'+greet(d)+'</span><small>Zaina</small></div></div></header>'+
    '<div class="hub-widgets"><section class="hub-widget hub-weather" aria-label="Weather"><h2>Bellerose</h2><div class="hub-temperature">'+(weather?.icon || IX.cloud)+'<strong>'+(weather ? weather.temp+'°' : '—')+'</strong></div><div>'+(weather?.label || 'Weather unavailable')+'</div><small>'+(weather ? 'H '+weather.high+'° · L '+weather.low+'° · Celsius' : 'New York')+'</small></section>'+
    '<section class="hub-widget hub-scenes" aria-label="Scenes"><h2>Scenes</h2>'+sceneButtons+'</section>'+
    '<section class="hub-widget hub-devices" aria-label="Home controls"><h2>Home</h2><div class="hub-controls">'+
    tile("room",IX.bulb,"Ceiling",L.room,!!G.pt)+tile("desk",IX.bulb,"Desk lamp",L.desk)+tile("tv",IX.tv,"TV",L.tv)+
    '</div></section></div></div>';
}
function render(){if(echoOpen){var d=new Date,h="";h="home"===ePage?hubDashboard(d):"lights"===ePage?'<div class="lt"><div class="col">'+sw(L.room,"room","Ceiling light",G.pt?"Locked while Path Tracing is on":"",!!G.pt)+sw(L.desk,"desk","Desk lamp")+sw(L.bed,"bed","Bedside lamp")+'</div><div class="col">'+SN.map(function(n,i){return sw(L.strip[i],"strip:"+i,"Strip",n)}).join("")+'</div><div class="col"><div class="lbl">Brightness</div><input id="ebri" type="range" min="10" max="100" value="'+Math.round(100*L.bri)+'"><div class="lbl">Strip colour</div><div class="sws">'+COLS.map(function(c){return'<button class="cs'+(L.col===c[0]?" on":"")+'" data-a="col:'+c[0]+'" style="background:'+c[2]+'"><span>'+c[1]+"</span></button>"}).join("")+"</div></div></div>":"dev"===ePage?'<div class="dv">'+card("tv",IX.tv,"Bedroom TV",L.tv?"On":"Standby",L.tv?"Turn off":"Turn on")+card("spk",IX.spk,"Desk speaker",L.spk?"On · ready for audio":"Off",L.spk?"Turn off":"Turn on")+"</div>":"gfx"===ePage?gfxPage():"av"===ePage?avPage():'<div class="sc">'+[["movie",IX.film,"Movie night"],["bed",IX.bed,"Bedtime"],["party",IX.party,"Party"],["morn",IX.sun,"Good morning"],["off",IX.moon,"All off"]].map(function(s){return'<button class="tl" data-a="scene:'+s[0]+'"><em>'+s[1]+"</em><b>"+s[2]+"</b></button>"}).join("")+"</div>";epg.classList.remove("pg");if(epg.dataset.p===ePage&&epg.firstChild){var tmp=document.createElement("div");tmp.innerHTML=h;morph(epg.firstChild,tmp.firstChild)}else{epg.innerHTML=h;epg.dataset.p=ePage;epg.offsetWidth;epg.classList.add("pg")}enav.firstChild||(enav.innerHTML='<i id="npill"></i>'+NAV.map(function(n){return'<button data-a="nav:'+n[0]+'">'+n[1]+"</button>"}).join(""));var ni=0;[].forEach.call(enav.querySelectorAll("button"),function(b,j){var on=NAV[j][0]===ePage;b.classList.toggle("on",on);on&&(ni=j)});$("#npill").style.transform="translateX("+100*ni+"%)";tick1()}}function morph(a,b){if(a.nodeType===b.nodeType&&a.nodeName===b.nodeName)if(3!==a.nodeType){var i,t;for(i=a.attributes.length-1;i>=0;i--){t=a.attributes[i].name;b.hasAttribute(t)||a.removeAttribute(t)}
for(i=0;i<b.attributes.length;i++){t=b.attributes[i];a.getAttribute(t.name)!==t.value&&a.setAttribute(t.name,t.value)}if(a.childNodes.length===b.childNodes.length)for(i=0;i<b.childNodes.length;i++)morph(a.childNodes[i],b.childNodes[i]);else a.innerHTML=b.innerHTML}else a.nodeValue!==b.nodeValue&&(a.nodeValue=b.nodeValue);else a.replaceWith(b)}function tick1(){if(document.hidden)return;if(hubIdle)hubSync();if(echoOpen){var d=new Date,t=pad(d.getHours())+":"+pad(d.getMinutes());$("#eclk").textContent=t;var b=$("#ebig");if(b){b.textContent=hubTime(d);$("#hub-date").textContent=hubDate(d);$("#hub-greeting").textContent=greet(d)}}}setInterval(tick1,1e3);function refresh(){render()}eEl.addEventListener("click",function(e){var b=e.target.closest("[data-a]");if(b){var a=b.getAttribute("data-a").split(":"),k=a[0],v=a[1];AU.click();if("nav"===k)ePage=v;else if("strip"===k)if("all"===v){var on=L.strip.some(function(x){return x})?0:1;L.strip=[on,on,on,on]}else L.strip[+v]^=1;else"col"===k?L.col=v:"g"===k?setGfx(v,a[2]):"av"===k?avSet(v,a[2]):"scene"===k?function(){var r=L.room;Sc[v]();G.pt&&(L.room=r)}():null!=L[k]&&(L[k]=L[k]?0:1);render();if("nav"!==k){var el=epg.querySelector('[data-a="'+b.getAttribute("data-a")+'"]');if(el){el.classList.remove("bmp");el.offsetWidth;el.classList.add("bmp")}}}});eEl.addEventListener("input",function(e){"ebri"===e.target.id&&(L.bri=e.target.value/100)});eEl.addEventListener("change",function(e){var t=e.target;if(t.getAttribute&&"rtm"===t.getAttribute("data-sel")){AU.click();setGfx("rtm",t.value);render()}});function hubPose(){var n=new THREE.Vector3(0,0,1).applyQuaternion(ep.getWorldQuaternion(new THREE.Quaternion)),fz=.42,w=innerWidth,h=LVH(),px=w<h?Math.min(.92*h,1.46*w):Math.min(.92*w,1.44*h),d=.307*h/(2*Math.tan(fovBase*fz*Math.PI/360)*px),p=ep.getWorldPosition(new THREE.Vector3).addScaledVector(n,d);return{x:p.x,y:p.y,z:p.z,yaw:Math.atan2(n.x,n.z),pitch:-Math.asin(n.y),rz:w<h?Math.PI/2:0,fz:fz}}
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
function closeEcho(){if(echoOpen&&!tw){AU.click();var s=echoSave;hubBack();goTo({x:s.x,y:s.y,z:s.z,yaw:s.yaw,pitch:s.pitch,rz:0,fz:1},1100,function(){eEl.classList.remove("on","bk");var b=$("#ebig");b&&(b.style.transition=b.style.transform=b.style.transformOrigin="");echoOpen=!1;awake=!0;pvx=pvz=0})}}$("#eexit").onclick=closeEcho;eEl.addEventListener("click",function(e){e.target===eEl&&closeEcho()});addEventListener("keydown",function(event){if(event.key==="Escape"&&eEl.classList.contains("on"))closeEcho()});function resize(){var w=innerWidth,h=LVH(),a=w/h;renderer.setSize(w,h,!1);camera.aspect=a;fovBase=a<1?Math.min(104,2*Math.atan(Math.tan(.7)/a)*180/Math.PI):70;setFov();sizeLids();sitting&&"chair"===sitting.k&&!tw&&(chairFit(sitting),goTo({x:sitting.x,y:sitting.y,z:sitting.z,yaw:sitting.yaw,pitch:sitting.pitch},500))}addEventListener("resize",resize);addEventListener("resize",function(){echoOpen&&goTo(hubPose(),300)});var pres=null,presTried=!1;async function ensureOut(){var m=KittyBridge.settings.mode;if(m>0&&!pres&&!presTried){presTried=!0;pres=await KittyBridge.presenter(glEl,hdrEl,m)}if(pres){pres.setMode(m);hdrEl.style.display=m>0?"block":"none"}}addEventListener("keydown",function(e){e.target&&/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||(keys[e.code]=!0)});addEventListener("keyup",function(e){delete keys[e.code]});addEventListener("blur",function(){keys={}});var acceptedHapticTap=false;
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
  }})});var last=performance.now(),popTick=0;function surface(){
  var p=camera.position,zone=houseZone(p.x,p.z);
  if(zone==="grounds")return "gravel";
  return zone==="L1"&&Math.hypot(p.x,p.z-.3)<1.4?"rug":zone==="foyer"?"tile":"wood";
}var mobileVideoBudget=isMobileScreen(navigator),roomDrawDue=createRoomDrawGate();
function tick(now){if(+G.fps&&now-last<1e3/+G.fps-3)requestAnimationFrame(tick);else{
var videoBudget=mobileVideoBudget&&(hasPhoneVideo()||tv.hasVideo());
var drawRoom=roomDrawDue(now,videoBudget)&&!window.WINFULL&&!(window.PHVID&&PHN.held&&PHN.mx);
if(G.meter){if(drawRoom)fpsN++;if(now-fpsT>500){fpsEl.textContent=Math.round(1e3*fpsN/(now-fpsT))+" FPS";fpsN=0;fpsT=now}}var rawDt=(now-last)/1e3,dt=Math.min(rawDt,.05),spd=0;last=now;document.pointerLockElement===stage&&(!(awake||sitting)||echoOpen||window.PhoneIntro&&PhoneIntro.active&&PhoneIntro.active())&&document.exitPointerLock();if(tw)twStep(now);else if(awake){var f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0),s=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),yr=0;if(drag){var dx=(drag.x-drag.x0)/(.22*innerWidth),dy=(drag.y-drag.y0)/(.18*LVH());dx=Math.abs(dx)<.1?0:Math.max(-1,Math.min(1,dx))
;dy=Math.abs(dy)<.1?0:Math.max(-1,Math.min(1,dy));yr=1.6*-dx;yaw+=yr*dt;f-=dy}if(mdx||mdy){yaw-=.0022*mdx;pitch=Math.max(-1.35,Math.min(1.35,pitch-.0022*mdy));yr=Math.max(-1,Math.min(1,-.03*mdx));mdx=mdy=0}f=Math.max(-1,Math.min(1,f));var sin=Math.sin(yaw),cos=Math.cos(yaw),kk=Math.min(1,dt*(f||s?7:5));pvx+=(2*(-sin*f+cos*s)-pvx)*kk;pvz+=(2*(-cos*f-sin*s)-pvz)*kk;var oldX=camera.position.x,oldZ=camera.position.z,ox=oldX+pvx*dt,oz=oldZ+pvz*dt;camera.position.x=ox;camera.position.z=oz;collide(camera.position,oldX,oldZ);Math.abs(camera.position.x-ox)>1e-4&&(pvx*=.3);Math.abs(camera.position.z-oz)>1e-4&&(pvz*=.3);spd=Math.hypot(pvx,pvz);headBob+=dt*spd*4.5;camera.position.y=EYE+floorHeight(camera.position.x,camera.position.z)+.028*Math.sin(headBob)*Math.min(1,spd/1.5)+.005*Math.sin(.0013*now);roll+=(.018*yr-roll)*Math.min(1,6*dt);var phs=Math.floor(headBob/Math.PI);if(spd>.5&&phs!==lastPh){lastPh=phs;side=-side;var cr=Math.cos(yaw),sr=-Math.sin(yaw);AU.step(surface(),{x:camera.position.x+.2*cr*side,y:camera.position.y-EYE+.03,z:camera.position.z+.2*sr*side},Math.min(1.2,.5+spd/2.5))}}else if(sitting&&!echoOpen&&(drag||mdx||mdy)){if(drag){yaw-=(drag.x-drag.x0)/innerWidth*dt*3;pitch-=(drag.y-drag.y0)/LVH()*dt*2.2}else{yaw-=.0022*mdx;pitch-=.0022*mdy;mdx=mdy=0}yaw=Math.max(sitting.yaw-1.3,Math.min(sitting.yaw+1.3,yaw));pitch=Math.max(-.9,Math.min(.7,pitch))}awake||echoOpen||(roll+=(0-roll)*Math.min(1,6*dt));home.step(camera.position,dt);
for(var lm of lamps){lm.cur+=(lm.t()-lm.cur)*Math.min(1,6*dt);lm.ap(lm.cur)}
stripStep(dt);
var zone=houseZone(camera.position.x,camera.position.z);
if(!tw&&!sitting&&!echoOpen&&!PHN.held&&!cupBusy&&deviceRooms.anchor(zone)){
  for(var popup of pops)if(popup.o.userData.roomDevice)popup.bx.setFromObject(popup.o);
}
var day=daySample(now);

spk&&spk.el&&null!=L.spk&&(spk.el.volume=L.spk?1:0);if(zone==="L1")stepPhysics(dt);if(deviceRooms.isBedroom(zone))updScreens(now);camera.rotation.y=yaw;camera.rotation.x=pitch+.004*Math.sin(2*headBob)*Math.min(1,spd/1.5);camera.rotation.z=roll;AU.listen(camera.position.x,camera.position.y,camera.position.z,yaw,pitch);AU.env(zone==="grounds",dt);echoOpen&&AU.keep();camera.updateMatrixWorld();1&popTick++||showPops();nbStep();window.PHN&&PHN.step();window.DRW&&DRW.step();window.LAPF&&window.LAPF();hubStep();
if(videoBudget){drs.sum=0;drs.n=0}
if(drawRoom){updateFrustum();if(!videoBudget)drsAdapt(rawDt,now);rtFrame();
scene.background.copy(day.sky);
scene.fog.color.copy(day.sky);

var bedroomPasses=home.view(camera,zone,day),auditoriumPasses=zone==="auditorium";
renderer.shadowMap.needsUpdate=false;

if(auditoriumPasses){
  rtPasses(now,zone,spd>.5)
}else if(bedroomPasses){
  home.hideFromBedroomCaptures();
  try{rtPasses(now,zone,spd>.5)}finally{home.restoreView()}
}else{
  RTU.rtReflOn.value=0;TVU.tvK.value=0;rtProbeZone="";ptStep(null);
}
rtRender();if(!videoBudget)PHN.post();if(pres&&KittyBridge.settings.mode>0){try{pres.draw()}catch(e){pres.ok=!1}if(!pres.ok){pres.dispose();pres=null;hdrEl.style.display="none"}}}tvStep(now);requestAnimationFrame(tick)}}var spk={el:null,play:function(url,loop){spk.stop();var el=new Audio;el.src=url;el.loop=!1!==loop;spk.el=el;el.play().catch(function(){})},stop:function(){if(spk.el){spk.el.pause();spk.el=null}}};var S=window.Room={rooms:{ids:ROOM_IDS,current:function(){return houseZone(camera.position.x,camera.position.z)},inspect:home.inspectRoom},state:L,screens:SCR,speaker:spk,scenes:Sc,onComputer:null,refresh:refresh};
function ico(p,f){return'<svg viewBox="0 0 24 24" width="20" height="20" fill="'+(f?"currentColor":"none")+'" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+"</svg>"}
var deviceRooms=mountDeviceRooms({desk:dk,tv:tg,hub:bd,phone:PHN.root,phoneRest:PHN.rp});
for(var deviceRoot of deviceRooms.roots)deviceRoot.traverse(function(o){if(o.userData.f)o.userData.roomDevice=true});
var tvGainAt = 0, tvSource=new THREE.Vector3();
var tv = createTVOS($("#tvl"), tvs, { powerOn: function() { if (!L.tv) tog("tv"); }, scene: scene });
function tvStep(now) {
  var p=camera.position, zone=houseZone(p.x,p.z), inRoom=zone===deviceRooms.active;
  var idle=!PHN.held&&!echoOpen&&!window.WINFULL;
  tvs.getWorldPosition(tvSource);
  var dx=tvSource.x-p.x,dz=tvSource.z-p.z,dy=tvSource.y-p.y;
  tv.update(camera,!!L.tv,inRoom&&idle,document.pointerLockElement!==stage,Math.hypot(dx,dz)<3.4);
  if(now-tvGainAt<60)return;
  tvGainAt=now;
  var face=(-Math.sin(yaw)*dx-Math.cos(yaw)*dz)/(Math.hypot(dx,dz)||1);
  var range=Math.max(.6,Math.hypot(dx,dy,dz));
  var muffled=zone==="hall"&&deviceRooms.active==="L1"?.18:0;
  tv.setVolume(.8*Math.min(1,1.4/range)*(.78+.22*face)*(inRoom?1:muffled));
}
window.TVC = tv;
var black=$("#black"),hint=$("#hint");var lc=$("#lids"),lx=lc.getContext("2d"),LD=Math.min(devicePixelRatio||1,1.5),lastO=0,lashes=[];for(var j=0;j<54;j++)lashes.push({u:.92*(2*Math.random()-1),l:.5+.9*Math.random(),a:.8*(Math.random()-.5),top:j<34});var seq=[[0,0,16],[450,0,15],[750,.06,13],[1e3,0,13],[1350,.17,10],[1600,.05,10],[1950,.42,6],[2250,.26,6],[2750,.8,2],[3150,1.05,0]]
;function drawLids(o,t){lastO=o;var w=lc.width,h=lc.height;lx.globalCompositeOperation="source-over";lx.shadowBlur=0;lx.clearRect(0,0,w,h);if(!(o>=1)){var gl=Math.min(1,3*o);lx.fillStyle="rgb("+Math.round(12+40*gl)+","+Math.round(2+5*gl)+",3)";lx.fillRect(0,0,w,h);var k,u,x,cx=w/2,cy=.5*h,W=1.3*w,et=.68*h*o,eb=.68*h*o,N=40;lx.globalCompositeOperation="destination-out";lx.shadowColor="#000";lx.shadowBlur=(10+34*Math.max(0,1-o))*LD;lx.fillStyle="#000";lx.beginPath();for(k=0;k<=N;k++){u=2*k/N-1;x=cx+u*W;k?lx.lineTo(x,cy-et*(1-u*u)):lx.moveTo(x,cy-et*(1-u*u))}for(k=N;k>=0;k--){u=2*k/N-1;lx.lineTo(cx+u*W,cy+eb*(1-u*u))}lx.closePath();lx.fill();lx.globalCompositeOperation="source-over";lx.shadowBlur=0;var la=Math.max(0,Math.min(1,2.4*(.95-o)));if(la>0&&o>.01){lx.strokeStyle="rgba(6,1,1,"+.9*la+")";lx.lineWidth=1.6*LD;lx.shadowColor="#000";lx.shadowBlur=3*LD;lx.lineCap="round";for(k=0;k<lashes.length;k++){var La=lashes[k],lu=.6*La.u,e=1-lu*lu,px=cx+lu*W,len=La.l*h*.045*(1+.18*Math.sin(.02*t+2*k))*Math.min(1,4*o),ey=La.top?cy-et*e:cy+eb*e,dir=La.top?1:-1;lx.beginPath();lx.moveTo(px,ey);lx.quadraticCurveTo(px+La.a*len*.6,ey+dir*len*.6,px+La.a*len,ey+dir*len);lx.stroke()}lx.shadowBlur=0}var va=Math.max(0,Math.min(.55,.9*(1-o)));if(va>0){var vg=lx.createRadialGradient(cx,cy,.18*h,cx,cy,.75*h);vg.addColorStop(0,"rgba(0,0,0,0)");vg.addColorStop(1,"rgba(0,0,0,"+va+")");lx.fillStyle=vg;lx.fillRect(0,0,w,h)}}}function setLid(o){drawLids(o,performance.now())}function sizeLids(){if(lc){lc.width=Math.round(innerWidth*LD);lc.height=Math.round(LVH()*LD);drawLids(lastO,performance.now())}}resize();function wake(){var reduce=matchMedia("(prefers-reduced-motion:reduce)").matches;lc.style.display="";awake=!1;sitting=null;yaw=.2;pitch=1.22;roll=0;pvx=pvz=0;fz=1;setFov();camera.position.set(3.2,.88,3.45);setLid(0);stage.style.filter="blur(16px) brightness(.5)";var t0=performance.now();AU.breath();!function step(now){var t=now-t0,i=0;reduce&&(t=seq[seq.length-1][0]);for(;i<seq.length-2&&t>seq[i+1][0];)i++;var a=seq[i],b=seq[i+1],k=Math.max(0,Math.min(1,(t-a[0])/(b[0]-a[0])));k=k*k*(3-2*k);var o=a[1]+(b[1]-a[1])*k,bl=a[2]+(b[2]-a[2])*k;t>600&&t<2e3&&o>0&&(o+=.03*(Math.random()-.5));var br=.5+.5*Math.min(1,t/3e3);setLid(Math.max(0,o));stage.style.filter=bl>.2||br<.99?"blur("+bl.toFixed(1)+"px) brightness("+br.toFixed(2)+")":"none";camera.position.y=.88+.012*Math.sin(.0016*now);if(t<seq[seq.length-1][0])requestAnimationFrame(step);else{stage.style.filter="none";sitUp()}}(performance.now())}function sitUp(){AU.rustle(cpos(.6),5);AU.creak({x:3.1,y:.6,z:3.1});goS({x:3.1,y:1.2,z:3.4,pitch:.02,yaw:.2},function(){setTimeout(function(){goS({yaw:1.25,pitch:-.2},function(){setTimeout(getUp,250)})},250)})}function getUp(){var bp={x:3.1,y:.8,z:3.1};goTo({pitch:.6,yaw:0},1300,function(){goTo({pitch:.28,y:.95,x:3.15,yaw:-.15},2300,function(){AU.creak(bp);goTo({x:3.1,y:1.32,z:3.2,pitch:.02,yaw:.5},1700,function(){AU.creak({x:3,y:.6,z:2.8});goTo({x:2.85,y:1.08,z:2.7,yaw:1.35,pitch:-.12},1300,function(){var n=0,iv=setInterval(function(){AU.step("wood",{x:2.4,y:.03,z:2.5},.9);++n>2&&clearInterval(iv)},420);goTo({x:2.05,y:EYE,z:2.35,yaw:1.15,pitch:0},1500,function(){awake=!0;pvx=pvz=0;lastPh=Math.floor(headBob/Math.PI);hint.textContent=mlOk?"WASD or arrows to move. Click to look. Esc frees the cursor for the TV.":"Drag to walk. Tap things nearby.";hint.style.opacity=1;setTimeout(function(){hint.style.opacity=0},5200)})})})})})}optScene();
renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=.91;
rtSurfaces(!!RTON());buildPops();applyAniso();applyDetail();fpsEl.style.display=G.meter?"block":"none";warmUp();requestAnimationFrame(tick);var RES=null,svT=0;function saveRoom(){if(awake&&!sitting&&!echoOpen)try{var o=JSON.parse(localStorage.getItem("birthday-save1"));if(!o||1!==o.v)return;o.room={L:JSON.parse(JSON.stringify(L)),x:camera.position.x,z:camera.position.z,floor:floorHeight(camera.position.x,camera.position.z),yaw:yaw};localStorage.setItem("birthday-save1",JSON.stringify(o))}catch(e){}}function startSaver(){if(!svT){svT=setInterval(function(){document.hidden||saveRoom()},2500);addEventListener("pagehide",saveRoom);document.addEventListener("visibilitychange",function(){document.hidden&&saveRoom()})}}function resumeRoom(r){
  if(r.L){
    for(var k in L)if(k!=="strip"&&r.L[k]!=null)L[k]=r.L[k];
    if(Array.isArray(r.L.strip)&&r.L.strip.length===4)L.strip=r.L.strip;
    if(r.L.passageOpen==null)L.passageOpen=+!!r.L.interiorDoors?.[0];
  }
  yaw=+r.yaw||0;pitch=0;roll=0;pvx=pvz=0;fz=1;setFov()
;var rx=isFinite(+r.x)?+r.x:2.05,rz=isFinite(+r.z)?+r.z:2.35;if(!Number.isFinite(r.floor)&&!(Math.abs(rx)<3.7&&Math.abs(rz)<3.7)){rx=2.05;rz=2.35}camera.position.set(rx,EYE+floorHeight(rx,rz,Number(r.floor)||0),rz);setLid(1.05);lc.style.display="none";stage.style.filter="none";stage.style.transition="none";black.style.opacity=0;sitting=null;tw=null;awake=!0;lastPh=Math.floor(headBob/Math.PI);try{refresh()}catch(e){}hint.textContent=mlOk?"WASD or arrows to move. Click to look. Esc frees the cursor for the TV.":"Welcome back.";hint.style.opacity=1;setTimeout(function(){hint.style.opacity=0},3500)}return{start:async function(state){if(state){KittyBridge.sync(state);state.st&&state.st.a&&AU.setFmt(state.st.a.k)}RES=state&&state.resume?state.resume:state&&state.resumeOnly?{x:2.05,z:2.35,yaw:1.15}:null;startSaver();awake=!1;setLid(0);AU.init();AU.amb(1);black.style.transition="none";black.style.opacity=1;black.offsetWidth;black.style.transition="";await Promise.all([ensureOut(),new Promise(function(r){setTimeout(r,1400)})]);black.style.opacity=0;if(state&&state.onWake)try{state.onWake(1100)}catch(e){}if(RES)try{resumeRoom(RES)}catch(e){lc.style.display="none";stage.style.filter="none";awake=!0}else wake()}}}}();
