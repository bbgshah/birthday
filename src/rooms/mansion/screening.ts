import * as THREE from "three";
import {Batch,boxG,cylG,rboxG} from "../auditorium/prop";
import {broadloom} from "../auditorium/finishes";
import {leatherSurface,paint} from "../auditorium/tex";
import {seatSeamGeometries} from "../auditorium/hall-seat-detail.ts";
import {isMobileScreen} from "../../video-render";
import {sharedMotion} from "../../party-state";
import {createMotion,validMotionPhase} from "../motion";
import {doorCrossing,manualDoorTarget} from "../door-hold.ts";
import {AU} from "../../audio";
import {housePower} from "./power";
import {bakeFixture} from "./light-fixtures";
import {markEstateSunCasterMoved} from "./sun-shadows";
import {createContactShadows} from "./contact-shadows";
import {wettableSurface} from "./wet-surfaces";
import {circuitGlow,type Interact,type Kit,type Seating} from "./kit";
import {EYE,type Point} from "./layout";
import {createScreeningPlayer} from "./screening-player.ts";
import {SCREENING as B,SCREENING_ENTRY as ENTRY,SCREENING_PATH as PATH,SCREENING_SCREEN as SCREEN,SCREENING_SEATS as SEATS,SCREENING_LIGHTS,SCREENING_CONSOLE as CONSOLE,SCREENING_WALL as T,screeningWalls,screeningBlocks,screeningInside,screeningDoorClear,screeningDoorX} from "./screening-layout.ts";

