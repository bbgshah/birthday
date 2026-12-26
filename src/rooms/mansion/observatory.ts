import * as THREE from "three";
import {createContactShadows} from "./contact-shadows";
import { Batch,boxG,cylG,rboxG } from "../auditorium/prop";
import { paint } from "../auditorium/tex";
import { wettableSurface } from "./wet-surfaces";
import { sharedPanel,sharedSwitch } from "../../party-state";
import { celestialSample } from "./celestial.ts";
import {skyTargetId,telescopeDirection,type ObservatoryTarget} from "../../observatory-sky-model.ts";
import {createObservatoryExhibit} from "../../observatory-exhibit.ts";
import { bakeFixture } from "./light-fixtures";
import { circuitGlow,type Interact,type Kit,type Seating } from "./kit";
import { EYE,within,type Point } from "./layout";
import { housePower } from "./power";
import { markEstateSunCasterMoved } from "./sun-shadows";
import { OBSERVATORY as B,OBSERVATORY_ENTRY as ENTRY,OBSERVATORY_PATH as PATH,OBSERVATORY_TELESCOPE as SCOPE,
  OBSERVATORY_SEATS,OBSERVATORY_SKY_SEAT as SKY,OBSERVATORY_LAMPS,observatoryRails } from "./observatory-layout.ts";

