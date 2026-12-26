import * as THREE from "three";
import {Batch,boxG,cylG,rboxG} from "../auditorium/prop";
import {paint} from "../auditorium/tex";
import {isMobileScreen} from "../../video-render";
import {sharedMotion} from "../../party-state";
import {createMotion,validMotionPhase} from "../motion";
import {doorCrossing,manualDoorTarget} from "../door-hold";
import {AU} from "../../audio";
import {housePower} from "./power";
import {bakeFixture} from "./light-fixtures";
import {createContactShadows} from "./contact-shadows";
import {wettableSurface} from "./wet-surfaces";
import {circuitGlow,type Interact,type Kit,type Seating} from "./kit";
import {EYE,type Point} from "./layout";
import {ART as B,ART_ENTRY as E,ART_INSTALLATIONS,ART_BENCHES,ART_LIGHTS,artWalls,artDoorX,artDoorClear,artInside,artLoop,artBudget} from "./art-layout.ts";

/** An original kinetic exhibition, isolated from the mansion atelier. */
export function buildArtGallery(root:THREE.Group,kit:Kit,interact:Interact,sit?:(spot:Seating)=>void){
 const {batch,box,block,materials:m}=kit,W=B.x2-B.x1,D=B.z2-B.z1,H=B.height,T=.24;
 const quality=artBudget(isMobileScreen(navigator)),shadow=createContactShadows(batch);
 const chalk=m.plaster.clone();chalk.color.setHex(0xe4e2d8);
 const oak=m.walnut.clone();oak.color.setHex(0x704a30);oak.roughness=.62;oak.clearcoat=.14;
 const charcoal=m.iron.clone();charcoal.color.setHex(0x292c2c);charcoal.roughness=.58;
 const bronze=m.brass.clone();bronze.color.setHex(0x94795a);bronze.roughness=.27;
 const polished=m.polishedSteel.clone();polished.color.setHex(0xd6d9d7);polished.roughness=.19;
 const blue=new THREE.MeshPhysicalMaterial({color:0x234b58,roughness:.27,metalness:.16,clearcoat:.65,clearcoatRoughness:.16});
 const amber=new THREE.MeshPhysicalMaterial({color:0xb78142,roughness:.34,metalness:.35,clearcoat:.41});
 const upholstery=m.linen.clone();upholstery.color.setHex(0x6e695f);
 const glow=circuitGlow(new THREE.MeshBasicMaterial({color:0xffe8cc}),"art");
 box(W,.05,D,[B.x,-.018,B.z],m.stone);
 const P=E.path;box(P.width,.044,P.depth,[P.x,-.022,P.z],wettableSurface(m.stone));
 for(const w of artWalls()){
   box(w.w,w.top-w.bottom,w.d,[w.x,(w.top+w.bottom)/2,w.z],m.limestone);
   block(w.x,w.z,w.w,w.d,w.bottom,w.top);
 }
 box(W,.19,D,[B.x,H-.095,B.z],chalk,.025);
 for(const x of [B.x1+T+.021,B.x2-T-.021]){
   box(.038,H-.21,D-2*T,[x,(H-.21)/2,B.z],chalk);
   box(.06,.12,D-2*T,[x,.07,B.z],charcoal);
 }
 box(W-2*T,H-.21,.038,[B.x,(H-.21)/2,B.z2-T-.021],chalk);
 box(W-2*T,.12,.06,[B.x,.07,B.z2-T-.021],charcoal);
 for(const [a,b] of [[B.x1+T,E.x-E.width/2],[E.x+E.width/2,B.x2-T]]){
   box(b-a,H-.21,.038,[(a+b)/2,(H-.21)/2,B.z1+T+.021],chalk);
 }
 // Narrow brass floor joints in broad honed stone slabs; no tiled mirror floor.
 const slabs=m.stone.clone();slabs.roughness=.58;
 const floor=new THREE.PlaneGeometry(W-2*T,D-2*T),uv=floor.getAttribute("uv");
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*W/2.2,uv.getY(i)*D/2.2);
 batch.add(floor,slabs,[B.x,.012,B.z],[-Math.PI/2,0,0]);floor.dispose();
 for(let x=B.x1+2.3;x<B.x2-.2;x+=2.3)box(.008,.002,D-2*T,[x,.014,B.z],charcoal);
 for(let z=B.z1+2;z<B.z2-.2;z+=2)box(W-2*T,.002,.008,[B.x,.014,z],charcoal);
 // Suspended bus tracks with seven baffled, aimed optics; the bake is the
 // only light source on phones and desktop. Lamps are black internally.
 for(const x of [...new Set(ART_LIGHTS.map(p=>p.x))])box(.075,.09,D-.95,[x,4.015,B.z],charcoal,.01);
 for(const p of ART_LIGHTS){
   const a=new THREE.Vector3(p.x,p.y,p.z),t=new THREE.Vector3(p.tx,p.ty,p.tz),axis=t.clone().sub(a).normalize();
   const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,-1,0),axis);
   const r=new THREE.Euler().setFromQuaternion(q,"YXZ"),rot:[number,number,number]=[r.x,r.y,r.z];
   const housing=a.clone().addScaledVector(axis,-.03);
   batch.add(cylG(.086,.106,.23,quality.loopSides),charcoal,[housing.x,housing.y,housing.z],rot);
   const lens=a.clone().addScaledVector(axis,.096);
   batch.add(cylG(.074,.074,.017,quality.loopSides),glow,[lens.x,lens.y,lens.z],rot);
   const l=bakeFixture(new THREE.SpotLight(0xffe5ce,39,7,.62,.5,2),"fixed");
   l.position.copy(a).addScaledVector(axis,.13);l.target.position.copy(t);l.userData.art=true;root.add(l,l.target);
 }
 // Caption plates are original text, matte printed enamel and metal frames.
 function plate(x:number,y:number,z:number,w:number,h:number,yaw:number,title:string,lines:string[],external=false){
   const tex=paint(512,Math.round(512*h/w),(c,W,H)=>{
      c.fillStyle="#202726";c.fillRect(0,0,W,H);c.strokeStyle="#9c896b";c.lineWidth=2;c.strokeRect(5,5,W-10,H-10);
      const fs=Math.min(39,H/(lines.length+2)*.87);
      c.fillStyle="#f5e9d4";c.font="600 "+fs+"px system-ui";c.textAlign="center";
      c.fillText(title,W/2,fs+12,W-26);
      c.fillStyle="#d0cec4";c.font="400 "+Math.round(fs*.62)+"px system-ui";
      lines.forEach((s,i)=>c.fillText(s,W/2,fs+29+i*fs*.79,W-26));
   });
   const f=batch.frame(x,y,z,yaw);f.add(rboxG(w+.035,h+.035,.035,.009),bronze,[0,0,0]);
   f.add(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:tex,roughness:external?.82:.86}),[0,0,.019]);
 }
 plate(E.x,3.47,B.z1-.019,3.0,.72,Math.PI,"FORM / FIELD",["ESTATE ART GALLERY"],true);
 plate(2.10,1.55,B.z1+T+.05,2.35,.60,0,"FORM / FIELD",["Two studies in movement and light","Touch the controls to transform each work"]);
 // Opaque synchronized sliding entry inside the north wall.
 const door=new THREE.Group(),leaf=new Batch();door.name="Art gallery sliding door";root.add(door);
 door.position.set(E.x,0,B.z1+T+.076);
 leaf.add(rboxG(E.width+.018,E.height,.095,.025),oak,[0,E.height/2,0]);
 for(const s of [-1,1]){
  leaf.add(boxG(E.width-.15,E.height-.17,.014),charcoal,[0,E.height/2,s*.052]);
  leaf.rod([-E.width/2+.16,.94,s*.093],[-E.width/2+.16,1.32,s*.093],.022,bronze,10);
 }
 leaf.flush(door,"Gallery opaque leaf");
 box(E.width+E.travel+.13,.075,.13,[E.x+E.travel/2,E.height+.05,B.z1+T+.075],charcoal,.014);
 box(E.width,.012,.12,[E.x,.014,B.z1+T+.075],m.hardware,.005);
 const motion=createMotion(0,1.15,1.28);let desired=false,progress=0,previous:Point|undefined,lastGoal=0;
 const applyDoor=(v:number)=>{progress=v;door.position.x=artDoorX(v)};
 sharedMotion("door:art",()=>desired,v=>{desired=v},motion.phase,v=>{if(!validMotionPhase(v))return false;if(motion.sync(v))applyDoor(motion.phase().position);return true;});
 block(E.x,B.z1+.12,E.width,.24,0,E.height,()=>artDoorClear(progress));
 interact([E.width,E.height,.44],{x:E.x,y:1.28,z:E.z},"Art gallery entrance",3,p=>Math.abs(p.y-EYE)<.6,()=>desired=!desired);
 const switchX=E.x-1.72,switchZ=B.z1+T+.06;
 box(.22,.28,.052,[switchX,1.25,switchZ],charcoal,.013);
 box(.085,.12,.032,[switchX,1.25,switchZ+.034],glow,.008);
 interact([.28,.33,.20],{x:switchX,y:1.25,z:switchZ},"Gallery lights",2.5,artInside,()=>housePower.toggle("art"));
 // The original studies are physically thick, independently articulated and
 // contained within fixed plinth collision envelopes at every allowed pose.
 const installations=ART_INSTALLATIONS.map((p,index)=>{
   box(p.size,.16,p.size,[p.x,.09,p.z],charcoal,.04);
   box(p.size-.08,.55,p.size-.08,[p.x,.41,p.z],chalk,.03);
   box(p.size-.05,.08,p.size-.05,[p.x,.725,p.z],bronze,.014);
   block(p.x,p.z,p.size,p.size,0,.78);shadow(p.x,.014,p.z,p.size+.32,p.size+.32,0,"base");
   const rotor=new THREE.Group(),moving=new Batch();root.add(rotor);rotor.name="Kinetic installation · "+p.name;
   rotor.position.set(p.x,.78,p.z);
   if(index===0){
      moving.add(cylG(.55,.60,.12,quality.loopSegments),bronze,[0,.06,0]);
      moving.add(cylG(.09,.13,.24,quality.loopSides),charcoal,[0,.24,0]);
      const model=artLoop(quality.loopSegments,quality.loopSides),geometry=new THREE.BufferGeometry();
      geometry.setAttribute("position",new THREE.Float32BufferAttribute(model.positions,3));
      geometry.setAttribute("uv",new THREE.Float32BufferAttribute(model.uv,2));
      geometry.setIndex(model.indices);geometry.computeVertexNormals();
      moving.add(geometry,bronze,[0,1.42,0],[.20,.15,.15]);
      moving.add(geometry,polished,[0,1.42,0],[-.25,1.69,-.13],.90);
      geometry.dispose();
   }else{
      moving.add(cylG(.70,.75,.11,quality.loopSegments),bronze,[0,.055,0]);
      // Alternating enamelled fins trace a real twisting optical profile:
      // overlapping surfaces reveal differently coloured faces as the work turns.
      for(let i=0;i<quality.fins;i++){
       const t=i/(quality.fins-1),x=(t-.5)*1.98,yaw=(t-.5)*1.55,h=1.82+.35*Math.sin(t*Math.PI);
       const f=moving.frame(x,h/2+.12,0,yaw);
       f.add(rboxG(.068,h,.50,.018),blue,[0,0,0]);
       f.add(boxG(.010,h-.075,.438),amber,[.04,0,0]);
       f.add(boxG(.060,.043,.48),bronze,[0,-h/2+.023,0]);
      }
   }
   moving.flush(rotor,p.name+" · rotating artwork");
   const controlZ=p.z-p.size/2-.05;
   box(.30,.18,.075,[p.x,.54,controlZ],charcoal,.013);
   box(.12,.082,.027,[p.x,.54,controlZ-.049],glow,.009);
   plate(p.x,.96,controlZ-.03,.99,.24,Math.PI,p.name,[index?"Enamel / brass · touch to turn":"Bronze / steel · touch to turn"]);
   let target=false;const move=createMotion(0,3.2,3.2),update=(v:number)=>{rotor.rotation.y=v*Math.PI*.72};
   sharedMotion("art:pose:"+p.id,()=>target,value=>{target=value},move.phase,v=>{if(!validMotionPhase(v))return false;if(move.sync(v))update(move.phase().position);return true;});
   interact([.50,.50,.27],{x:p.x,y:.72,z:controlZ},p.name+" · change pose",2.6,q=>artInside(q)&&housePower.on("art"),()=>target=!target);
   return(dt:number)=>{if(housePower.on("art"))update(move(target?1:0,dt));};
 });
 // Rear bas-relief: two large hand-crafted off-white folded wave panels.
 for(const [cx,phase] of [[4.25,0],[9.55,1.4]]){
   box(4.4,2.45,.078,[cx,2.05,B.z2-T-.09],charcoal,.018);
   box(4.32,2.37,.077,[cx,2.05,B.z2-T-.14],chalk,.009);
   const frame=batch.frame(cx,2.05,B.z2-T-.21);
   for(let i=0;i<quality.relief;i++){
     const t=i/(quality.relief-1),x=(t-.5)*4.14,y=.16*Math.sin(t*9+phase),d=.065+.10*(1+Math.sin(t*12+phase));
     frame.add(boxG(4.10/quality.relief,1.92,d),chalk,[x,y,-d/2],[0,.14*Math.sin(t*8),.08*Math.cos(t*9+phase)]);
   }
 }
 for(const p of ART_BENCHES){
   const f=batch.frame(p.x,.014,p.z,p.yaw);
   for(const x of [-1.00,1.00])f.add(rboxG(.10,.34,.66,.018),charcoal,[x,.17,0]);
   f.add(rboxG(2.6,.13,.82,.032),oak,[0,.38,0]);f.add(rboxG(2.48,.10,.74,.04),upholstery,[0,.48,0]);
   block(p.x,p.z,.94,2.60,0,.55);shadow(p.x,.014,p.z,2.8,1.08,p.yaw,"soft");
   if(sit)for(const dz of [-.62,.62])interact([.85,.6,.93],{x:p.x,y:.50,z:p.z+dz},"Gallery viewing bench",2.6,artInside,()=>sit({k:"bench",n:"Gallery bench",x:p.x,y:1.24,z:p.z+dz,yaw:p.yaw,pitch:0,out:{x:p.x+(p.x<B.x?1.25:-1.25),z:p.z+dz,yaw:p.yaw}}));
 }
 return(p:Point,dt:number)=>{
   const c={x:E.x,y:EYE,z:E.z},cross=(q:Point)=>doorCrossing(q,undefined,c,E.width/2);
   const recoverable=progress>.82,remote=recoverable&&Boolean((window as any).partyNearEstateDoor?.(cross));
   const local=doorCrossing(p,previous,c,E.width/2);previous={x:p.x,y:p.y,z:p.z};
   const goal=manualDoorTarget(desired,local,remote,recoverable);
   if(goal!==lastGoal){lastGoal=goal;AU.door(root.localToWorld(new THREE.Vector3(E.x,1.2,E.z)),Boolean(goal));}
   const next=motion(goal,dt);if(next!==progress)applyDoor(next);
   for(const update of installations)update(dt);
 };
}
