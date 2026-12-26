import {rainExposedGlass,rainGlassPane} from "./glass-rain";
import * as THREE from "three";
import {createContactShadows} from "./contact-shadows";
import { Batch,boxG,cylG,rboxG } from "../auditorium/prop";
import { paint,rng } from "../auditorium/tex";
import { sharedSwitch } from "../../party-state";
import { createMotion } from "../motion";
import { hingedDoor } from "./architecture";
import { bakeFixture } from "./light-fixtures";
import { housePower } from "./power";
import { wettableSurface } from "./wet-surfaces";
import { circuitGlow,type Interact,type Kit,type Seating } from "./kit";
import { EYE,within,type Point } from "./layout";
import { markEstateSunCasterMoved } from "./sun-shadows";
import { atelierRibbon } from "./atelier-ribbon.ts";
import { ATELIER as B,ATELIER_ENTRY as ENTRY,ATELIER_PATH as PATH,ATELIER_SCULPTURE as S,ATELIER_LIGHTS,ATELIER_SEATS,atelierWalls } from "./atelier-layout.ts";

function ribbonGeometry(){
  const data=atelierRibbon(),geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(data.positions,3));
  geometry.setAttribute("uv",new THREE.Float32BufferAttribute(data.uv,2));
  geometry.setIndex(data.indices);geometry.computeVertexNormals();
  // Average duplicate seam normals to prevent a hairline reflection break.
  const normal=geometry.getAttribute("normal"),a=new THREE.Vector3(),b=new THREE.Vector3(),stride=data.sides+1;
  function join(i:number,j:number){
    a.fromBufferAttribute(normal,i);b.fromBufferAttribute(normal,j);a.add(b).normalize();
    normal.setXYZ(i,a.x,a.y,a.z);normal.setXYZ(j,a.x,a.y,a.z);
  }
  for(let i=0;i<=data.segments;i++)join(i*stride,i*stride+data.sides);
  for(let j=0;j<=data.sides;j++)join(j,data.segments*stride+j);
  normal.needsUpdate=true;
  return geometry;
}

function abstractPrint(seed:number){
  const random=rng(seed);
  return paint(256,320,(c,w,h)=>{
    c.fillStyle="#d8c8b0";c.fillRect(0,0,w,h);
    const colors=["#243c4b","#a96d4a","#c9a66c","#536d6c","#432d35"];
    for(let i=0;i<8;i++){
      const x=20+random()*(w-40),y=20+random()*(h-40),rx=24+random()*72,ry=28+random()*100;
      c.save();c.translate(x,y);c.rotate(random()*Math.PI);c.beginPath();
      c.fillStyle=colors[i%colors.length];c.globalAlpha=.76;
      c.ellipse(0,0,rx,ry,0,0,Math.PI*2);c.fill();c.restore();
    }
    c.globalAlpha=.78;c.lineWidth=1.4;c.strokeStyle="#eadfca";
    for(let i=0;i<14;i++){
      c.beginPath();c.moveTo(w*.13,h*(.2+i*.043));
      c.bezierCurveTo(w*.32,h*(.13+i*.05),w*.67,h*(.80-i*.031),w*.88,h*(.25+i*.04));c.stroke();
    }
    c.globalAlpha=1;c.strokeStyle="#d7cbb6";c.lineWidth=9;c.strokeRect(5,5,w-10,h-10);
  });
}

