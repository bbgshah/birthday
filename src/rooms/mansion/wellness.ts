import {buildWellnessGlassware} from "./decorative-glass";
import {waterShore} from "./water-impacts";
import {rainExposedGlass,rainGlassPane} from "./glass-rain";
import { wettableSurface } from "./wet-surfaces";
import {createContactShadows} from "./contact-shadows";
import * as THREE from "three";
import { boxG,cylG,rboxG } from "../auditorium/prop";
import { paint } from "../auditorium/tex";
import { waterSurface,waterJets } from "./water-surface";
import { sharedSwitch } from "../../party-state";
import { hingedDoor } from "./architecture";
import { bakeFixture } from "./light-fixtures";
import { housePower } from "./power";
import { circuitGlow,type Interact,type Kit,type Seating } from "./kit";
import { EYE,within,type Point } from "./layout";
import { WELLNESS as B,WELLNESS_ENTRY as DOOR,WELLNESS_POOL as POOL,WELLNESS_PATH as PATH,WELLNESS_LIGHT_Z,wellnessWalls } from "./wellness-layout.ts";

export function buildWellness(root:THREE.Group,kit:Kit,interact:Interact,sit?: (spot:Seating)=>void) {
  const {batch,box,block,materials:m}=kit;
  const shadow=createContactShadows(batch);
  const inside=(p:Point)=>Math.abs(p.y-EYE)<.5&&within(B,p.x,p.z);
  const width=B.x2-B.x1,depth=B.z2-B.z1;
  // Limestone plinth and flush marbled floor preserve estate design language.
  box(width+.34,.075,depth+.34,[B.x,-.014,B.z],m.limestone);
  const floor=new THREE.PlaneGeometry(width,depth),uv=floor.getAttribute("uv");
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*width/28,uv.getY(i)*depth/30);
  batch.add(floor,m.marble,[B.x,.028,B.z],[-Math.PI/2,0,0]);
  box(PATH.width,.055,PATH.depth,[PATH.x,-.012,PATH.z],wettableSurface(m.stone),.035);
  for(const x of [PATH.x-PATH.width/2+.05,PATH.x+PATH.width/2-.05])
    box(.08,.023,PATH.depth,[x,.02,PATH.z],m.trim,.01);

  for(const wall of wellnessWalls()){
    const along=wall.axis==="x",span=wall.to-wall.from,center=(wall.from+wall.to)/2;
    const frame=batch.frame(along?0:wall.at,0,along?wall.at:0,along?0:-Math.PI/2);
    if(wall.solid){
      frame.add(boxG(span,B.height,.22),m.limestone,[center,B.height/2,0]);
      // Deep walnut fins behind the water, with warm metallic reveals.
      for(let x=wall.from+.36;x<wall.to-.2;x+=.23)
        frame.add(rboxG(.11,2.66,.095,.014),m.walnut,[x,1.58,.19]);
      for(const y of [.24,2.92])frame.add(boxG(span-.38,.08,.12),m.brass,[center,y,.18]);
    }else{
      const glass=wall.at===B.z2&&along?m.visionGlass:m.privacyGlass;
      frame.add(boxG(span,.52,.24),m.stone,[center,.26,0]);
      for(const y of [.54,B.height-.055])frame.add(boxG(span,.065,.13),m.hardware,[center,y,0]);
      const count=Math.ceil(span/2.15),step=span/count;
      for(let i=0;i<count;i++){
        const x=wall.from+i*step;
        const wet=glass===m.visionGlass;
        frame.add(wet?rainGlassPane(step-.045,B.height-.62,x+wall.at):new THREE.PlaneGeometry(step-.045,B.height-.62),wet?rainExposedGlass(m.visionGlass):glass,[x+step/2,(B.height+.5)/2,0]);
        frame.add(boxG(.055,B.height-.48,.15),m.iron,[x+.029,(B.height+.48)/2,0]);
      }
      frame.add(boxG(.055,B.height-.48,.15),m.iron,[wall.to-.029,(B.height+.48)/2,0]);
    }
    block(along?center:wall.at,along?wall.at:center,along?span:.24,along?.24:span,0,B.height);
  }
  const door=hingedDoor(root,kit,interact,"x",DOOR.z,DOOR.x,DOOR.width,0,"Wellness entrance",-1,false,true);
  box(DOOR.width,.92,.11,[DOOR.x,3.23,DOOR.z],m.visionGlass);
  for(const x of [DOOR.x-DOOR.width/2,DOOR.x+DOOR.width/2])box(.12,B.height,.15,[x,B.height/2,DOOR.z],m.iron);
  box(DOOR.width+.14,.07,.16,[DOOR.x,2.78,DOOR.z],m.hardware);
  const sign=paint(560,100,(c,w,h)=>{
    c.fillStyle="#20272a";c.fillRect(0,0,w,h);c.strokeStyle="#b9a37b";c.lineWidth=3;c.strokeRect(5,5,w-10,h-10);
    c.fillStyle="#f2e4c8";c.font="600 27px system-ui";c.textAlign="center";c.fillText("EAST  ·  WELLNESS PAVILION",w/2,61);
  });
  box(2.69,.3,.105,[DOOR.x,3.11,DOOR.z+.065],m.iron,.025);
  batch.add(new THREE.PlaneGeometry(2.58,.255),new THREE.MeshBasicMaterial({map:sign}),[DOOR.x,3.11,DOOR.z+.122]);

  // A long glazed central skylight framed by wood-lined ceiling panels.
  for(const side of [-1,1]){
    box(4.2,.16,depth+.16,[B.x+side*3.94,B.height+.025,B.z],m.limestone,.035);
    for(let x=1.96;x<5.9;x+=.32)
      box(.18,.065,depth-.28,[B.x+side*x,B.height-.10,B.z],m.walnut,.014);
    box(.18,.20,depth+.17,[B.x+side*1.87,B.height+.01,B.z],m.hardware);
  }
  for(let i=0;i<7;i++){
    const z=B.z1+(i+.5)*depth/7;
    box(3.60,.026,depth/7-.045,[B.x,B.height+.04,z],m.glass);
    box(3.78,.11,.10,[B.x,B.height+.055,z-depth/14],m.iron);
  }
  box(3.78,.11,.10,[B.x,B.height+.055,B.z2],m.iron);

  const glow=circuitGlow(new THREE.MeshBasicMaterial({color:0xffe2bd}),"wellness");
  for(const z of WELLNESS_LIGHT_Z){
    for(const side of [-1,1]){
      const x=B.x+side*2.15;
      batch.rod([x,B.height-.08,z],[x,3.20,z],.015,m.brass,10);
      batch.add(cylG(.14,.27,.14,28),m.brass,[x,3.15,z]);
      batch.add(cylG(.25,.24,.04,24),glow,[x,3.057,z]);
      const lamp=bakeFixture(new THREE.PointLight(0xffe0b5,8,4.5),"fixed");
      lamp.position.set(x,2.91,z);lamp.userData.wellness=true;root.add(lamp);
    }
  }

  // Raised plunge basin. The collision meets its limestone rim; no holes
  // in the original world floor or unsupported swimming mechanic.
  box(POOL.width+.25,POOL.height,POOL.depth+.25,[POOL.x,POOL.height/2,POOL.z],m.limestone,.12);
  for(const side of [-1,1]){
    box(POOL.width+.30,.12,.22,[POOL.x,POOL.height,POOL.z+side*POOL.depth/2],m.stone,.045);
    box(.22,.12,POOL.depth+.30,[POOL.x+side*POOL.width/2,POOL.height,POOL.z],m.stone,.045);
  }
  const water=waterSurface("Wellness hydrotherapy water",m.glass.envMap,0x317477,[2.35,1.85]);
  water.material.userData.wellnessWater=true;
  batch.add(new THREE.PlaneGeometry(POOL.width-.20,POOL.depth-.20),water.material,[POOL.x,POOL.height+.015,POOL.z],[-Math.PI/2,0,0]);
  waterShore(root,POOL.x,POOL.height+.017,POOL.z,POOL.width-.20,POOL.depth-.20);
  shadow(POOL.x,.028,POOL.z,POOL.width+.82,POOL.depth+.82,0,"base");
  block(POOL.x,POOL.z,POOL.width+.28,POOL.depth+.28,0,POOL.height+.12);

  // Six stainless jet nozzles, synchronized state and local animated droplets.
  const curves:THREE.QuadraticBezierCurve3[]=[];
  for(const side of [-1,1])for(const z of [-1.20,0,1.20]){
    const x=POOL.x+side*(POOL.width/2-.18),pz=POOL.z+z;
    batch.add(cylG(.065,.09,.12,18),m.hardware,[x,POOL.height+.06,pz]);
    const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(x,POOL.height+.12,pz),
      new THREE.Vector3(POOL.x+side*1.84,1.59,pz+.1),new THREE.Vector3(POOL.x+side*.92,POOL.height+.025,pz));
    curves.push(curve);

  }
  const jets=waterJets(root,curves,m.glass.envMap,"Wellness hydro jets","Hydrotherapy droplets");
  let enabled=true;
  sharedSwitch("tap:wellness-jets",()=>enabled,value=>{enabled=value;});
  const switchX=B.x+.94,switchZ=POOL.z+POOL.depth/2+.50;
  box(.33,.83,.26,[switchX,.415,switchZ],m.iron,.03);
  box(.32,.15,.30,[switchX,.86,switchZ],m.hardware,.028);
  shadow(switchX,.028,switchZ,.55,.48,0,"base");
  block(switchX,switchZ,.35,.31,0,.98);
  const indicator=new THREE.MeshBasicMaterial({color:0x8ce6b5});
  box(.10,.024,.10,[switchX,.95,switchZ],indicator,.009);
  interact([.38,1.01,.36],{x:switchX,y:.55,z:switchZ},"Hydrotherapy jets",2.65,inside,()=>{enabled=!enabled;});
  const lightX=DOOR.x-DOOR.width/2-.28;
  box(.18,.29,.085,[lightX,1.26,DOOR.z-.13],m.hardware,.018);
  box(.065,.08,.04,[lightX,1.26,DOOR.z-.19],glow,.009);
  interact([.28,.36,.25],{x:lightX,y:1.26,z:DOOR.z-.14},"Wellness lights",2.5,inside,()=>housePower.toggle("wellness"));
  let activeBefore:boolean|undefined;

  // Two lounge banks keep a generous center route and all six exit points clear.
  const glassware=buildWellnessGlassware(kit);
  for(const side of [-1,1]){
    const x=B.x+side*4.91,z=-14.15,yaw=side*Math.PI/2;
    const frame=batch.frame(x,.03,z,yaw);
    frame.add(rboxG(3.52,.23,.89,.07),m.walnut,[0,.26,0]);
    for(const dx of [-1.5,1.5])for(const dz of [-.30,.30])frame.add(cylG(.025,.035,.23,10),m.brass,[dx,.115,dz]);
    for(let i=0;i<3;i++){
      const dx=(i-1)*1.06;
      frame.add(rboxG(1.02,.18,.73,.07),m.linen,[dx,.49,-.05]);
      frame.add(rboxG(1.01,.45,.19,.07),m.linen,[dx,.76,.30],[.17,0,0]);
      const sx=x+Math.cos(yaw)*dx,sz=z-Math.sin(yaw)*dx;
      if(sit)interact([.88,.68,.76],{x:sx,y:.54,z:sz},"Sit in wellness lounge",2.6,inside,()=>
        sit({k:"bench",n:"Wellness lounge seat",x:sx,y:1.20,z:sz,yaw,pitch:0,
          out:{x:sx-Math.sin(yaw)*1.13,z:sz-Math.cos(yaw)*1.13,yaw}}));
    }
    shadow(x,.028,z,3.79,1.16,yaw,"soft");
    for(const dx of [-1.5,1.5])for(const dz of [-.30,.30])shadow.foot(x,.028,z,yaw,dx,dz,.22);
    block(x,z,.94,3.52,0,1.13);
    const tableX=x-side*1.99;
    batch.add(cylG(.34,.34,.07,28),m.stone,[tableX,.60,z]);
    batch.add(cylG(.053,.075,.49,16),m.brass,[tableX,.31,z]);
    batch.add(cylG(.23,.25,.06,22),m.hardware,[tableX,.07,z]);
    glassware.add(tableX,.635,z);
    shadow(tableX,.028,z,.75,.75,0,"base");
    block(tableX,z,.68,.68,0,.65);
  }

  glassware.dispose();
  return (p:Point,dt:number,visual=true)=>{
    door(p,dt);
    const active=housePower.on("wellness")&&enabled;
    if(activeBefore!==active){jets.setActive(active);indicator.color.setHex(active?0x8ce6b5:0x353b38);activeBefore=active;}
    if(!visual||Math.hypot(p.x-B.x,p.z-B.z)>26||p.y<-.5)return;
    water.step(dt,active);
    jets.step(dt,p);
  };
}
