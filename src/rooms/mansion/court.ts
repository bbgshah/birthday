import {confirmGameReset} from "../../game-feedback.ts";
import * as THREE from "three";
import {createContactShadows} from "./contact-shadows";
import { cylG,rboxG } from "../auditorium/prop";
import { paint,rng,leatherSurface } from "../auditorium/tex";
import { partyAction,sharedPanel } from "../../party-state";
import { bakeFixture } from "./light-fixtures";
import { circuitGlow,type Interact,type Kit,type Seating } from "./kit";
import { EYE,within,type Point } from "./layout";
import { housePower } from "./power";
import { wettableSurface } from "./wet-surfaces";
import { COURT as B,COURT_ENTRY as ENTRY,COURT_PATH as PATH,HOOP,SHOT,BALL_RADIUS,COURT_LIGHTS } from "./court-layout.ts";
import { courtPower,createCourtShot } from "./court-shot.ts";

export function buildCourt(root:THREE.Group,kit:Kit,interact:Interact,sit?:(spot:Seating)=>void){
  const {batch,box,block,materials:m}=kit,W=B.x2-B.x1,D=B.z2-B.z1,H=HOOP;
  const shadow=createContactShadows(batch);
  const inside=(p:Point)=>Math.abs(p.y-EYE)<.65&&within(B,p.x,p.z);
  const grain=paint(128,128,(c,w,h)=>{
    c.fillStyle="#a1a19e";c.fillRect(0,0,w,h);
    const random=rng(702);
    for(let i=0;i<1800;i++){c.fillStyle=i%2?"#d8d8d522":"#333f432e";c.fillRect(random()*w,random()*h,1.1+random()*1.4,1.1+random()*1.4);}
  },false);
  grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.repeat.set(8,7);
  const court=new THREE.MeshStandardMaterial({color:0x366b75,map:grain,roughness:.89,bumpMap:grain,bumpScale:.003,userData:{weatherSurface:"turf"}});
  const key=new THREE.MeshStandardMaterial({color:0x304c61,roughness:.89,map:grain,bumpMap:grain,bumpScale:.003,userData:{weatherSurface:"turf"}});
  const leather=leatherSurface();
  const ballMat=new THREE.MeshPhysicalMaterial({color:0xb9662e,map:leather.color,roughnessMap:leather.linear,bumpMap:leather.linear,bumpScale:.003,roughness:.72,clearcoat:.12});
  const line=m.trim;
  box(W+.18,.073,D+.18,[B.x,-.015,B.z],m.limestone,.026);
  box(W,.035,D,[B.x,.025,B.z],court,.01);
  box(5.35,.008,3.45,[B.x1+2.87,.049,B.z],key);
  box(PATH.width,.052,PATH.depth,[PATH.x,-.011,PATH.z],wettableSurface(m.stone),.025);
  for(const side of [-1,1]){
    box(W-.24,.008,.055,[B.x,.053,B.z+side*(D/2-.12)],line);
    box(.055,.008,D-.24,[B.x+side*(W/2-.12),.053,B.z],line);
    box(5.35,.009,.055,[B.x1+2.87,.054,B.z+side*1.72],line);
    box(PATH.width,.024,.066,[PATH.x,.015,PATH.z+side*(PATH.depth/2-.06)],m.trim,.008);
  }
  box(.055,.009,3.45,[B.x1+5.55,.054,B.z],line);
  batch.add(new THREE.RingGeometry(4.55,4.61,60,1,-Math.PI/2,Math.PI),line,[H.x,.054,H.z],[-Math.PI/2,0,0]);
  batch.add(new THREE.RingGeometry(1.72,1.77,42,1,-Math.PI/2,Math.PI),line,[B.x1+5.55,.055,B.z],[-Math.PI/2,0,0]);
  batch.add(new THREE.RingGeometry(.29,.33,32),m.brass,[SHOT.x,.055,SHOT.z],[-Math.PI/2,0,0]);

  // Regulation-height glass board, steel support, actual circular rim and woven net.
  box(.48,.13,.55,[-16.74,.067,H.z],m.limestone,.05);
  box(.13,3.74,.13,[-16.74,1.87,H.z],m.steel,.018);
  batch.rod([-16.74,3.68,H.z],[-15.98,3.68,H.z],.048,m.steel,12);
  batch.rod([-16.74,2.70,H.z],[-15.98,3.25,H.z],.032,m.steel,12);
  const boardX=-15.92;
  box(.055,1.14,1.83,[boardX,3.48,H.z],m.visionGlass,.018);
  for(const yy of [2.93,4.03])box(.064,.055,1.85,[boardX,yy,H.z],m.hardware);
  for(const zz of [-.90,.90])box(.064,1.16,.055,[boardX,3.48,H.z+zz],m.hardware);
  for(const yy of [3.19,3.64])box(.012,.036,.59,[boardX+.036,yy,H.z],line);
  for(const zz of [-.295,.295])box(.012,.47,.036,[boardX+.036,3.41,H.z+zz],line);
  const rimMat=new THREE.MeshStandardMaterial({color:0xc65d2c,roughness:.34,metalness:.45});
  batch.rod([boardX+.04,H.y,H.z],[H.x-.225,H.y,H.z],.028,rimMat,10);
  batch.add(new THREE.TorusGeometry(H.radius,.022,10,48),rimMat,[H.x,H.y,H.z],[-Math.PI/2,0,0]);
  for(let i=0;i<14;i++){
    const a=i*Math.PI*2/14,b=(i+.5)*Math.PI*2/14;
    const at=(t:number,angle:number)=>[H.x+Math.cos(angle)*(.225-.11*t),H.y-.42*t,H.z+Math.sin(angle)*(.225-.11*t)] as [number,number,number];
    batch.rod(at(0,a),at(.52,b),.0045,line,5);batch.rod(at(.52,b),at(1,a),.0045,line,5);
  }
  shadow(-16.74,.043,H.z,.75,.82,0,"base");
  block(-16.74,H.z,.48,.55,0,3.8);
  const glow=circuitGlow(new THREE.MeshBasicMaterial({color:0xffe9cf}),"court");
  for(const p of COURT_LIGHTS){
    box(.28,.16,.28,[p.x,.08,p.z],m.stone,.02);
    batch.add(cylG(.049,.075,4.3,12),m.steel,[p.x,2.15,p.z]);
    box(.32,.13,.23,[p.x,4.38,p.z],m.hardware,.025);
    box(.27,.025,.19,[p.x,4.302,p.z],glow,.012);
    shadow(p.x,.043,p.z,.49,.49,0,"base");
    block(p.x,p.z,.30,.30,0,4.45);
    const light=bakeFixture(new THREE.PointLight(0xffe7c5,12,6.4),"fixed");
    light.position.set(p.x,4.16,p.z);light.userData.court=true;root.add(light);
  }

  // Basketball has its own geometry/ink seams; run exactly the same
  // fixed-step shot model on remote peers from a shared action.
  // A narrow release stand supports the ready ball at the shooting height.
  box(.37,.09,.37,[SHOT.x,.085,SHOT.z],m.iron,.025);
  batch.add(cylG(.037,.055,1.32,12),m.hardware,[SHOT.x,.75,SHOT.z]);
  batch.add(new THREE.TorusGeometry(.095,.016,8,24),m.hardware,[SHOT.x,SHOT.y-BALL_RADIUS+.004,SHOT.z],[-Math.PI/2,0,0]);
  shadow(SHOT.x,.043,SHOT.z,.59,.59,0,"base");
  block(SHOT.x,SHOT.z,.39,.39,0,SHOT.y-.09);
  const ball=new THREE.Group();ball.name="West court basketball";root.add(ball);
  const sphere=new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS,24,16),ballMat);ball.add(sphere);
  const seam=new THREE.MeshStandardMaterial({color:0x31231b,roughness:.86});
  for(const r of [[0,0,0],[Math.PI/2,0,0],[0,Math.PI/2,0]] as const){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(BALL_RADIUS,.003,5,36),seam);ring.rotation.set(r[0],r[1],r[2]);ball.add(ring);
  }
  const shot=createCourtShot(ball.position),release=partyAction("west-court-shot",shot.launch),reset=partyAction("west-court-reset",shot.reset);
  sharedPanel("tap:west-court-score",shot.score,next=>shot.setScore(next,true),"host");
  interact([.75,.8,.75],{x:SHOT.x,y:SHOT.y,z:SHOT.z},"Shoot basketball · time the green zone",3.6,p=>inside(p)&&!shot.active(),()=>release(courtPower(performance.now())));

  // A static score display and live release indicator (transforms only).
  const scoreTexture=paint(400,128,c=>{c.fillStyle="#1a2529";c.fillRect(0,0,400,128);});
  const sx=-7.1,sz=B.z-.94;
  box(.22,1.09,1.32,[sx,.545,sz],m.iron,.035);
  box(.23,.44,1.37,[sx,1.22,sz],m.hardware,.035);
  batch.add(new THREE.PlaneGeometry(1.26,.34),new THREE.MeshBasicMaterial({map:scoreTexture}),[sx-.125,1.22,sz],[0,-Math.PI/2,0]);
  shadow(sx,.043,sz,.46,1.56,0,"base");
  block(sx,sz,.35,1.37,0,1.48);
  const powerBar=new THREE.Group();powerBar.position.set(sx-.14,1.00,sz);root.add(powerBar);
  const bar=new THREE.Mesh(new THREE.BoxGeometry(.029,.068,1.16),m.iron);powerBar.add(bar);
  const sweet=new THREE.Mesh(new THREE.BoxGeometry(.031,.073,.18),new THREE.MeshBasicMaterial({color:0x62b78c}));sweet.position.z=.035;powerBar.add(sweet);
  const needle=new THREE.Mesh(new THREE.BoxGeometry(.042,.098,.035),new THREE.MeshBasicMaterial({color:0xffdb9c}));powerBar.add(needle);
  interact([.35,.4,1.2],{x:sx-.12,y:1.20,z:sz},"Reset court score",2.5,inside,()=>confirmGameReset("court score",()=>reset()));
  const lightSwitchZ=ENTRY.z+1.64;
  box(.17,.70,.17,[ENTRY.x-.14,.36,lightSwitchZ],m.iron,.018);
  box(.22,.14,.22,[ENTRY.x-.14,.78,lightSwitchZ],m.hardware,.025);
  box(.075,.025,.075,[ENTRY.x-.14,.866,lightSwitchZ],glow,.011);
  shadow(ENTRY.x-.14,.043,lightSwitchZ,.36,.36,0,"base");
  block(ENTRY.x-.14,lightSwitchZ,.24,.24,0,.9);
  interact([.32,.87,.36],{x:ENTRY.x-.14,y:.49,z:lightSwitchZ},"Court floodlights",2.5,inside,()=>housePower.toggle("court"));

  for(const side of [-1,1]){
    const z=B.z+side*4.32,x=-10.5,yaw=side<0?Math.PI:0;
    const f=batch.frame(x,.043,z,yaw);
    f.add(rboxG(2.25,.13,.54,.045),m.walnut,[0,.46,0]);
    for(const a of [-1,1])f.add(rboxG(.14,.43,.45,.02),m.iron,[a*.83,.215,0]);
    shadow(x,.043,z,2.48,.81,yaw,"soft");
    for(const a of [-1,1])shadow(x+Math.cos(yaw)*a*.83,.043,z-Math.sin(yaw)*a*.83,.34,.65,yaw,"base");
    block(x,z,2.27,.56,0,.61);
    if(sit)interact([2.22,.54,.65],{x,y:.48,z},"Sit courtside",2.4,inside,()=>sit({k:"bench",n:"Courtside bench",x,y:1.15,z,yaw,pitch:0,out:{x,z:z-Math.cos(yaw)*.95,yaw}}));
  }
  let last="";
  function score(){
    const {made,attempts}=shot.score(),powered=housePower.on("court"),signature=made+"/"+attempts+"/"+powered;
    if(last===signature)return;last=signature;
    const c=scoreTexture.image.getContext("2d") as CanvasRenderingContext2D;
    c.fillStyle=powered?"#18242c":"#090d10";c.fillRect(0,0,400,128);
    if(powered){
      c.fillStyle="#dabd83";c.font="600 19px system-ui";c.textAlign="center";c.fillText("WEST HALF COURT",200,28);
      c.font="600 39px monospace";c.fillText(made+" / "+attempts,200,78);
      c.font="15px system-ui";c.fillText("MADE  /  ATTEMPTS",200,108);
    }
    scoreTexture.needsUpdate=true;
  }
  score();
  return (p:Point,dt:number)=>{
    const moving=shot.active();
    shot.advance(dt);
    if(moving)ball.rotation.z+=dt*5*(shot.active()?1:0);
    if(Math.hypot(p.x-B.x,p.z-B.z)<20&&p.y>-.5)needle.position.z=(courtPower(performance.now())-.5)*1.12;
    powerBar.visible=housePower.on("court");
    score();
  };
}