export function buildAtelier(root:THREE.Group,kit:Kit,interact:Interact,sit?:(spot:Seating)=>void){
  const {batch,box,block,materials:m}=kit,W=B.x2-B.x1,D=B.z2-B.z1;
  const shadow=createContactShadows(batch);
  const inside=(p:Point)=>Math.abs(p.y-EYE)<.55&&within(B,p.x,p.z);
  // Flush plinth, tiled marble gallery and a continuation of the arrival drive.
  box(W+.3,.07,D+.3,[B.x,-.018,B.z],m.limestone);
  const floor=new THREE.PlaneGeometry(W,D),uv=floor.getAttribute("uv");
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*W/28,uv.getY(i)*D/30);
  batch.add(floor,m.marble,[B.x,.022,B.z],[-Math.PI/2,0,0]);
  box(PATH.width,.053,PATH.depth,[PATH.x,-.011,PATH.z],wettableSurface(m.stone),.025);
  for(const side of [-1,1]){
    box(PATH.width,.026,.075,[PATH.x,.015,PATH.z+side*(PATH.depth/2-.055)],m.trim,.01);
    box(W-.34,.015,.12,[B.x,.028,B.z+side*(D/2-.27)],m.brass,.004);
    box(.12,.015,D-.34,[B.x+side*(W/2-.27),.028,B.z],m.brass,.004);
  }

  for(const wall of atelierWalls()){
    const along=wall.axis==="x",span=wall.to-wall.from,mid=(wall.from+wall.to)/2;
    const f=batch.frame(along?0:wall.at,0,along?wall.at:0,along?0:-Math.PI/2);
    if(wall.solid){
      f.add(boxG(span,B.height,.24),m.limestone,[mid,B.height/2,0]);
      f.add(boxG(span-.4,3.24,.095),m.walnut,[mid,1.94,.19]);
      for(let i=0;i<3;i++){
        const z=wall.from+2.35+i*3.65;
        f.add(rboxG(1.60,2.05,.09,.02),m.brass,[z,2.04,.28]);
        f.add(new THREE.PlaneGeometry(1.48,1.91),new THREE.MeshStandardMaterial({map:abstractPrint(831+i*47),roughness:.86}),[z,2.04,.334]);
        f.add(rboxG(1.65,.055,.13,.012),m.hardware,[z,3.18,.34]);
      }
    }else{
      f.add(boxG(span,.46,.24),m.stone,[mid,.23,0]);
      for(const y of [.48,B.height-.07])f.add(boxG(span,.075,.15),m.hardware,[mid,y,0]);
      const count=Math.ceil(span/2.1),step=span/count;
      for(let i=0;i<count;i++){
        const at=wall.from+i*step;
        f.add(rainGlassPane(step-.039,B.height-.59,at+wall.at),rainExposedGlass(m.visionGlass),[at+step/2,(B.height+.43)/2,0]);
        f.add(boxG(.057,B.height-.42,.15),m.iron,[at+.03,(B.height+.42)/2,0]);
      }
      f.add(boxG(.057,B.height-.42,.15),m.iron,[wall.to-.03,(B.height+.42)/2,0]);
    }
    block(along?mid:wall.at,along?wall.at:mid,along?span:.24,along?.24:span,0,B.height);
  }
  const door=hingedDoor(root,kit,interact,"z",ENTRY.x,ENTRY.z,ENTRY.width,0,"Art atelier entrance",-1,false,true);
  box(.14,B.height-2.76,ENTRY.width,[ENTRY.x,(B.height+2.76)/2,ENTRY.z],m.visionGlass);
  for(const z of [ENTRY.z-ENTRY.width/2,ENTRY.z+ENTRY.width/2])box(.14,B.height,.12,[ENTRY.x,B.height/2,z],m.iron);
  const sign=paint(512,112,(c,w,h)=>{
    c.fillStyle="#20282c";c.fillRect(0,0,w,h);c.strokeStyle="#c9ac78";c.lineWidth=3;c.strokeRect(5,5,w-10,h-10);
    c.fillStyle="#f2e6ce";c.textAlign="center";c.font="600 30px system-ui";c.fillText("SOUTH  ·  ART ATELIER",w/2,68);
  });
  box(.12,.38,2.76,[ENTRY.x-.065,3.32,ENTRY.z],m.iron,.025);
  batch.add(new THREE.PlaneGeometry(2.64,.31),new THREE.MeshBasicMaterial({map:sign}),[ENTRY.x-.134,3.32,ENTRY.z],[0,-Math.PI/2,0]);

  // Walnut-lined side roof panels and a continuous skylight above the art.
  for(const side of [-1,1]){
    box(4.26,.17,D+.2,[B.x+side*3.87,B.height+.035,B.z],m.limestone,.035);
    for(let t=1.82;t<5.95;t+=.34)box(.17,.052,D-.3,[B.x+side*t,B.height-.09,B.z],m.walnut,.009);
    box(.14,.17,D+.18,[B.x+side*1.76,B.height+.02,B.z],m.hardware);
  }
  for(let i=0;i<6;i++){
    const z=B.z1+(i+.5)*D/6;
    box(3.42,.028,D/6-.04,[B.x,B.height+.055,z],m.glass);
    box(3.55,.12,.10,[B.x,B.height+.08,z-D/12],m.iron);
  }
  box(3.55,.12,.10,[B.x,B.height+.08,B.z2],m.iron);
  const glow=circuitGlow(new THREE.MeshBasicMaterial({color:0xffe4c6}),"atelier");
  for(const p of ATELIER_LIGHTS){
    batch.rod([p.x,B.height-.08,p.z],[p.x,p.y+.20,p.z],.018,m.brass,10);
    batch.add(cylG(.16,.29,.18,28),m.hardware,[p.x,p.y+.11,p.z]);
    batch.add(cylG(.26,.25,.035,24),glow,[p.x,p.y+.004,p.z]);
    const light=bakeFixture(new THREE.PointLight(0xffe7ce,9,4.8),"fixed");
    light.position.set(p.x,p.y-.13,p.z);light.userData.atelier=true;root.add(light);
  }
  const lightZ=ENTRY.z+ENTRY.width/2+.25;
  box(.09,.27,.20,[ENTRY.x+.16,1.27,lightZ],m.hardware,.018);
  box(.029,.072,.07,[ENTRY.x+.22,1.27,lightZ],glow,.007);
  interact([.28,.37,.30],{x:ENTRY.x+.18,y:1.27,z:lightZ},"Atelier lights",2.6,inside,()=>housePower.toggle("atelier"));

  // Original gallery objects: a reflective twisted ribbon and two smaller
  // ceramic/metal forms. The powered plinth turns through a quarter-turn.
  const platform=1.12;
  batch.add(cylG(platform,platform+.10,.24,48),m.limestone,[S.x,.12,S.z]);
  batch.add(cylG(platform-.025,platform-.025,.09,48),m.iron,[S.x,.28,S.z]);
  batch.add(cylG(.88,.88,.035,48),m.brass,[S.x,.34,S.z]);
  shadow(S.x,.022,S.z,2.73,2.73,0,"base");
  block(S.x,S.z,2.43,2.43,0,2.5);
  const moving=new THREE.Group();moving.name="Atelier rotating ribbon";moving.position.set(S.x,.37,S.z);root.add(moving);
  const part=new Batch();
  part.add(cylG(.39,.49,.48,28),m.stone,[0,.24,0]);
  part.add(cylG(.32,.32,.06,24),m.brass,[0,.50,0]);
  const ribbon=ribbonGeometry();
  part.add(ribbon,m.polishedSteel,[0,1.34,0],[Math.PI/2-.22,0,.14],[1.08,1.12,1.08]);ribbon.dispose();
  part.flush(moving,"Kinetic silver sculpture");
  let turned=false,lastAngle=0;
  const motion=createMotion(0,.95,1.1);
  sharedSwitch("tap:atelier-turntable",()=>turned,value=>{turned=value;});
  const controlX=S.x-1.66;
  box(.31,.79,.32,[controlX,.395,S.z],m.iron,.035);
  box(.33,.12,.34,[controlX,.84,S.z],m.hardware,.025);
  box(.105,.025,.105,[controlX,.918,S.z],glow,.012);
  shadow(controlX,.022,S.z,.5,.5,0,"base");
  block(controlX,S.z,.35,.35,0,.94);
  interact([.4,1,.4],{x:controlX,y:.57,z:S.z},"Rotate silver sculpture",2.5,inside,()=>{turned=!turned;});

  for(const side of [-1,1]){
    const z=B.z+side*3.83,x=46.65;
    box(.95,.78,.95,[x,.39,z],m.stone,.055);
    shadow(x,.022,z,1.22,1.22,0,"base");
    block(x,z,.98,.98,0,1.8);
    if(side<0){
      const vessel=new THREE.LatheGeometry([new THREE.Vector2(.12,0),new THREE.Vector2(.28,.08),new THREE.Vector2(.35,.42),new THREE.Vector2(.22,.81),new THREE.Vector2(.17,.88),new THREE.Vector2(.13,.88)],48);
      batch.add(vessel,m.limestone,[x,.81,z]);vessel.dispose();
      batch.add(new THREE.TorusGeometry(.175,.025,12,40),m.brass,[x,1.69,z],[-Math.PI/2,0,0]);
    }else{
      for(let i=0;i<3;i++)batch.add(new THREE.TorusGeometry(.32-i*.055,.044,12,40),i===1?m.steel:m.brass,[x,.83+.32+i*.20,z],[i*.52,Math.PI*i/3,.15*i]);
    }
  }
  for(const [i,seat] of ATELIER_SEATS.entries()){
    const f=batch.frame(seat.x,.025,seat.z,seat.yaw);
    f.add(rboxG(1.7,.15,.79,.06),m.walnut,[0,.30,0]);
    f.add(rboxG(1.64,.15,.73,.07),m.linen,[0,.45,0]);
    for(const dx of [-.65,.65])for(const dz of [-.27,.27])f.add(cylG(.025,.035,.30,12),m.brass,[dx,.15,dz]);
    shadow(seat.x,.022,seat.z,1.98,1.04,seat.yaw,"soft");
    for(const dx of [-.65,.65])for(const dz of [-.27,.27])shadow.foot(seat.x,.022,seat.z,seat.yaw,dx,dz,.21);
    block(seat.x,seat.z,1.7,.79,0,.55);
    if(sit)interact([1.73,.58,.86],{x:seat.x,y:.48,z:seat.z},"Sit in art atelier",2.5,inside,()=>sit({
      k:"bench",n:"Art atelier bench "+(i+1),x:seat.x,y:1.18,z:seat.z,yaw:seat.yaw,pitch:0,
      out:{x:seat.x,z:seat.z-Math.cos(seat.yaw)*1.03,yaw:seat.yaw},
    }));
  }
  return (p:Point,dt:number)=>{
    door(p,dt);
    if(!housePower.on("atelier"))return;
    const angle=Math.PI/2*motion(turned?1:0,dt);
    if(angle===lastAngle)return;
    lastAngle=angle;moving.rotation.y=angle;markEstateSunCasterMoved("atelier");
  };
}
