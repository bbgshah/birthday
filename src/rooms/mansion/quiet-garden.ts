import * as THREE from "three";
import {cylG,rboxG,boxG} from "../auditorium/prop";
import {rng,paint} from "../auditorium/tex";
import {sharedSwitch} from "../../party-state";
import {isMobileScreen} from "../../video-render";
import {housePower} from "./power";
import {bakeFixture} from "./light-fixtures";
import {circuitGlow,type Kit,type Interact,type Seating} from "./kit";
import {createContactShadows} from "./contact-shadows";
import {waterSurface,waterJets} from "./water-surface";
import {wettableSurface} from "./wet-surfaces";
import {type Point} from "./layout";
import {QUIET as B,QUIET_ENTRY as E,QUIET_POOLS,QUIET_SOURCE,QUIET_SEATS,QUIET_PLANTS,QUIET_CONTROL,QUIET_LIGHTS,quietInside,quietBlocks} from "./quiet-garden-layout.ts";

export function buildQuietGarden(root:THREE.Group,kit:Kit,interact:Interact,sit?:(spot:Seating)=>void){
 const {batch,box,block,materials:m}=kit,shadow=createContactShadows(batch),mobile=isMobileScreen(navigator),random=rng(38862);
 const paving=wettableSurface(m.stone),timber=m.walnut.clone(),stone=wettableSurface(m.limestone);
 timber.userData.weatherSurface="bark";
 const metal=m.iron.clone();metal.color.setHex(0x324144);metal.roughness=.63;
 const bronze=m.brass.clone();bronze.color.setHex(0x8a6e47);bronze.roughness=.47;
 const soil=new THREE.MeshStandardMaterial({color:0x453d2f,roughness:.97,userData:{weatherSurface:"soil"}});
 const basin=new THREE.MeshPhysicalMaterial({color:0x394948,roughness:.41,clearcoat:.13,envMap:m.glass.envMap,userData:{estateReflection:"finish"}});
 const glow=circuitGlow(new THREE.MeshBasicMaterial({color:0xffd8aa}),"quiet");
 const leaves=[0x668456,0x4f734e,0x76916a].map(color=>new THREE.MeshStandardMaterial({color,roughness:.88,userData:{weatherSurface:"foliage"}}));
 // Stone border and narrow plank deck, continuous with the north promenade.
 box(B.x2-B.x1,.04,B.z2-B.z1,[B.x,-.013,B.z],paving,.012);
 for(let z=63.1;z<=72.75;z+=.30){
   box(5.84,.055,.286,[B.x,.035,z],timber,.009);
   for(const x of [44.2,49.8])box(.025,.009,.026,[x,.066,z],metal,.004);
 }
 box(5.92,.060,.13,[B.x,.038,62.98],bronze,.009);
 box(E.width,.015,.35,[E.x,.013,E.z+.14],paving);
 for(const side of [-1,1]){
  const x=B.x+side*6.75;
  box(.32,.36,11.76,[x,.18,B.z],stone,.026);
  for(let z=B.z1+.24;z<B.z2-.15;z+=.31)box(.105,1.72,.18,[x,1.18,z],timber,.016);
  for(const y of [.46,1.08,1.96])box(.14,.075,11.72,[x,y,B.z],metal,.012);
  for(const z of [63.0,66.6,70.2,74.0]){
   box(.22,2.17,.22,[x,1.28,z],metal,.033);box(.31,.07,.31,[x,2.41,z],bronze,.019);
  }
 }
 // Shallow, raised reflecting pools retain real collision and dielectric
 // Fresnel normals. No extra GPU render target or live reflection camera.
 const surfaces=QUIET_POOLS.map(p=>{
  box(p.w,.34,p.d,[p.x,.17,p.z],basin,.06);
  for(const s of [-1,1]){
    box(.17,.095,p.d,[p.x+s*(p.w/2-.085),.344,p.z],stone,.018);
    box(p.w-.34,.095,.17,[p.x,.344,p.z+s*(p.d/2-.085)],stone,.018);
  }
  const surface=waterSurface("Quiet reflecting pool",m.glass.envMap,0x52665f,[2.3,4.5]);
  surface.material.normalScale.setScalar(.15);surface.material.userData.weatherSurface="water";
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(p.w-.34,p.d-.34),surface.material);
  mesh.name="Quiet garden pool";mesh.rotation.x=-Math.PI/2;mesh.position.set(p.x,.352,p.z);root.add(mesh);
  shadow(p.x,.012,p.z,p.w+.20,p.d+.18,0,"soft");return surface;
 });
 // One small spout gives the optional running-water sound a physical source.
 batch.add(cylG(.19,.23,.39,12),bronze,[QUIET_SOURCE.x,.55,QUIET_SOURCE.z]);
 batch.add(cylG(.035,.035,.23,12),bronze,[QUIET_SOURCE.x,.77,QUIET_SOURCE.z+.085],[Math.PI/2,0,0]);
 const jets=waterJets(root,[new THREE.QuadraticBezierCurve3(new THREE.Vector3(QUIET_SOURCE.x,.77,QUIET_SOURCE.z+.19),new THREE.Vector3(QUIET_SOURCE.x,.74,QUIET_SOURCE.z+.48),new THREE.Vector3(QUIET_SOURCE.x,.35,QUIET_SOURCE.z+.64))],m.glass.envMap,"Quiet garden water spout","Quiet garden drops");
 jets.setActive(false);
 let pump=false;sharedSwitch("tap:quiet-water",()=>pump,v=>{pump=v;});
 for(const [i,p] of QUIET_SEATS.entries()){
  const f=batch.frame(p.x,.068,p.z,p.yaw+Math.PI);
  for(const a of [-.57,.57]){
   f.add(rboxG(.095,.40,.62,.018),metal,[a,.20,0]);
   f.add(rboxG(.11,.65,.09,.016),metal,[a,.77,-.27]);
   f.add(rboxG(.14,.10,.57,.018),timber,[a,.70,0]);
  }
  for(let j=0;j<6;j++)f.add(rboxG(1.36,.075,.10,.015),timber,[0,.43,-.29+j*.10]);
  for(let j=0;j<5;j++)f.add(rboxG(1.36,.10,.065,.015),timber,[0,.81+j*.102,-.30-j*.025]);
  shadow(p.x,.082,p.z,1.62,.97,p.yaw,"soft");
  if(sit)interact([1.02,1.32,1.58],{x:p.x,y:.61,z:p.z},"Sit by the reflecting pool",2.7,quietInside,()=>sit({k:"bench",n:`Quiet garden bench ${i+1}`,x:p.x,y:1.24,z:p.z,yaw:p.yaw,pitch:-.17,out:{x:p.exitX,z:p.z,yaw:p.yaw}}));
 }
 const foliage=new THREE.SphereGeometry(.27,mobile?6:9,mobile?4:6);
 const reed=boxG(.046,.48,.025);
 for(const p of QUIET_PLANTS){
  box(p.w,.62,p.d,[p.x,.31,p.z],stone,.055);box(p.w-.14,.045,p.d-.14,[p.x,.64,p.z],soil,.016);
  for(let j=0;j<(mobile?10:17);j++){
   const x=p.x+(random()-.5)*(p.w-.32),z=p.z+(random()-.5)*(p.d-.30),s=.8+.45*random();
   batch.add(foliage,leaves[j%3],[x,.85+.16*random(),z],[0,0,random()*.5],[s,.80*s,s]);
   if(j%3===0)batch.add(reed,leaves[(j+1)%3],[x,.93,z],[.12,random()*6.28,.20]);
  }
 }
 for(const p of QUIET_LIGHTS){
  batch.add(cylG(.073,.085,1.10,10),metal,[p.x,.55,p.z]);
  box(.26,.11,.26,[p.x,p.y,p.z],metal,.035);
  box(.19,.026,.19,[p.x,p.y-.065,p.z],glow,.019);
  const lamp=bakeFixture(new THREE.SpotLight(0xffddaf,4.1,3.4,.96,.65,2),"fixed");
  const side=p.x<B.x?1:-1;lamp.position.set(p.x,p.y-.08,p.z);lamp.target.position.set(p.x+side*1.20,.12,p.z);
  lamp.userData.quiet=true;root.add(lamp,lamp.target);
 }
 const c=QUIET_CONTROL;
 box(c.w,.95,c.d,[c.x,.475,c.z],metal,.042);box(c.w+.06,.095,c.d+.06,[c.x,1,c.z],bronze,.016);
 const plate=paint(256,128,(ctx,w,h)=>{ctx.fillStyle="#243232";ctx.fillRect(0,0,w,h);ctx.fillStyle="#e9d5b8";ctx.textAlign="center";ctx.font="bold 20px sans-serif";ctx.fillText("QUIET GARDEN",w/2,28);ctx.font="16px sans-serif";ctx.fillText("Water       Lights",w/2,100);});
 const label=new THREE.Mesh(new THREE.PlaneGeometry(.53,.27),new THREE.MeshBasicMaterial({map:plate,toneMapped:false}));label.rotation.y=Math.PI;label.position.set(c.x,.78,c.z-c.d/2-.015);root.add(label);
 for(const [i,fn] of [()=>{pump=!pump;},()=>housePower.toggle("quiet")].entries()){
  const x=c.x+(i-.5)*.22,z=c.z-c.d/2-.04;
  box(.15,.09,.047,[x,.96,z],bronze,.012);
  box(.11,.05,.018,[x,.96,z-.030],i?glow:metal,.007);
  interact([.20,.20,.19],{x,y:.96,z},i?"Quiet garden lights":"Quiet water circulation",2.5,quietInside,fn);
 }
 for(const b of quietBlocks())block(b.x,b.z,b.w,b.d,0,b.top);
 return(p:Point,dt:number,visual=true)=>{
  const near=Math.hypot(p.x-B.x,p.z-B.z)<22&&p.y>-.5&&p.y<8;
  const running=pump&&housePower.on("quiet");jets.setActive(near&&running&&visual);
  if(near&&visual){for(const surface of surfaces)surface.step(dt,running);jets.step(dt,p);}
 };
}