export function buildObservatory(root:THREE.Group,kit:Kit,interact:Interact,sit?:(spot:Seating)=>void){
  const {batch,box,block,materials:m}=kit;
  const shadow=createContactShadows(batch);
  const w=B.x2-B.x1,d=B.z2-B.z1;
  const paving=wettableSurface(m.stone),border=wettableSurface(m.trim);
  const inside=(p:Point)=>Math.abs(p.y-EYE)<.6&&within(B,p.x,p.z);
  // Raised-looking, flush honed stone paving with real joints and a
  // continuous path meeting the existing rear garden walk at x=14.
  box(w+.20,.062,d+.20,[B.x,-.020,B.z],m.limestone);
  const nx=7,nz=10,sx=w/nx,sz=d/nz;
  for(let ix=0;ix<nx;ix++)for(let iz=0;iz<nz;iz++){
    box(sx-.014,.034,sz-.014,[B.x1+(ix+.5)*sx,.023,B.z1+(iz+.5)*sz],(ix+iz)%7===0?border:paving,.009);
  }
  box(PATH.width,.048,PATH.depth,[PATH.x,-.011,PATH.z],paving,.018);
  for(const side of [-1,1])box(PATH.width,.025,.065,[PATH.x,.014,PATH.z+side*(PATH.depth/2-.09)],m.trim,.01);
  const plaque=paint(512,112,(c,w,h)=>{
    c.fillStyle="#20262f";c.fillRect(0,0,w,h);c.strokeStyle="#bca278";c.lineWidth=3;c.strokeRect(6,6,w-12,h-12);
    c.fillStyle="#e6d9bd";c.textAlign="center";c.font="600 29px system-ui";c.fillText("NORTH OBSERVATORY",w/2,68);
  });
  for(const side of [-1,1]){
    const z=ENTRY.z+side*(ENTRY.width/2+.14);
    box(.32,1.2,.32,[ENTRY.x, .60,z],m.stone,.04);
    box(.42,.10,.42,[ENTRY.x,1.23,z],m.trim,.018);
    block(ENTRY.x,z,.34,.34,0,1.28);
  }
  box(.105,.34,1.98,[ENTRY.x-.045,2.63,ENTRY.z],m.iron,.025);
  // The sign hangs above the entrance without obstructing the walk.
  box(.075,1.6,.075,[ENTRY.x,1.98,ENTRY.z-1.31],m.steel);
  box(.075,1.6,.075,[ENTRY.x,1.98,ENTRY.z+1.31],m.steel);
  // The engraved fascia stays above head level, clear of the passage.
  batch.add(new THREE.PlaneGeometry(1.93,.32),new THREE.MeshBasicMaterial({map:plaque}),[ENTRY.x+.022,2.63,ENTRY.z],[0,Math.PI/2,0]);

  // Low architectural rails frame the terrace without enclosing its sky.
  for(const r of observatoryRails()){
    const along=r.axis==="x",span=r.to-r.from,mid=(r.from+r.to)/2;
    const f=batch.frame(along?0:r.at,0,along?r.at:0,along?0:-Math.PI/2);
    f.add(boxG(span,.23,.25),m.limestone,[mid,.115,0]);
    for(const y of [.28,1.03])f.add(rboxG(span,.075,.09,.014),m.hardware,[mid,y,0]);
    const count=Math.ceil(span/.58);
    for(let i=0;i<=count;i++)f.add(cylG(.017,.018,.74,8),m.steel,[r.from+span*i/count,.65,0]);
    for(let i=0;i<=Math.ceil(span/3);i++){
      const x=r.from+span*i/Math.ceil(span/3);
      f.add(rboxG(.22,1.09,.22,.028),m.stone,[x,.545,0]);
      f.add(rboxG(.28,.075,.28,.018),m.trim,[x,1.125,0]);
    }
    block(along?mid:r.at,along?r.at:mid,along?span:.25,along?.25:span,0,1.14);
  }

  // Open pergola over the reading loungers, leaving the east half free
  // for looking at the sky. The dark steel and warm timber are the same
  // finish palette used inside the mansion.
  const west=-7.85,east=-4.55;
  for(const x of [west,east])for(const z of [B.z1+.56,B.z+.05,B.z2-.56]){
    box(.24,2.95,.24,[x,1.49,z],m.iron,.025);
    box(.37,.16,.37,[x,.12,z],m.stone,.025);
    shadow(x,.04,z,.57,.57,0,"base");
    block(x,z,.37,.37,0,3.05);
  }
  for(const x of [west,east])box(.19,.28,d-1,[x,3.02,B.z],m.walnut,.026);
  for(let i=0;i<15;i++){
    const z=B.z1+.62+i*(d-1.24)/14;
    box(east-west+.48,.15,.13,[(west+east)/2,3.18,z],m.walnut,.018);
  }
  const diffuser=circuitGlow(new THREE.MeshBasicMaterial({color:0xffd9a2}),"observatory");
  for(const p of OBSERVATORY_LAMPS){
    batch.rod([p.x,3.03,p.z],[p.x,2.83,p.z],.013,m.brass,10);
    batch.add(cylG(.13,.24,.14,24),m.hardware,[p.x,2.77,p.z]);
    batch.add(cylG(.21,.20,.035,24),diffuser,[p.x,2.685,p.z]);
    const light=bakeFixture(new THREE.PointLight(0xffdfad,8.4,3.6),"fixed");
    light.position.set(p.x,2.56,p.z);light.userData.observatory=true;root.add(light);
  }
  const switchZ=ENTRY.z+1.57;
  box(.18,.30,.22,[ENTRY.x-.12,1.08,switchZ],m.hardware,.03);
  box(.028,.09,.08,[ENTRY.x-.22,1.08,switchZ],diffuser,.012);
  interact([.25,.36,.30],{x:ENTRY.x-.2,y:1.08,z:switchZ},"Observatory lights",2.5,inside,()=>housePower.toggle("observatory"));

  // The seats use the ordinary sit/stand movement, collision and party pose.
  function lounge(x:number,z:number,yaw:number,sky=false){
    const f=batch.frame(x,.038,z,yaw);
    f.add(rboxG(.94,.18,1.27,.075),m.walnut,[0,.23,0]);
    f.add(rboxG(.86,.15,.74,.07),m.linen,[0,.42,-.17]);
    f.add(rboxG(.86,.70,.19,.08),m.linen,[0,.66,.40],[.28,0,0]);
    for(const side of [-1,1]){
      f.add(rboxG(.11,.29,1.10,.025),m.walnut,[side*.45,.48,0]);
      for(const dz of [-.44,.44])f.add(cylG(.024,.035,.23,12),m.hardware,[side*.34,.105,dz]);
    }
    const alongZ=Math.abs(Math.sin(yaw))<.5,depth=alongZ?1.27:.94,width=alongZ?.94:1.27;
    shadow(x,.04,z,1.16,1.43,yaw,"soft");
    for(const dx of [-.34,.34])for(const dz of [-.44,.44])shadow.foot(x,.04,z,yaw,dx,dz,.21);
    block(x,z,width,depth,0,1.04);
    if(sit)interact([1.12,.75,1.12],{x,y:.55,z},sky?"Look at the night sky":"Sit in observatory",2.6,inside,()=>{
      const moon=celestialSample(new Date()),look=sky&&moon.moonVisible>.15;
      const aim=look?Math.atan2(-moon.direction[0],-moon.direction[2]):yaw;
      sit({k:"bench",n:sky?"Sky-view seat":"Observatory lounger",x,y:1.18,z,yaw:aim,pitch:look?Math.asin(moon.direction[1]):sky?.45:0,
        out:{x:x-Math.sin(yaw)*1.18,z:z-Math.cos(yaw)*1.18,yaw}});
    });
  }
  for(const p of OBSERVATORY_SEATS)lounge(p.x,p.z,-Math.PI/2);
  lounge(SKY.x,SKY.z,Math.PI,true);
  for(const z of [-25,-21.75,-18.5]){
    batch.add(cylG(.42,.42,.065,32),m.stone,[-4.9,.54,z]);
    batch.add(cylG(.047,.08,.47,16),m.brass,[-4.9,.27,z]);
    shadow(-4.9,.04,z,.99,.99,0,"soft");shadow(-4.9,.04,z,.30,.30,0,"foot");
    block(-4.9,z,.82,.82,0,.59);
  }

  // Native telescope: a physically modelled tripod, objective and mount.
  // Shared tracking follows the civil-clock Moon or a bounded game-star marker.
  // The original tube, deck, seats and fixed capture pose are unchanged.
  for(let i=0;i<3;i++){
    const a=i*Math.PI*2/3;
    batch.rod([SCOPE.x+Math.cos(a)*.66,.08,SCOPE.z+Math.sin(a)*.66],[SCOPE.x,SCOPE.y-.12,SCOPE.z],.048,m.steel,12);
    batch.rod([SCOPE.x+Math.cos(a)*.38,.65,SCOPE.z+Math.sin(a)*.38],[SCOPE.x,.83,SCOPE.z],.022,m.hardware,8);
  }
  batch.add(cylG(.17,.22,.26,20),m.hardware,[SCOPE.x,SCOPE.y-.14,SCOPE.z]);
  shadow(SCOPE.x,.04,SCOPE.z,1.62,1.62,0,"soft");
  for(let i=0;i<3;i++){const a=i*Math.PI*2/3;shadow(SCOPE.x+Math.cos(a)*.66,.04,SCOPE.z+Math.sin(a)*.66,.25,.25,0,"foot");}
  block(SCOPE.x,SCOPE.z,1.38,1.38,0,2.1);
  const tube=new THREE.Group(),parts=new Batch();tube.name="Observatory tracking telescope";tube.position.set(SCOPE.x,SCOPE.y,SCOPE.z);
  parts.add(cylG(.155,.155,1.07,36),m.stone,[0,.14,0]);
  for(const y of [-.43,.69])parts.add(cylG(.176,.176,.11,36),m.hardware,[0,y,0]);
  parts.add(cylG(.106,.106,.035,36),m.visionGlass,[0,.755,0]);
  parts.add(cylG(.064,.085,.17,24),m.hardware,[0,-.57,0]);
  parts.add(cylG(.07,.07,.045,24),m.iron,[0,-.675,0]);
  parts.add(rboxG(.21,.22,.16,.028),m.hardware,[.15,.08,0]);
  parts.flush(tube,tube.name);
  root.add(tube);
  let tracking=true,previous=-Infinity,target:ObservatoryTarget="moon";
  const direction=new THREE.Vector3(.22,.69,-.69).normalize(),lastDirection=direction.clone(),axis=new THREE.Vector3(0,1,0);
  function setTracking(on:boolean){tracking=on;previous=-Infinity;panel.refresh();}
  function setTarget(id:unknown){if(!skyTargetId(id)||target===id)return;target=id;previous=-Infinity;panel.refresh();}
  const panel=createObservatoryExhibit({target:()=>target,select:setTarget,tracking:()=>tracking,setTracking,powered:()=>housePower.on("observatory")});
  sharedSwitch("tap:observatory-tracking",()=>tracking,setTracking);
  sharedPanel("tap:observatory-target",()=>({target}),value=>setTarget(value?.target));
  interact([1.25,1.28,1.25],{x:SCOPE.x,y:1.31,z:SCOPE.z},"Open telescope star chart",2.7,inside,panel.open);
  const update=()=>{
    const now=performance.now();
    if(now-previous<1000)return;
    previous=now;
    direction.fromArray(telescopeDirection(target,new Date(),housePower.on("observatory"),tracking));
    if(lastDirection.angleTo(direction)>.004){lastDirection.copy(direction);markEstateSunCasterMoved("observatory");}
    tube.quaternion.setFromUnitVectors(axis,direction);
  };
  housePower.listen(()=>{previous=-Infinity;panel.refresh();});
  tube.quaternion.setFromUnitVectors(axis,direction);
  if(sit)update(); // fixed, repeatable orientation in static bakes
  return (p:Point,_dt:number)=>{update();if(panel.visible()&&!inside(p))panel.close();};
}
