import * as THREE from "three";
import {boxG,cylG,rboxG} from "../auditorium/prop";
import {linenSurface} from "../auditorium/tex";
import {audioVolume} from "../../audio-model.ts";
import {housePower} from "./power";
import {bakeFixture} from "./light-fixtures";
import {createContactShadows} from "./contact-shadows";
import {wettableSurface} from "./wet-surfaces";
import {circuitGlow,type Interact,type Kit,type Seating} from "./kit";
import {type Point} from "./layout";
import {createScreeningPlayer} from "./screening-player.ts";
import {TERRACE as B,TERRACE_ENTRY as ENTRY,TERRACE_SCREEN as SCREEN,TERRACE_SEATS as SEATS,TERRACE_CONSOLE as CONSOLE,TERRACE_LIGHTS,TERRACE_PLANTERS,terraceBlocks,terraceInside} from "./terrace-layout.ts";

export function buildCinemaTerrace(root:THREE.Group,kit:Kit,interact:Interact,sit?:(spot:Seating)=>void){
 const {batch,box,block,materials:m}=kit;
 const shadow=createContactShadows(batch),inside=(p:Point)=>terraceInside(p);
 const stone=wettableSurface(m.stone),dark=new THREE.MeshStandardMaterial({color:0x2b353a,roughness:.77,metalness:.08});
 const bronze=m.brass.clone();bronze.color.setHex(0x936443);bronze.roughness=.54;
 const fabric=linenSurface(),cushion=new THREE.MeshPhysicalMaterial({color:0x8d8880,map:fabric.color,roughnessMap:fabric.linear,bumpMap:fabric.linear,bumpScale:.003,roughness:.84,clearcoat:.02});
 const piping=new THREE.MeshStandardMaterial({color:0xb4a799,roughness:.82});
 const leaf=new THREE.MeshStandardMaterial({color:0x425e4b,roughness:.94});
 const leafGeometry=new THREE.SphereGeometry(.17,6,4);
 const soil=new THREE.MeshStandardMaterial({color:0x4b3b27,roughness:1});
 const seam=new THREE.MeshStandardMaterial({color:0x7a6e60,roughness:.93});
 const glow=circuitGlow(new THREE.MeshBasicMaterial({color:0xffd0a2}),"terrace");
 // Flush open-air stone court; the existing campus connector reaches the
 // entry without a threshold. Metric shallow joints preserve silhouettes.
 box(B.x2-B.x1,.045,B.z2-B.z1,[B.x,-.018,B.z],stone,.012);
 for(let x=B.x1+1.4;x<B.x2-.3;x+=1.4)box(.014,.006,11.92,[x,.007,B.z],seam);
 for(let z=B.z1+1.2;z<B.z2-.3;z+=1.2)box(13.92,.006,.014,[B.x,.007,z],seam);
 box(ENTRY.width,.012,.40,[ENTRY.x,.014,ENTRY.z-.22],bronze,.004);
 // North screen is weatherproof, hooded and acoustically separate from B.
 const s=SCREEN,cy=s.bottom+s.height/2;
 box(s.width+.44,B.height,.53,[s.x,B.height/2,s.z-.13],dark,.045);
 box(s.width+.28,s.height+.24,.065,[s.x,cy,s.z+.156],bronze,.022);
 box(s.width+.47,.21,.78,[s.x,s.bottom+s.height+.17,s.z+.015],dark,.03);
 const screenMat=new THREE.MeshBasicMaterial({color:0x000000,toneMapped:false});
 const display=new THREE.Mesh(new THREE.PlaneGeometry(s.width,s.height),screenMat);
 display.position.set(s.x,cy,s.z+.196);root.add(display);
 for(const sign of [-1,1]){
  const x=s.x+sign*(s.width/2-.29);
  box(.34,.68,.22,[x,.41,s.z+.21],dark,.03);
  for(let j=0;j<12;j++)box(.27,.012,.017,[x,.15+j*.046,s.z+.33],m.iron);
 }
 box(s.width-.20,.045,.045,[s.x,.71,s.z+.165],glow,.008);
 // All graphics are geometry-native and share materials. The bespoke
 // weatherproof loungers have slatted powdercoat frames, tapered cushions,
 // piping and cup recesses; two generous aisles remain clear.
 for(const [i,{x,z}] of SEATS.entries()){
  const f=batch.frame(x,0,z);
  for(const a of [-1,1]){
   for(const b of [-1,1])f.add(rboxG(.075,.40,.075,.013),dark,[a*.43,.20,b*.53]);
   f.rod([a*.43,.38,-.53],[a*.43,.38,.61],.035,bronze,8);
   f.add(rboxG(.13,.10,1.15,.035),dark,[a*.51,.71,-.03]);
   f.add(cylG(.058,.058,.014,16),m.iron,[a*.51,.766,-.42]);
   f.rod([a*.40,.41,.52],[a*.40,1.21,.67],.043,dark,8);
  }
  for(let j=0;j<7;j++)f.add(boxG(.83,.04,.083),m.walnut,[0,.385,-.45+j*.14]);
  f.add(rboxG(.86,.15,1.04,.063),cushion,[0,.50,-.06],[-.035,0,0]);
  f.add(rboxG(.84,.74,.13,.055),cushion,[0,.87,.53],[-.19,0,0]);
  f.add(rboxG(.69,.23,.14,.065),cushion,[0,1.16,.582],[-.19,0,0]);
  f.rod([-.39,.576,-.48],[.39,.576,-.48],.009,piping,6);
  f.rod([-.39,.65,.595],[-.39,1.17,.68],.008,piping,6);
  f.rod([.39,.65,.595],[.39,1.17,.68],.008,piping,6);
  shadow(x,.018,z,1.30,1.65,-Math.PI/2,"soft");
  if(sit)interact([1.13,1.32,1.5],{x,y:.66,z},"Sit on cinema terrace",2.8,inside,()=>sit({k:"bench",n:`Cinema terrace lounger ${i+1}`,x,y:1.15,z:z-.05,yaw:0,pitch:.07,out:{x,z:z-1.16,yaw:0}}));
 }
 for(const p of TERRACE_PLANTERS){
  box(p.w,.64,p.d,[p.x,.32,p.z],dark,.035);
  box(p.w-.11,.045,p.d-.12,[p.x,.66,p.z],soil,.012);
  box(p.w+.025,.05,p.d+.025,[p.x,.69,p.z],bronze,.013);
  for(let j=0;j<5;j++){
   const z=p.z-.8+j*.4;
   for(let k=0;k<5;k++){
    const phase=k*Math.PI*2/5;
    batch.add(leafGeometry,leaf,[p.x+.19*Math.cos(phase),.77+.11*Math.sin(phase*2+j),z+.16*Math.sin(phase)],[0,phase,.3]);
   }
  }
  shadow(p.x,.016,p.z,p.w+.25,p.d+.2,-Math.PI/2,"soft");
 }
 leafGeometry.dispose();
 // Deep-shielded bollard/practical spots. No live lights survive runtime;
 // fixed radiance is captured in the directional mobile bake.
 for(const p of TERRACE_LIGHTS){
  const inward=p.x<B.x?1:-1;
  batch.add(cylG(.055,.073,p.y,12),dark,[p.x,p.y/2,p.z]);
  box(.38,.16,.25,[p.x+inward*.10,p.y,p.z],dark,.035);
  box(.29,.023,.17,[p.x+inward*.11,p.y-.086,p.z],glow,.018);
  const lamp=bakeFixture(new THREE.SpotLight(0xffd8ac,8.3,5,.92,.70,2),"fixed");
  lamp.position.set(p.x+inward*.10,p.y-.11,p.z);lamp.target.position.set(p.x+inward*2.15,.16,p.z-.12);
  lamp.userData.terrace=true;root.add(lamp,lamp.target);
 }
 for(const b of terraceBlocks())block(b.x,b.z,b.w,b.d,b.bottom,b.top);
 // Rear media kiosk has clearly labelled physical touch targets and a
 // separate power branch. Private user files never leave the browser.
 const c=CONSOLE;
 box(c.w,.95,c.d,[c.x,.475,c.z],dark,.05);
 box(c.w+.07,.10,c.d+.07,[c.x,.999,c.z],bronze,.03);
 const canvas=document.createElement("canvas");canvas.width=512;canvas.height=160;const ctx=canvas.getContext("2d")!;
 const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=THREE.LinearFilter;
 const panel=new THREE.Mesh(new THREE.PlaneGeometry(c.w-.10,.40),new THREE.MeshBasicMaterial({map,toneMapped:false}));
 panel.position.set(c.x,.75,c.z+c.d/2+.012);root.add(panel);
 let prev="";
 function status(text:string){if(text===prev)return;prev=text;ctx.fillStyle="#0f1c23";ctx.fillRect(0,0,512,160);
  ctx.textAlign="center";ctx.font="bold 27px sans-serif";ctx.fillStyle="#d6b78f";ctx.fillText("OPEN-AIR CINEMA / LOCAL MEDIA",256,32,480);
  ctx.font="bold 25px monospace";ctx.fillStyle="#b7e0dc";ctx.fillText(text,256,80,480);
  ctx.font="bold 22px sans-serif";ctx.fillStyle="#c3bab0";["OPEN","PLAY","CLEAR","POWER"].forEach((s,i)=>ctx.fillText(s,64+i*128,139));map.needsUpdate=true;
 }
 const player=createScreeningPlayer(screenMat,status,{inside,powered:()=>housePower.on("terrace"),inputLabel:"Open local cinema terrace media",volume:()=>.76*audioVolume(window.AV?.mediaVol)*audioVolume(window.AV?.vol)});
 for(const [i,fn] of [player.open,player.toggle,player.clear,()=>housePower.toggle("terrace")].entries()){
  const x=c.x+(i-1.5)*.31,z=c.z+c.d/2+.037,y=.91;
  box(.24,.075,.048,[x,y,z],bronze,.010);
  box(.19,.050,.023,[x,y,z+.031],i===3?glow:dark,.008);
  interact([.26,.15,.18],{x,y,z},["Open local terrace media","Play or pause terrace","Clear terrace media","Terrace supply"][i],2.2,inside,fn);
 }
 interact([s.width,s.height,.10],{x:s.x,y:cy,z:s.z+.21},"Cinema terrace screen · play or pause",5.5,inside,player.toggle);
 return {step(p:Point){panel.visible=housePower.on("terrace");player.step(p);},update(camera:THREE.Camera){player.update(camera.position);}};
}