/** Premium independent private cinema on the west-front ground plot. */
export function buildScreening(root:THREE.Group,kit:Kit,interact:Interact,sit?:(spot:Seating)=>void){
 const {batch,box,block,materials:m}=kit,W=B.x2-B.x1,D=B.z2-B.z1,H=B.height;
 const compact=isMobileScreen(navigator),shadow=createContactShadows(batch),inside=(p:Point)=>screeningInside(p);
 const matte=m.linen.clone();matte.color.setHex(0x24252a);matte.roughness=.94;matte.envMap=null;
 const walnut=m.walnut.clone();walnut.color.setHex(0x493125);walnut.roughness=.65;walnut.clearcoat=.10;
 const black=new THREE.MeshStandardMaterial({color:0x111218,roughness:.91});
 const bronze=m.brass.clone();bronze.color.setHex(0x896e4b);bronze.roughness=.45;
 const glow=circuitGlow(new THREE.MeshBasicMaterial({color:0xffd7ad}),"screening");
 const leather=leatherSurface(),seatMat=new THREE.MeshPhysicalMaterial({color:0x33242b,map:leather.color,bumpMap:leather.linear,roughnessMap:leather.linear,bumpScale:.0037,roughness:.55,clearcoat:.13,clearcoatRoughness:.7});
 const thread=new THREE.MeshStandardMaterial({color:0x886d68,roughness:.83}),welt=new THREE.MeshStandardMaterial({color:0x21191e,roughness:.9});
 const carpet=broadloom(),floorMat=new THREE.MeshStandardMaterial({color:0x45404a,map:carpet.color,bumpMap:carpet.linear,roughnessMap:carpet.linear,bumpScale:.0027,roughness:.96});

 // Exact approved footprint and flush connector to the existing court path.
 box(W,.045,D,[B.x,-.015,B.z],m.stone);
 box(PATH.width,.043,PATH.depth,[PATH.x,-.021,PATH.z],wettableSurface(m.stone),.012);
 box(W,.14,D,[B.x,H-.07,B.z],m.limestone,.018);
 box(W-.20,.055,D-.20,[B.x,H-.165,B.z],black);
 for(const wall of screeningWalls()){
  const height=wall.top-wall.bottom;
  box(wall.w,height,wall.d,[wall.x,(wall.bottom+wall.top)/2,wall.z],m.limestone);
  block(wall.x,wall.z,wall.w,wall.d,wall.bottom,wall.top);
 }
 const floor=new THREE.PlaneGeometry(W-2*T,D-2*T),uv=floor.getAttribute("uv");
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*(W-2*T)/1.15,uv.getY(i)*(D-2*T)/1.15);
 batch.add(floor,floorMat,[B.x,.012,B.z],[-Math.PI/2,0,0]);floor.dispose();
 for(const x of [B.x1+T+.018,B.x2-T-.018])box(.036,3.22,D-2*T,[x,1.62,B.z],matte);
 for(const z of [B.z1+T+.022,B.z2-T-.022]){
  const runs=z<B.z?[ [B.x1+T,B.x2-T] ]:[ [B.x1+T,ENTRY.x-ENTRY.width/2-.035],[ENTRY.x+ENTRY.width/2+.035,B.x2-T] ];
  for(const [a,b] of runs){
   if(b-a<.12)continue;
   box(b-a,2.86,.045,[(a+b)/2,1.46,z],matte);
   for(const y of [.16,2.91])box(b-a,.06,.06,[(a+b)/2,y,z+(z<B.z?.035:-.035)],walnut);
   // Diffusion blocks with nonuniform depths and dark gaps, restricted
   // to wall surfaces, clear of the sliding entry and seating aisle.
   const pitch=.34,count=Math.floor((b-a-.12)/pitch);
   for(let i=0;i<count;i++){
    const x=(a+b)/2+(i-(count-1)/2)*pitch,depth=.032+.045*(.5+.5*Math.sin(i*2.17));
    box(.112,2.63,depth,[x,1.52,z+(z<B.z?1:-1)*(.024+depth/2)],walnut);
   }
  }
 }
 // Matte absorptive screen wall and compact rear acoustic ceiling panels.
 box(.045,2.96,D-2*T-.06,[B.x1+T+.023,1.51,B.z],black);
 for(let i=0;i<6;i++){
  const x=B.x1+.72+i*.74;
  box(.56,.11,D-2*T-.16,[x,H-.235,B.z],matte,.016);
  box(.035,.027,D-2*T-.24,[x+.276,H-.304,B.z],bronze);
 }
 for(const s of [-1,1]){
  const z=B.z+s*(SCREEN.width/2+.095);
  box(.13,1.18,.127,[SCREEN.x-.03,1.43,z],black,.018);
  box(.014,1.04,.112,[SCREEN.x+.042,1.43,z],matte);
 }
 const screenMaterial=new THREE.MeshBasicMaterial({color:0x000000,toneMapped:false});
 const screen=new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.width,SCREEN.height),screenMaterial);
 screen.name="Private local screening screen";screen.position.set(SCREEN.x,SCREEN.bottom+SCREEN.height/2,SCREEN.z);screen.rotation.y=Math.PI/2;root.add(screen);

 // Flush opaque sliding acoustic door. Its physical rail is inside the
 // new pavilion; the authored court path is only connected, never cut.
 const leafRoot=new THREE.Group(),leaf=new Batch();leafRoot.name="Screening acoustic sliding door";
 leafRoot.position.set(ENTRY.x,0,B.z2-T-.02);root.add(leafRoot);
 leaf.add(rboxG(ENTRY.width+.018,ENTRY.height,.094,.022),walnut,[0,ENTRY.height/2,0]);
 for(const z of [-.051,.051]){
  leaf.add(boxG(ENTRY.width-.09,ENTRY.height-.10,.014),matte,[0,ENTRY.height/2,z]);
  leaf.rod([ENTRY.width/2-.16,.98,z],[ENTRY.width/2-.16,1.34,z],.023,bronze,10);
  for(const y of [.12,ENTRY.height-.12])leaf.add(boxG(ENTRY.width-.055,.023,.012),bronze,[0,y,z*1.15]);
 }
 leaf.flush(leafRoot,"Opaque acoustic leaf");
 box(ENTRY.width+ENTRY.travel+.12,.075,.145,[ENTRY.x-ENTRY.travel/2,ENTRY.height+.047,B.z2-T-.025],m.iron,.016);
 box(ENTRY.width+.04,.011,.105,[ENTRY.x,.012,B.z2-T-.025],m.hardware,.006);
 const motion=createMotion(0,1.05,1.16);let requested=false,progress=0,previous:Point|undefined,lastSound=0;
 const apply=(value:number)=>{progress=value;leafRoot.position.x=screeningDoorX(value);markEstateSunCasterMoved("screening");};
 sharedMotion("door:screening",()=>requested,v=>{requested=v;},motion.phase,value=>{if(!validMotionPhase(value))return false;if(motion.sync(value))apply(motion.phase().position);return true;});
 block(ENTRY.x,B.z2-.10,ENTRY.width,.22,0,ENTRY.height,()=>screeningDoorClear(progress));
 interact([ENTRY.width,ENTRY.height,.46],{x:ENTRY.x,y:1.24,z:ENTRY.z},"Private screening entrance",2.9,
  p=>Math.abs(p.y-EYE)<.62&&Math.abs(p.z-ENTRY.z)<2.9,()=>{requested=!requested;});
 function doorStep(p:Point,dt:number){
  const center={x:ENTRY.x,y:EYE,z:ENTRY.z},cross=(q:Point)=>doorCrossing(q,undefined,center,ENTRY.width/2),recoverable=progress>.82;
  const remote=recoverable&&Boolean((window as unknown as {partyNearEstateDoor?:(test:(q:Point)=>boolean)=>boolean}).partyNearEstateDoor?.(cross));
  const local=doorCrossing(p,previous,center,ENTRY.width/2);previous={...p};
  const goal=manualDoorTarget(requested,local,remote,recoverable);
  if(goal!==lastSound){lastSound=goal;AU.door(new THREE.Vector3(ENTRY.x,1.2,ENTRY.z),Boolean(goal));}
  const next=motion(goal,dt);if(next!==progress)apply(next);
 }
 const sign=paint(512,112,(c,w,h)=>{c.fillStyle="#201e22";c.fillRect(0,0,w,h);c.strokeStyle="#967b54";c.lineWidth=3;c.strokeRect(5,5,w-10,h-10);c.textAlign="center";c.fillStyle="#ebd4b5";c.font="600 30px sans-serif";c.fillText("WEST  ·  PRIVATE SCREENING",w/2,68,484);});
 batch.add(new THREE.PlaneGeometry(2.34,.30),new THREE.MeshBasicMaterial({map:sign}),[ENTRY.x,2.86,B.z2+.007]);

 // Directional warm practicals face the aisle and timber slats rather
 // than the movie surface; their independent branch is baked on phones.
 for(const {x,y,z} of SCREENING_LIGHTS){
  box(.31,.10,.23,[x,y+.055,z],black,.017);
  box(.23,.017,.15,[x,y,z],bronze,.008);
  box(.18,.012,.105,[x,y-.011,z],glow,.006);
  const light=bakeFixture(new THREE.SpotLight(0xffd9b2,9,4.1,.55,.76,2),"fixed");light.userData.screening=true;
  light.position.set(x,y-.025,z);light.target.position.set(x+.3,.35,z);root.add(light,light.target);
 }
 const switchX=2.58,switchZ=B.z2-T-.07;
 box(.19,.25,.046,[switchX,1.18,switchZ],m.hardware,.02);
 box(.087,.075,.028,[switchX,1.18,switchZ-.034],glow,.008);
 interact([.27,.32,.22],{x:switchX,y:1.18,z:switchZ},"Screening room lights",2.2,inside,()=>housePower.toggle("screening"));

 // Three native seats: real collision envelopes, the shared leather grain
 // and sewn cushion detail; the seat callback uses the existing controls.
 const seams=seatSeamGeometries(compact);
 const seatBlocks=screeningBlocks().filter(b=>b.top===1.48);
 for(const [i,{x,z}] of SEATS.entries()){
  const f=batch.frame(x,.016,z,-Math.PI/2);
  f.add(rboxG(.66,.055,.84,.027),black,[0,.03,0]);
  f.add(rboxG(.22,.28,.36,.05),black,[0,.18,-.03]);
  f.add(rboxG(.58,.16,.60,.06),seatMat,[0,.44,.05],[-.06,0,0]);
  const cushion=f.frame(0,.44,.05,0,-.06);
  for(const [g,mat] of [[seams.cushion.welt,welt],[seams.cushion.thread,thread]] as const)cushion.add(g,mat,[0,.081,0],[-Math.PI/2,0,0]);
  f.add(rboxG(.48,.11,.30,.045),seatMat,[0,.27,.39],[.14,0,0]);
  const back=f.frame(0,.52,-.30,0,-.17);
  back.add(rboxG(.58,.8,.16,.07),seatMat,[0,.4,0]);
  back.add(rboxG(.46,.26,.075,.035),seatMat,[0,.36,.095]);back.add(rboxG(.48,.25,.15,.06),seatMat,[0,.88,0]);
  for(const [g,mat] of [[seams.lumbar.welt,welt],[seams.lumbar.thread,thread]] as const)back.add(g,mat,[0,.36,.133]);
  for(const [g,mat] of [[seams.head.welt,welt],[seams.head.thread,thread]] as const)back.add(g,mat,[0,.88,.076]);
  back.add(rboxG(.49,.68,.047,.02),walnut,[0,.40,-.082]);
  for(const s of [-1,1]){
   f.add(rboxG(.098,.52,.59,.032),walnut,[s*.32,.32,0]);
   f.add(boxG(.103,.023,.59),bronze,[s*.32,.584,0]);
   f.add(rboxG(.10,.105,.62,.04),seatMat,[s*.32,.649,0]);
   f.add(cylG(.047,.047,.014,16),black,[s*.32,.709,-.10]);
   back.add(rboxG(.083,.57,.12,.038),seatMat,[s*.244,.39,.089]);
   f.rod([s*.37,.65,-.23],[s*.37,.65,.23],.003,welt,6);
  }
  const b=seatBlocks[i];block(b.x,b.z,b.w,b.d,b.bottom,b.top);
  shadow(x,.012,z,1.23,1.1,-Math.PI/2,"soft");
  if(sit)interact([1.0,1.18,.82],{x,y:.60,z},"Sit in private screening",2.9,inside,()=>sit({k:"bench",n:`Private screening seat ${i+1}`,x:x-.05,y:1.15,z,yaw:Math.PI/2,pitch:.12,out:{x:x+1.02,z,yaw:Math.PI/2}}));
 }
 for(const part of Object.values(seams)){part.welt.dispose();part.thread.dispose();}

 // Rear local-media console, deliberately separate from auditorium studio.
 box(CONSOLE.w,.91,CONSOLE.d,[CONSOLE.x,.455,CONSOLE.z],walnut,.04);
 box(CONSOLE.w+.02,.075,CONSOLE.d+.025,[CONSOLE.x,.948,CONSOLE.z],black,.015);
 block(CONSOLE.x,CONSOLE.z,CONSOLE.w,CONSOLE.d,0,1.04);
 const statusCanvas=document.createElement("canvas");statusCanvas.width=512;statusCanvas.height=160;
 const ink=statusCanvas.getContext("2d")!,statusMap=new THREE.CanvasTexture(statusCanvas);statusMap.colorSpace=THREE.SRGBColorSpace;
 let currentStatus="";
 function status(text:string){if(text===currentStatus)return;currentStatus=text;ink.fillStyle="#11161b";ink.fillRect(0,0,512,160);ink.fillStyle="#c7b08b";ink.font="600 25px sans-serif";ink.textAlign="center";ink.fillText("PRIVATE SCREENING / LOCAL INPUT",256,35,475);ink.fillStyle="#9fc4be";ink.font="bold 28px monospace";ink.fillText(text,256,84,480);ink.fillStyle="#b4a58f";ink.font="600 22px sans-serif";for(const [i,label] of ["OPEN","PLAY","CLEAR"].entries())ink.fillText(label,85+i*171,141);statusMap.needsUpdate=true;}
 const statusMesh=new THREE.Mesh(new THREE.PlaneGeometry(CONSOLE.d-.08,.36),new THREE.MeshBasicMaterial({map:statusMap,toneMapped:false}));
 statusMesh.position.set(CONSOLE.x-CONSOLE.w/2-.008,.65,CONSOLE.z);statusMesh.rotation.y=-Math.PI/2;root.add(statusMesh);
 const player=createScreeningPlayer(screenMaterial,status);
 for(const [i,fn] of [player.open,player.toggle,player.clear].entries()){
  const z=CONSOLE.z+(i-1)*.40,x=CONSOLE.x-CONSOLE.w/2-.035,y=.890;
  box(.046,.068,.207,[x,y,z],bronze,.007);box(.019,.047,.155,[x-.026,y,z],black,.006);
  interact([.19,.14,.25],{x,y,z},["Open local screening media","Play or pause screening","Clear local screening media"][i],2.2,inside,fn);
 }
 interact([.10,SCREEN.height,SCREEN.width],{x:SCREEN.x,y:SCREEN.bottom+SCREEN.height/2,z:SCREEN.z},"Private screen · play or pause",4.9,inside,player.toggle);
 return {step(p:Point,dt:number){doorStep(p,dt);player.step(p);},update(camera:THREE.Camera){player.update(camera.position);}};
}
