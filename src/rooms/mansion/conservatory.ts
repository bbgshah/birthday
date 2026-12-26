import {rainExposedGlass,rainGlassPane} from "./glass-rain";
import * as THREE from "three";
import {createContactShadows} from "./contact-shadows";
import { boxG, cylG, rboxG } from "../auditorium/prop";
import { paint, rng } from "../auditorium/tex";
import { wettableSurface } from "./wet-surfaces";
import { hingedDoor } from "./architecture";
import { buildCurtain, curtainControl } from "./curtains";
import { bakeFixture } from "./light-fixtures";
import { circuitGlow, type Interact, type Kit, type Seating } from "./kit";
import { housePower } from "./power";
import { EYE, within, type Point } from "./layout";
import { CONSERVATORY as B, CONSERVATORY_ENTRY as DOOR, CONSERVATORY_LIGHT_Z, conservatoryWalls } from "./conservatory-layout.ts";

// A detached, glazed winter garden on the unused west lawn. Every static
// piece uses the existing estate batch, materials and collision registry.
export function buildConservatory(root: THREE.Group, kit: Kit, interact: Interact, sit?: (spot: Seating)=>void) {
  const {batch,box,block,materials:m}=kit;
  const shadow=createContactShadows(batch);
  const width=B.x2-B.x1,depth=B.z2-B.z1;
  const inside=(p:Point)=>Math.abs(p.y-EYE)<.5 && within(B,p.x,p.z);
  const trim=m.hardware, frame=m.iron;
  const floor=new THREE.PlaneGeometry(width,depth);
  const uv=floor.getAttribute("uv");
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*width/28,uv.getY(i)*depth/30);
  batch.add(floor,m.marble,[B.x,.012,B.z],[-Math.PI/2,0,0]);
  box(width+.32,.06,depth+.32,[B.x,-.021,B.z],m.limestone);
  for(const x of [B.x1,B.x2])box(.15,.024,depth,[x,.025,B.z],m.stone);
  for(const z of [B.z1,B.z2])box(width,.024,.15,[B.x,.025,z],m.stone);
  // Flush, uninterrupted path from the already-existing west garden door.
  box(2.62,.048,3.25,[2.76,-.011,DOOR.z],wettableSurface(m.stone),.025);
  for(const z of [DOOR.z-1.48,DOOR.z+1.48])box(2.62,.025,.08,[2.76,.019,z],m.trim,.01);

  // Continuous glass walls with mullions, compression rails and plinths.
  for(const wall of conservatoryWalls()){
    const along=wall.axis==="x",span=wall.to-wall.from;
    const f=batch.frame(along?0:wall.at,0,along?wall.at:0,along?0:-Math.PI/2);
    const middle=(wall.from+wall.to)/2;
    f.add(boxG(span,.20,.23),m.limestone,[middle,.1,0]);
    for(const y of [.24,1.12,B.height-.045])f.add(boxG(span,.045,.095),trim,[middle,y,0]);
    const count=Math.ceil(span/2.1),panelWidth=span/count;
    for(let i=0;i<count;i++){
      const start=wall.from+i*panelWidth;
      f.add(rainGlassPane(panelWidth-.052,B.height-.31,start+wall.at),rainExposedGlass(m.visionGlass),[start+panelWidth/2,(B.height+.21)/2,0]);
      f.add(boxG(.062,B.height-.18,.12),frame,[start+.03,(B.height+.18)/2,0]);
    }
    f.add(boxG(.062,B.height-.18,.12),frame,[wall.to-.03,(B.height+.18)/2,0]);
    block(along?middle:wall.at,along?wall.at:middle,along?span:.20,along?.20:span,0,B.height);
  }
  // A native hinged, glass entry door and fixed transom, swung inward.
  box(.12, B.height-2.77, DOOR.width,[DOOR.x,(B.height+2.77)/2,DOOR.z],m.visionGlass);
  for(const z of [DOOR.z-DOOR.width/2,DOOR.z+DOOR.width/2])box(.14,B.height,.13,[DOOR.x,B.height/2,z],frame);
  box(.13,.085,DOOR.width+.14,[DOOR.x,2.78,DOOR.z],trim);
  const door=hingedDoor(root,kit,interact,"z",DOOR.x,DOOR.z,DOOR.width,0,"Conservatory entrance",-1,false,true);
  const sign=paint(512,104,(c,w,h)=>{
    c.fillStyle="#24282a";c.fillRect(0,0,w,h);
    c.strokeStyle="#ba9a68";c.lineWidth=3;c.strokeRect(5,5,w-10,h-10);
    c.fillStyle="#e9ddc0";c.font="600 31px system-ui";c.textAlign="center";
    c.fillText("WEST CONSERVATORY",w/2,65);
  });
  box(.11,.37,2.24,[DOOR.x+.055,3.01,DOOR.z],frame,.025);
  batch.add(new THREE.PlaneGeometry(2.13,.33),new THREE.MeshBasicMaterial({map:sign}),[DOOR.x+.115,3.01,DOOR.z],[0,Math.PI/2,0]);

  // Gabled glass canopy. Beams, roof panels and diagonal end braces
  // remain static, with reflections from the local conservatory probe.
  const half=width/2,rise=B.ridge-B.height;
  const slope=Math.hypot(half,rise),angle=Math.atan2(rise,half);
  const bays=7;
  for(const side of [-1,1]){
    const x=B.x+side*half/2,y=(B.height+B.ridge)/2,rotation:[number,number,number]=[0,0,-side*angle];
    for(let i=0;i<bays;i++){
      const z=B.z1+(i+.5)*depth/bays;
      batch.add(boxG(slope-.08,.025,depth/bays-.055),m.glass,[x,y,z],rotation);
    }
    for(let i=0;i<=bays;i++){
      const z=B.z1+i*depth/bays;
      batch.add(boxG(slope+.1,.13,.105),frame,[x,y,z],rotation);
    }
    box(.105,.13,depth+.18,[B.x+side*half,B.height, B.z],frame);
    for(const z of [B.z1,B.z2]){
      const g=new THREE.BufferGeometry();
      g.setAttribute("position",new THREE.Float32BufferAttribute([B.x,B.ridge,z,B.x+side*half,B.height,z,B.x,B.height,z],3));
      g.setAttribute("uv",new THREE.Float32BufferAttribute([.5,1,side>0?1:0,0,.5,0],2));
      g.computeVertexNormals();
      batch.add(g,m.glass,[0,0,0]);
      batch.rod([B.x+side*half,B.height,z],[B.x,B.ridge,z],.048,trim,10);
    }
  }
  box(.17,.16,depth+.22,[B.x,B.ridge,B.z],frame,.026);
  for(const z of [B.z1,B.z2])batch.rod([B.x,B.height,z],[B.x,B.ridge,z],.032,trim,10);

  // Real shared room power, with local wall control and baked warm pendants.
  const diffuser=circuitGlow(new THREE.MeshBasicMaterial({color:0xffdeb1}),"conservatory");
  for(const z of CONSERVATORY_LIGHT_Z){
    batch.rod([B.x,B.ridge-.10,z],[B.x,3.08,z],.018,m.brass,12);
    batch.add(cylG(.12,.34,.16,28),m.brass,[B.x,3.0,z]);
    batch.add(cylG(.31,.30,.043,32),diffuser,[B.x,2.9,z]);
    const light=bakeFixture(new THREE.PointLight(0xffe2bd,10,3.65),"fixed");
    light.position.set(B.x,2.74,z);
    light.userData.conservatory=true;
    root.add(light);
  }
  const switchZ=DOOR.z-DOOR.width/2-.21;
  box(.13,.27,.18,[DOOR.x-.10,1.23,switchZ],m.hardware,.025);
  box(.032,.065,.065,[DOOR.x-.18,1.23,switchZ],diffuser,.012);
  interact([.25,.34,.30],{x:DOOR.x-.14,y:1.23,z:switchZ},"Conservatory lights",2.5,inside,()=>housePower.toggle("conservatory"));

  // Side/roof daylight can be softened with native synchronized curtains.
  const shades=[["north",B.z1+.18],["south",B.z2-.18]] as const;
  const curtains=shades.map(([side,z])=>buildCurtain(root,m,interact,{
    center:[B.x,0,z],width:width-.62,height:B.height-.23,alongX:true,
    label:`Conservatory ${side} shades`,available:inside,control:curtainControl(`conservatory:${side}`),
  }));

  // Two reading lounges, each with three individually usable seats.
  function bench(z:number,yaw:number){
    const x=B.x+.25,w=3.48,f=batch.frame(x,.025,z,yaw);
    f.add(rboxG(w,.23,.86,.075),m.walnut,[0,.26,0]);
    for(const side of [-1,1])for(const dz of [-.29,.29])f.add(cylG(.026,.037,.23,12),m.brass,[side*1.51,.115,dz]);
    f.add(rboxG(w-.13,.47,.17,.068),m.linen,[0,.73,.34],[.12,0,0]);
    for(const side of [-1,1])f.add(rboxG(.14,.33,.91,.04),m.walnut,[side*1.68,.55,0]);
    for(let i=0;i<3;i++){
      const dx=(i-1)*1.05;
      f.add(rboxG(1.02,.18,.70,.075),m.linen,[dx,.49,-.055]);
      f.add(rboxG(1.01,.36,.16,.07),m.linen,[dx,.73,.25],[.15,0,0]);
      const sx=x+Math.cos(yaw)*dx,sz=z-Math.sin(yaw)*dx;
      if(sit)interact([.90,.7,.75],{x:sx,y:.51,z:sz},"Sit in conservatory",2.6,inside,()=>
        sit({k:"bench",n:"Conservatory seat",x:sx,y:1.20,z:sz,yaw,pitch:0,
          out:{x:sx-Math.sin(yaw)*1.16,z:sz-Math.cos(yaw)*1.16,yaw}}));
    }
    shadow(x,.012,z,w+.25,1.12,yaw,"soft");
    for(const dx of [-1.51,1.51])for(const dz of [-.29,.29])shadow.foot(x,.012,z,yaw,dx,dz,.22);
    block(x,z,w,.94,0,1.06);
    const tz=z-Math.cos(yaw)*2.25;
    batch.add(cylG(.65,.65,.07,40),m.stone,[x,.57,tz]);
    batch.add(cylG(.055,.075,.48,18),m.brass,[x,.30,tz]);
    batch.add(cylG(.31,.35,.055,24),m.steel,[x,.05,tz]);
    box(.25,.045,.32,[x-.18,.625,tz],m.walnut,.012);
    box(.20,.034,.27,[x-.18,.665,tz+.02],m.iron,.01);
    batch.add(cylG(.13,.11,.20,24),m.stone,[x+.28,.70,tz-.04]);
    shadow(x,.012,tz,1.48,1.48,0,"soft");shadow(x,.012,tz,.94,.94,0,"base");
    block(x,tz,1.28,1.28,0,.65);
  }
  bench(.04,Math.PI);
  bench(10.96,0);

  // Sculpted, tapered leaves with a raised midrib instead of flat billboards.
  const positions:number[]=[],indices:number[]=[];
  for(let i=0;i<=8;i++){
    const t=i/8,span=.158*Math.sin(Math.PI*t)**.76,y=.34*Math.sin(Math.PI*t)-.22*t*t;
    positions.push(-span,y,t,0,y+.055*Math.sin(Math.PI*t),t,span,y,t);
    if(i<8){const a=3*i;indices.push(a,a+3,a+1,a+1,a+3,a+4,a+1,a+4,a+2,a+2,a+4,a+5);}
  }
  const leaf=new THREE.BufferGeometry();
  leaf.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  leaf.setIndex(indices);leaf.computeVertexNormals();
  const foliage=[0x42653a,0x355941,0x65834c,0x839557].map(color=>new THREE.MeshStandardMaterial({color,roughness:.76,side:THREE.DoubleSide}));
  const soil=new THREE.MeshStandardMaterial({color:0x4c3728,roughness:.98});
  const random=rng(661);
  for(const z of [1.15,3.95,7.05,9.85]){
    const x=B.x1+1.0;
    batch.add(cylG(.44,.32,.60,30),m.stone,[x,.30,z]);
    batch.add(cylG(.41,.41,.031,30),soil,[x,.60,z]);
    batch.add(new THREE.TorusGeometry(.43,.035,8,30),m.trim,[x,.61,z],[-Math.PI/2,0,0]);
    batch.rod([x,.58,z],[x,1.68,z],.033,m.walnut,10);
    for(let i=0;i<12;i++){
      const yaw=i*2.39996,level=1.08+i*.052,leafScale=.75+.44*random();
      const sx=x+Math.sin(yaw)*.15,sz=z+Math.cos(yaw)*.15;
      batch.rod([x,level-.15,z],[sx,level,sz],.012,foliage[i%foliage.length],6);
      batch.add(leaf,foliage[i%foliage.length],[sx,level,sz],[-.38+.58*random(),yaw,0],leafScale);
    }
    shadow(x,.012,z,.88,.88,0,"base");
    block(x,z,.86,.86,0,.65);
  }
  return (p:Point,dt:number)=>{door(p,dt);for(const curtain of curtains)curtain(dt);};
}
