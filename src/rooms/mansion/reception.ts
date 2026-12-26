import * as THREE from "three";
import {boxG,cylG,rboxG} from "../auditorium/prop";
import {paint} from "../auditorium/tex";
import {createReceptionPanel} from "../../reception-panel.ts";
import {installReceptionSchedule} from "../../reception-schedule.ts";
import {rainGlassPane,rainExposedGlass} from "./glass-rain";
import {createContactShadows} from "./contact-shadows";
import {slidingGlassDoor} from "./sliding-door";
import {bakeFixture} from "./light-fixtures";
import {circuitGlow,type Interact,type Kit,type Seating} from "./kit";
import {housePower} from "./power";
import {EYE,within,type Point} from "./layout";
import {isMobileScreen} from "../../video-render";
import {RECEPTION as B,RECEPTION_ENTRY as E,RECEPTION_DESK as D,RECEPTION_SEATS as S,RECEPTION_TABLE as T,RECEPTION_LIGHTS as L,receptionWalls,receptionDetailBudget} from "./reception-layout.ts";
export function buildReception(root:THREE.Group,kit:Kit,interact:Interact,sit?:(spot:Seating)=>void){
 const {batch,box,block,materials:m}=kit,w=B.x2-B.x1,d=B.z2-B.z1,budget=receptionDetailBudget(isMobileScreen(navigator));
 const shadow=createContactShadows(batch),inside=(p:Point)=>Math.abs(p.y-EYE)<.62&&within(B,p.x,p.z);
 const timber=m.walnut.clone();timber.color.setHex(0x5b4538);
 const bronze=new THREE.MeshPhysicalMaterial({color:0x8b7652,roughness:.43,metalness:.73,clearcoat:.21,envMap:m.steel.envMap,userData:{estateReflection:"finish"}});
 const fabric=m.linen.clone();fabric.color.setHex(0x738786);
 const glow=circuitGlow(new THREE.MeshBasicMaterial({color:0xffe4bd}),"reception");
 box(w+.04,.055,d+.04,[B.x,-.018,B.z],m.limestone,.014);
 const floor=new THREE.PlaneGeometry(w,d),uv=floor.getAttribute("uv");for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/28,uv.getY(i)*d/30);
 batch.add(floor,m.marble,[B.x,.018,B.z],[-Math.PI/2,0,0]);floor.dispose();
 for(const wall of receptionWalls()){
  const along=wall.axis==="x",span=wall.to-wall.from,mid=(wall.from+wall.to)/2,f=batch.frame(along?0:wall.at,0,along?wall.at:0,along?0:-Math.PI/2);
  if(wall.solid){f.add(boxG(span,B.height,.23),m.limestone,[mid,B.height/2,0]);for(let i=0;i<budget.slats;i++)f.add(rboxG(span/budget.slats*.72,2.94,.055,.007),timber,[wall.from+(i+.5)*span/budget.slats,1.66,.155]);}
  else{
   f.add(boxG(span,.38,.22),m.limestone,[mid,.19,0]);f.add(boxG(span,.12,.18),bronze,[mid,B.height-.08,0]);
   const n=Math.ceil(span/2.2),step=span/n;
   for(let i=0;i<n;i++){const u=wall.from+i*step;f.add(rainGlassPane(step-.072,B.height-.55,u+wall.at),rainExposedGlass(m.visionGlass),[u+step/2,1.98,0]);f.add(boxG(.075,B.height-.39,.16),bronze,[u,2.0,0]);}
   f.add(boxG(.075,B.height-.39,.16),bronze,[wall.to,2,0]);
  }
  block(along?mid:wall.at,along?wall.at:mid,along?span:.24,along?.24:span,0,B.height);
 }
 const door=slidingGlassDoor(root,kit,interact,E.x,E.z,E.width,"Guest reception entrance");
 box(E.width,.11,B.height-2.79>0?.13:.11,[E.x,2.85,E.z],bronze);batch.add(rainGlassPane(E.width-.06,B.height-2.91,E.x+E.z),rainExposedGlass(m.visionGlass),[E.x,(2.91+B.height)/2,E.z]);
 box(w+.18,.2,d+.18,[B.x,B.height+.10,B.z],m.limestone,.025);
 for(let i=0;i<7;i++)box(w-.44,.14,.115,[B.x,B.height-.075,B.z1+.75+i*1.75],timber,.013);
 for(const x of [B.x1+.25,B.x2-.25])box(.09,.03,d-.45,[x,B.height-.19,B.z],glow,.008);
 for(const p of L){box(.50,.12,.50,[p.x,p.y+.06,p.z],bronze,.04);box(.43,.025,.43,[p.x,p.y-.015,p.z],glow,.025);const light=bakeFixture(new THREE.PointLight(0xffdfb5,15,5.0),"fixed");light.position.set(p.x,p.y-.08,p.z);light.userData.reception=true;root.add(light);}
 // Precisely spaced fluted desk front, stone waterfall returns, recessed plinth.
 box(D.width,D.depth*.84,D.depth,[D.x,.51,D.z],timber,.045);box(D.width+.13,.095,D.depth+.15,[D.x,1.015,D.z],m.stone,.035);
 box(D.width-.14,.095,D.depth-.12,[D.x,.074,D.z],bronze,.027);
 for(let i=0;i<budget.slats;i++){const pitch=(D.width-.22)/budget.slats;box(pitch*.65,.84,.067,[D.x-D.width/2+.11+(i+.5)*pitch,.52,D.z+D.depth/2+.02],timber,.01);}
 box(D.width-.19,.03,.04,[D.x,.87,D.z+D.depth/2+.05],glow,.007);
 block(D.x,D.z,D.width+.15,D.depth+.17,0,1.08);shadow(D.x,.018,D.z,D.width+.48,D.depth+.48,0,"base");
 const sign=paint(budget.signSize,budget.signSize/4,(c,w,h)=>{c.fillStyle="#283c42";c.fillRect(0,0,w,h);c.strokeStyle="#d4b987";c.lineWidth=4;c.strokeRect(6,6,w-12,h-12);c.fillStyle="#efdcba";c.textAlign="center";c.font=`600 ${h*.24}px system-ui`;c.fillText("GUEST RECEPTION",w/2,h*.43);c.font=`500 ${h*.15}px system-ui`;c.fillText("ESTATE DIRECTORY  ·  PRIVATE PARTY PLANNING",w/2,h*.69);});
 box(4.36,.95,.085,[B.x,2.43,B.z1+.19],bronze,.015);batch.add(new THREE.PlaneGeometry(4.28,.88),new THREE.MeshBasicMaterial({map:sign}),[B.x,2.43,B.z1+.238]);
 box(3.55,.46,.06,[B.x,3.46,E.z+.135],bronze,.014);batch.add(new THREE.PlaneGeometry(3.47,.41),new THREE.MeshBasicMaterial({map:sign}),[B.x,3.46,E.z+.169]);
 const display=paint(512,256,(c,w,h)=>{c.fillStyle="#15262c";c.fillRect(0,0,w,h);c.fillStyle="#dac89e";c.font="600 31px system-ui";c.fillText("ESTATE DIRECTORY",25,48);c.font="500 20px system-ui";c.fillStyle="#d4e8e8";for(const [i,t] of ["Search all rooms","Set House Map guidance","Plan a local party","Tap this reception screen"].entries())c.fillText(t,25,95+i*37);});
 const monitor=batch.frame(D.x,1.19,D.z+.08);monitor.add(rboxG(.73,.46,.06,.018),m.iron,[0,.14,0],[-.15,0,0]);monitor.add(new THREE.PlaneGeometry(.69,.42),new THREE.MeshBasicMaterial({map:display}),[0,.14,.033],[-.15,0,0]);monitor.add(boxG(.12,.15,.12),bronze,[0,-.07,-.02]);monitor.add(rboxG(.34,.026,.23,.01),m.iron,[0,-.116,0]);
 installReceptionSchedule();const panel=createReceptionPanel();interact([1.5,.8,.55],{x:D.x,y:1.33,z:D.z+.37},"Open reception directory screen",3.0,p=>inside(p)&&housePower.on("reception"),panel.open);
 // Low guest seating with real clearance and native seat interaction.
 for(const s of S){
  const frame=batch.frame(s.x,.02,s.z,s.yaw);
  frame.add(rboxG(.92,.20,.84,.045),timber,[0,.29,0]);frame.add(rboxG(.83,.16,.75,.065),fabric,[0,.46,0]);frame.add(rboxG(.92,.67,.155,.065),fabric,[0,.80,.355],[.12,0,0]);
  for(const side of [-1,1])frame.add(rboxG(.11,.22,.69,.025),bronze,[side*.46,.64,0]);
  block(s.x,s.z,.9,1.0,0,1.20);shadow(s.x,.018,s.z,1.08,1.13,s.yaw,"soft");
  if(sit)interact([.88,.8,.92],{x:s.x,y:.55,z:s.z},"Reception guest chair",2.3,inside,()=>sit({k:"bench",n:"Reception guest chair",x:s.x,y:1.16,z:s.z,yaw:s.yaw,pitch:0,out:{x:s.outX,z:s.outZ,yaw:s.yaw}}));
 }
 box(T.width,.06,T.depth,[T.x,.51,T.z],m.stone,.035);for(const side of [-1,1])box(.18,.5,.66,[T.x+side*.73,.26,T.z],timber,.025);block(T.x,T.z,T.width,T.depth,0,.55);shadow(T.x,.018,T.z,T.width+.25,T.depth+.25,0,"soft");
 // Planter vessels add handcrafted material depth without additional textures.
 for(const x of [1,12.8]){const z=48.1;batch.add(cylG(.31,.245,.49,budget.segments),bronze,[x,.265,z]);batch.add(cylG(.27,.27,.02,budget.segments),m.rubber,[x,.51,z]);for(let i=0;i<7;i++){const a=i*2.4;batch.rod([x,.51,z],[x+.22*Math.cos(a),.9+(i%3)*.12,z+.22*Math.sin(a)],.016,timber,6);batch.add(new THREE.SphereGeometry(.102,8,6),fabric,[x+.22*Math.cos(a),.95+(i%3)*.12,z+.22*Math.sin(a)],[.4,a,.35],[.7,1.7,.42]);}block(x,z,.66,.66,0,1.23);}
 box(.20,.22,.065,[E.x+1.65,1.2,E.z-.15],bronze,.012);box(.12,.12,.075,[E.x+1.65,1.2,E.z-.15],glow,.01);
 interact([.35,.38,.35],{x:E.x+1.65,y:1.2,z:E.z-.16},"Reception lights",2.6,inside,()=>housePower.toggle("reception"));
 return (p:Point,dt:number)=>{door(p,dt);if(panel.visible()&&(!inside(p)||!housePower.on("reception")))panel.close();};
}
