import * as THREE from "three";
import {Batch,boxG,cylG,rboxG,type V3} from "../auditorium/prop";
import {paint,rng,woodSurface} from "../auditorium/tex";
import {sharedSwitch} from "../../party-state";
import {isMobileScreen} from "../../video-render";
import {housePower} from "./power";
import {circuitGlow,type Kit,type Interact,type Seating} from "./kit";
import {hingedDoor} from "./architecture";
import {rainExposedGlass,rainGlassPane} from "./glass-rain";
import {bakeFixture,bakeLineEmitter} from "./light-fixtures";
import {createContactShadows} from "./contact-shadows";
import {waterSurface} from "./water-surface";
import {SPA as B,SPA_ENTRY as E,SPA_SAUNA as S,SPA_STEAM as T,SPA_SEATS,SPA_LIGHTS,inSpa,spaWallSpans,spaSteamBudget,spaSteamPuff} from "./spa-layout.ts";
import type {Point} from "./layout";
export function buildSpa(outside:THREE.Group,outer:Kit,interact:Interact,sit?:(spot:Seating)=>void){
 const root=new THREE.Group();root.name="South campus luxury spa";outside.add(root);
 const batch=new Batch(),m=outer.materials,block=outer.block,shadow=createContactShadows(batch);
 const box=(w:number,h:number,d:number,p:V3,mat:THREE.Material,r=0)=>batch.add(r?rboxG(w,h,d,r):boxG(w,h,d),mat,p);
 const kit={...outer,batch,box};
 const mobile=isMobileScreen(navigator),budget=spaSteamBudget(mobile);
 const surface=(color:number,roughness:number,metalness=0)=>new THREE.MeshPhysicalMaterial({color,roughness,metalness,
  envMap:m.hardware.envMap,envMapIntensity:.55,userData:{estateReflection:"finish",weatherSheltered:true}});
 const ash=surface(0xb88a59,.66),grain=woodSurface();ash.map=grain.color;ash.roughnessMap=grain.linear;ash.bumpMap=mobile?null:grain.linear;ash.bumpScale=.002;
 const ebony=surface(0x39312c,.63),basalt=surface(0x4c514c,.75),bronze=surface(0x846245,.39,.76),stone=surface(0x8d9d9a,.64);
 const colorMap=(linear:boolean)=>paint(128,128,(c,w,h)=>{
  const random=rng(91),img=c.createImageData(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const i=4*(y*w+x),joint=x<2||y<2,edge=x<4||y<4||x>w-3||y>h-3;
   const noise=(random()-.5)*13,swirl=Math.sin(x*.073+Math.sin(y*.042)*2.3)*3;
   const v=linear?(joint?89:edge?155:184+noise):(joint?65:edge?148:179+noise+swirl);
   img.data[i]=v;img.data[i+1]=linear?v:v+3;img.data[i+2]=linear?v:v+1;img.data[i+3]=255;
  }c.putImageData(img,0,0);
 },!linear);
 stone.map=colorMap(false);stone.roughnessMap=colorMap(true);for(const map of [stone.map,stone.roughnessMap])map.wrapS=map.wrapT=THREE.RepeatWrapping;
 stone.bumpMap=mobile?null:stone.roughnessMap;stone.bumpScale=.0028;stone.userData.estateReflection="floor";
 function tile(w:number,h:number,p:V3,rot:V3,mat=stone,size=.55){
  const g=new THREE.PlaneGeometry(w,h),uv=g.getAttribute("uv");
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/size,uv.getY(i)*h/size);
  batch.add(g,mat,p,rot);g.dispose();
 }
 const inside=(p:Point)=>p.y>.4&&p.y<2.5&&inSpa(B,p.x,p.z,-.02);
 const width=B.x2-B.x1,depth=B.z2-B.z1;
 box(width,.075,depth,[B.x,-.018,B.z],basalt,.038);
 tile(width-.06,depth-.06,[B.x,.021,B.z],[-Math.PI/2,0,0]);
 box(E.path.width,.038,E.path.depth,[E.path.x,-.005,E.path.z],stone,.015);
 // Roof, parapet and real upper metal drip reveal.
 box(width+.18,.24,depth+.18,[B.x,3.64,B.z],basalt,.03);
 box(width+.23,.075,depth+.23,[B.x,3.79,B.z],bronze,.018);
 box(width-.16,.075,depth-.16,[B.x,3.49,B.z],ebony);
 const wall=(axis:"x"|"z",at:number,from:number,to:number,mat:THREE.Material,h=3.53)=>{
  const along=axis==="x",mid=(from+to)/2,span=to-from;
  box(along?span:.23,h,along?.23:span,[along?mid:at,h/2,along?at:mid],mat);
  block(along?mid:at,along?at:mid,along?span:.23,along?.23:span,0,h);
 };
 wall("x",B.z1,B.x1,B.x2,basalt);
 wall("z",B.x1,B.z1,B.z2,basalt);wall("z",B.x2,B.z1,B.z2,basalt);
 for(const a of spaWallSpans(B.x1,B.x2,E.x,E.width)){
  // South-facing privacy glazing in inset bronze frames. All glass uses
  // the estate local probe and native outdoor rain shader.
  const w=a.to-a.from,x=(a.to+a.from)/2;
  box(w,.72,.23,[x,.36,B.z2],basalt);box(w,.43,.23,[x,3.32,B.z2],ebony);
  const count=Math.ceil(w/1.35),d=w/count;
  for(let i=0;i<count;i++){
   const px=a.from+(i+.5)*d,g=rainGlassPane(d-.06,2.38,px);
   batch.add(g,rainExposedGlass(m.privacyGlass),[px,1.91,B.z2]);g.dispose();
   box(.067,2.44,.13,[a.from+i*d+.035,1.91,B.z2],bronze,.007);
  }
  box(.067,2.44,.13,[a.to-.035,1.91,B.z2],bronze,.007);
  for(const y of [.73,3.10])box(w,.065,.15,[x,y,B.z2],bronze,.007);
  block(x,B.z2,w,.23,0,3.55);
 }
 function lintel(x:number,z:number,w:number,mat:THREE.Material){box(w, .77,.23,[x,3.145,z],mat);}
 lintel(E.x,E.z,E.width,ebony);
 const doors=[hingedDoor(root,kit,interact,"x",E.z,E.x,E.width,0,"Spa entrance",1,false,true)];
 const textMat=(title:string,sub:string,w=512)=>new THREE.MeshBasicMaterial({map:paint(w,128,(c,x,y)=>{
  c.fillStyle="#282e2b";c.fillRect(0,0,x,y);c.strokeStyle="#a98e67";c.lineWidth=2;c.strokeRect(4,4,x-8,y-8);
  c.fillStyle="#ede5d3";c.font="500 31px Georgia";c.textAlign="center";c.fillText(title,x/2,53,x-18);
  c.font="500 15px system-ui";c.fillStyle="#d3b692";c.fillText(sub,x/2,87,x-20);
 })});
 const sign=(title:string,sub:string,x:number,z:number,w:number)=>{box(w,.34,.05,[x,3.1,z],bronze,.012);batch.add(new THREE.PlaneGeometry(w-.04,.30),textMat(title,sub),[x,3.10,z+.029]);};
 sign("THERMAL SPA","SAUNA · STEAM · REST",E.x,E.z+.14,2.56);
 // Two thermally separated cabins. A privacy door for the steam room
 // and clear tempered sauna door use native synchronized hinge logic.
 wall("z",-11,B.z1,52.05,ebony);
 for(const room of [S,T]){
  const sauna=room===S;
  for(const a of spaWallSpans(sauna?B.x1:-11,sauna?-11:B.x2,room.doorX,1.45))wall("x",52.05,a.from,a.to,sauna?ash:basalt);
  lintel(room.doorX,52.05,1.45,ebony);
  doors.push(hingedDoor(root,kit,interact,"x",52.05,room.doorX,1.45,0,sauna?"Sauna door":"Steam room door",1,!sauna));
  for(const x of [room.doorX-.753,room.doorX+.753])box(.065,2.78,.16,[x,1.39,52.05],bronze,.009);
  sign(sauna?"FINNISH SAUNA":"EUCALYPTUS STEAM",sauna?"DRY HEAT · 80°C":"HUMIDITY · 45°C",room.doorX,52.19,2.22);
 }
 // Deep wooden tongues and grooves, real millimeter shadow joints.
 for(let x=S.x1+.13;x<S.x2-.07;x+=.19)box(.175,3.38,.045,[x,1.74,46.76],ash,.006);
 for(let z=S.z1+.14;z<S.z2-.1;z+=.19)box(.044,3.38,.175,[S.x1+.035,1.74,z],ash,.006);
 for(let z=S.z1+.14;z<S.z2-.1;z+=.19)box(.044,3.38,.175,[S.x2-.028,1.74,z],ash,.006);
 for(let x=S.x1+.14;x<S.x2-.07;x+=.24)box(.225,.048,5.13,[x,3.41,S.z],ash,.006);
 // Two-tier sauna seat and footing. Player seats and stand-up positions
 // align with the unobstructed strip south of the lowest bench.
 for(const [z,y,d] of [[47.82,.78,.91],[48.64,.37,.68]]){
  box(4.55,.15,d,[S.x-.4,y-.13,z],ebony,.018);
  for(let i=0;i<Math.floor(d/.102);i++)box(4.55,.044,.088,[S.x-.4,y,z-d/2+.06+i*.102],ash,.009);
  block(S.x-.4,z,4.55,d,0,y+.06);
  for(const x of [-16.87,-14.82,-12.77])box(.095,y-.2,d-.11,[x,(y-.2)/2,z],ash,.007);
 }
 for(let i=0;i<9;i++)box(4.6,.075,.061,[S.x-.4,1.04+i*.104,47.15],ash,.011);
 // Stone heater inset behind a non-contact timber guard. Rounded rock
 // silhouettes are deterministic geometry, and not a live heat source.
 const hx=-16.62,hz=50.74;
 const heaterStatus=new THREE.MeshBasicMaterial({color:0x4a2d24});
 box(.90,.71,.88,[hx,.40,hz],ebony,.065);
 for(let i=0;i<11;i++)box(.028,.52,.026,[hx-.35+i*.07,.36,hz+.45],bronze,.006);
 for(let i=0;i<5;i++)box(.036,.034,.18,[hx-.28+i*.14,.767,hz+.39],heaterStatus,.01);
 const rand=rng(12);
 for(let i=0;i<24;i++){
  const g=new THREE.DodecahedronGeometry(.115+rand()*.067,0);batch.add(g,basalt,[hx+(rand()-.5)*.67,.79+rand()*.14,hz+(rand()-.5)*.66],[rand(),rand(),rand()]);g.dispose();
 }
 for(const x of [hx-.58,hx+.58])for(const z of [hz-.57,hz+.57])box(.07,.94,.07,[x,.47,z],ash,.012);
 for(const y of [.35,.88]){for(const x of [hx-.58,hx+.58])box(.07,.064,1.16,[x,y,hz],ash,.01);
  for(const z of [hz-.57,hz+.57])box(1.17,.064,.07,[hx,y,z],ash,.01);}
 block(hx,hz,1.25,1.25,0,1);
 // Steam-room ceramic lining with staggered metric joints. Linear drain
 // and shallow steel grilles; walking surface stays at the estate datum.
 tile(T.x2-T.x1,3.36,[T.x,1.70,46.748],[0,0,0],stone,.30);
 tile(T.z2-T.z1,3.36,[T.x2-.002,1.70,T.z],[0,-Math.PI/2,0],stone,.30);
 tile(T.z2-T.z1,3.36,[T.x1+.002,1.70,T.z],[0,Math.PI/2,0],stone,.30);
 const benchZ=47.57;box(5.47,.48,.91,[T.x,.27,benchZ],basalt,.06);
 box(5.49,.10,.95,[T.x,.55,benchZ],stone,.05);block(T.x,benchZ,5.49,.95,0,.61);
 for(const z of [48.27,51.33]){
  box(5.11,.012,.08,[T.x,.031,z],ebony,.008);
  for(let i=0;i<64;i++)box(.052,.006,.066,[T.x-2.49+i*.079,.039,z],m.hardware,.003);
 }
 const nozzleX=-4.61,nozzleZ=49.55;
 batch.add(cylG(.12,.12,.08,20),m.hardware,[nozzleX,.50,nozzleZ],[0,0,Math.PI/2]);
 for(let i=0;i<7;i++)box(.018,.013,.019,[nozzleX-.05,.44+i*.02,nozzleZ],m.iron,.003);
 for(const y of [.50,1.32])batch.rod([T.x2-.08,y,48.33],[T.x2-.08,y,50.76],.027,m.touchSteel,12);
 // Low profile cold-water rinse basin, local normal-map animation and
 // physical rims. No swimming floor or dangerous collision shortcuts.
 const bx=-17.06,bz=53.15;
 box(.92,.90,1.32,[bx,.47,bz],basalt,.055);
 for(const dx of [-.39,.39])box(.14,.13,1.32,[bx+dx,.91,bz],stone,.035);
 for(const dz of [-.60,.60])box(.92,.13,.12,[bx,.91,bz+dz],stone,.03);
 const water=waterSurface("Spa cold rinse water",m.glass.envMap,0x568c90,[1.3,1.8]);
 water.material.userData.weatherSheltered=true;
 batch.add(new THREE.PlaneGeometry(.64,1.05),water.material,[bx,.969,bz],[-Math.PI/2,0,0]);
 batch.rod([bx,.96,bz-.44],[bx,1.22,bz-.44],.027,m.polishedSteel,12);
 batch.rod([bx,1.22,bz-.44],[bx,1.22,bz-.18],.027,m.polishedSteel,12);
 block(bx,bz,.96,1.34,0,1.24);
 // Relaxation lounge: two tailored recliners and adjacent towel storage.
 const fabric=m.linen.clone();fabric.color.setHex(0xc2bcae);fabric.userData.weatherSheltered=true;
 for(const p of SPA_SEATS){
  if(p.room==="lounge"){
   box(1.17,.18,1.15,[p.x,.32,p.z],ebony,.05);box(1.13,.19,1.11,[p.x,.49,p.z],fabric,.09);
   batch.add(rboxG(1.13,.65,.20,.065),fabric,[p.x,.86,p.z+.49],[.28,0,0]);
   for(const dx of [-.49,.49])box(.07,.34,.83,[p.x+dx,.18,p.z],bronze,.025);
   shadow(p.x,.023,p.z,1.28,1.28,0,"soft");block(p.x,p.z,1.20,1.17,0,1.16);
  }
  if(sit)interact([.88,.60,.78],{x:p.x,y:p.y-.70,z:p.z},"Rest in "+p.room,2.4,inside,()=>sit({k:"bench",n:"Spa "+p.room,x:p.x,y:p.y,z:p.z,yaw:p.room==="lounge"?0:Math.PI,pitch:0,out:{x:p.x,z:p.outZ,yaw:p.room==="lounge"?0:Math.PI}}));
 }
 for(const x of [-17.18,-4.82]){
  box(.80,1.21,.69,[x,.63,57.3],ebony,.04);
  for(const y of [.28,.70,1.11]){
   box(.74,.042,.66,[x,y,57.3],ash,.008);
   for(let i=0;i<3;i++)batch.add(cylG(.095,.095,.48,12),fabric,[x,.115+y,57.06+i*.17],[0,0,Math.PI/2]);
  }
  block(x,57.3,.82,.73,0,1.25);
 }
 // Root's existing static probe compiler consumes these finite emitters;
 // no real-time fixture lights or new dynamic shadows.
 const glows=new Map<number,THREE.MeshBasicMaterial>();
 for(const light of SPA_LIGHTS){
  let glow=glows.get(light.kelvin);if(!glow){glow=circuitGlow(new THREE.MeshBasicMaterial({color:light.kelvin}),"spa");glows.set(light.kelvin,glow);}
  box(light.length+.09,.085,.16,[light.x,light.y+.06,light.z],bronze,.012);
  box(light.length,.023,.095,[light.x,light.y+.008,light.z],glow,.007);
  const l=bakeLineEmitter(bakeFixture(new THREE.PointLight(light.kelvin,light.power,light.range),"fixed"),light.length,[1,0,0]);
  l.position.set(light.x,light.y-.03,light.z);l.userData.spa=true;root.add(l);
 }
 // The requested state persists across power interruption. Local and
 // phone interactions share the same registered switch channels.
 let steam=false,sauna=true;
 sharedSwitch("tap:spa-steam",()=>steam,v=>{steam=v;});
 sharedSwitch("tap:spa-sauna",()=>sauna,v=>{sauna=v;});
 const statuses=[{label:"Spa lighting",fn:()=>housePower.toggle("spa")},{label:"Sauna heat",fn:()=>{sauna=!sauna;}},{label:"Steam generator",fn:()=>{steam=!steam;}}];
 const leds=statuses.map(()=>new THREE.MeshBasicMaterial());
 const px=-11,pz=52.43;
 box(1.04,.49,.14,[px,1.29,pz],ebony,.03);
 batch.add(new THREE.PlaneGeometry(.94,.23),textMat("THERMAL CONTROL","LIGHTING     SAUNA     STEAM"),[px,1.403,pz+.075]);
 for(let i=0;i<3;i++){
  const x=px-.31+i*.31;box(.22,.12,.045,[x,1.20,pz+.081],bronze,.017);
  box(.13,.065,.023,[x,1.20,pz+.111],leds[i],.01);
  interact([.25,.19,.22],{x,y:1.20,z:pz+.13},statuses[i].label,2.5,inside,statuses[i].fn);
 }
 // Controller is a slim mounted pedestal just outside both door swings.
 box(.17,.92,.15,[px,.46,pz],bronze,.018);block(px,pz,.29,.29,0,1.50);
 batch.flush(root,"Spa fixed architecture",8);
 let puffs:THREE.Mesh[]|undefined,phase=0,acc=0,latch="";
 return (player:Point,dt:number)=>{
  for(const door of doors)door(player,dt);
  const powered=housePower.on("spa"),key=String(powered)+String(sauna)+String(steam);
  if(key!==latch){latch=key;heaterStatus.color.setHex(powered&&sauna?0xb96738:0x4a2d24);[powered,powered&&sauna,powered&&steam].forEach((on,i)=>leds[i].color.setHex(on?0x96c9aa:0x56463e));}
  if(inside(player))water.step(dt,true);
  const active=powered&&steam&&inSpa(T,player.x,player.z)&&player.y>.4&&player.y<3.1;
  if(!active){puffs?.forEach(p=>{p.visible=false;});return;}
  if(!puffs){
   const n=budget.texture,tex=paint(n,n,(c,w,h)=>{
    const g=c.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.49);
    g.addColorStop(0,"rgba(255,255,255,.8)");g.addColorStop(.45,"rgba(255,255,255,.29)");g.addColorStop(1,"rgba(255,255,255,0)");
    c.fillStyle=g;c.fillRect(0,0,w,h);
   });
   const geometry=new THREE.PlaneGeometry(1,1);
   puffs=Array.from({length:budget.count},(_,i)=>{
    const mesh=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({map:tex,color:0xdce4e0,transparent:true,depthWrite:false,opacity:0}));
    mesh.name="Spa localized steam "+i;root.add(mesh);return mesh;
   });
  }
  if(!Number.isFinite(dt)||dt<=0)return;
  phase=(phase+Math.min(.1,dt))%4096;acc+=Math.min(.1,dt);if(acc<1/budget.hz)return;acc=0;
  puffs.forEach((mesh,i)=>{
   const p=spaSteamPuff(i,phase);mesh.visible=true;mesh.position.set(p.x,p.y,p.z);
   mesh.scale.set(p.size,p.size*.88,1);mesh.lookAt(player.x,player.y,player.z);
   (mesh.material as THREE.MeshBasicMaterial).opacity=p.opacity;
  });
 };
}
