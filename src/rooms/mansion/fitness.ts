import * as THREE from "three";
import {boxG,cylG,rboxG} from "../auditorium/prop";
import {paint} from "../auditorium/tex";
import {rainExposedGlass,rainGlassPane} from "./glass-rain";
import {createContactShadows} from "./contact-shadows";
import {hingedDoor} from "./architecture";
import {bakeFixture} from "./light-fixtures";
import {circuitGlow,type Interact,type Kit,type Seating} from "./kit";
import {housePower} from "./power";
import {wettableSurface} from "./wet-surfaces";
import {EYE,within,type Point} from "./layout";
import {isMobileScreen} from "../../video-render";
import {FITNESS as B,FITNESS_ENTRY as E,FITNESS_LIGHTS,FITNESS_BIKES,FITNESS_TREADMILLS,fitnessWalls} from "./fitness-layout";
import {createFitnessRhythm,RHYTHM_BEATS,HIT_WINDOW,BEAT_SECONDS} from "./fitness-rhythm";
export function buildFitness(root:THREE.Group,kit:Kit,interact:Interact,sit?:(s:Seating)=>void){
 const {batch,box,block,materials:m}=kit,W=B.x2-B.x1,D=B.z2-B.z1,mobile=isMobileScreen(navigator),seg=mobile?10:22;
 const shadow=createContactShadows(batch),inside=(p:Point)=>Math.abs(p.y-EYE)<.77&&within(B,p.x,p.z);
 const black=m.iron.clone();black.color.setHex(0x263139);
 const pad=m.linen.clone();pad.color.setHex(0x1d3440);pad.roughness=.84;
 const trim=new THREE.MeshStandardMaterial({color:0xc19c66,roughness:.38,metalness:.68,envMap:m.steel.envMap,userData:{estateReflection:"finish"}});
 const powder=new THREE.MeshStandardMaterial({color:0x3d525d,roughness:.44,metalness:.42,envMap:m.steel.envMap,userData:{estateReflection:"finish"}});
 const glow=circuitGlow(new THREE.MeshBasicMaterial({color:0xffe4c7}),"fitness");
 const P=E.path;box(P.width,.05,P.depth,[P.x,-.011,P.z],wettableSurface(m.stone),.015);
 box(W+.13,.07,D+.13,[B.x,-.018,B.z],m.limestone,.025);
 const floor=new THREE.PlaneGeometry(W,D),uv=floor.getAttribute("uv");
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*W/28,uv.getY(i)*D/30);
 batch.add(floor,m.marble,[B.x,.018,B.z],[-Math.PI/2,0,0]);
 // Deep charcoal resilient tiles, staggered joints and brass delineation.
 const mat=m.rubber.clone();mat.color.setHex(0x39424a);
 for(const x of [-15.15,-7.4])for(let i=0;i<10;i++)box(2.48,.018,.93,[x,.029,64.4+i*.94],mat,.012);
 for(const x of [-13.82,-8.74])box(.047,.012,9.39,[x,.038,68.60],trim);
 for(const wall of fitnessWalls()){
  const ax=wall.axis==="x",span=wall.to-wall.from,mid=(wall.from+wall.to)/2;
  const f=batch.frame(ax?0:wall.at,0,ax?wall.at:0,ax?0:-Math.PI/2);
  if(wall.solid){
   f.add(boxG(span,B.height,.25),m.limestone,[mid,B.height/2,0]);
   for(let u=wall.from+.22;u<wall.to-.13;u+=.43)f.add(boxG(.29,3.54,.08),m.walnut,[u,2,-.19]);
  }else{
   f.add(boxG(span,.49,.24),m.limestone,[mid,.245,0]);
   for(const y of [.51,B.height-.16])f.add(boxG(span,.10,.18),trim,[mid,y,0]);
   const n=Math.ceil(span/2.25),step=span/n;
   for(let i=0;i<n;i++){
    const at=wall.from+i*step;
    f.add(rainGlassPane(step-.10,B.height-.74,at+wall.at),rainExposedGlass(m.visionGlass),[at+step/2,B.height/2+.16,0]);
    f.add(boxG(.105,B.height-.52,.18),trim,[at,B.height/2+.20,0]);
   }
   f.add(boxG(.105,B.height-.52,.18),trim,[wall.to,B.height/2+.20,0]);
  }
  block(ax?mid:wall.at,ax?wall.at:mid,ax?span:.25,ax?.25:span,0,B.height);
 }
 const door=hingedDoor(root,kit,interact,"x",E.z,E.x,E.width,0,"South fitness studio entrance",-1,false,true);
 for(const s of [-1,1])box(.14,B.height,.20,[E.x+s*E.width/2,B.height/2,E.z],trim,.012);
 box(E.width,B.height-2.76,.12,[E.x,(B.height+2.76)/2,E.z],m.visionGlass);
 box(W+.22,.22,D+.22,[B.x,B.height+.08,B.z],m.limestone,.045);
 for(let x=B.x1+.25;x<B.x2;x+=.57)box(.135,.13,D-.23,[x,B.height-.12,B.z],m.walnut,.012);
 for(const p of FITNESS_LIGHTS){
  box(2.65,.17,.36,[p.x,p.y+.10,p.z],black,.027);box(2.48,.032,.26,[p.x,p.y+.004,p.z],glow,.012);
  const light=bakeFixture(new THREE.PointLight(0xffe7d0,22,6.6),"fixed");light.position.set(p.x,p.y-.04,p.z);light.userData.fitness=true;root.add(light);
 }
 const sign=paint(512,128,(c,w,h)=>{c.fillStyle="#182b34";c.fillRect(0,0,w,h);c.strokeStyle="#bd9d70";c.lineWidth=4;c.strokeRect(7,7,w-14,h-14);c.fillStyle="#f9e6ce";c.textAlign="center";c.font="700 36px system-ui";c.fillText("ESTATE FITNESS",w/2,58);c.font="500 19px system-ui";c.fillText("MOVEMENT STUDIO · SOUTH CAMPUS",w/2,95);});
 box(2.88,.46,.14,[E.x,3.38,E.z-.035],black,.022);
 batch.add(new THREE.PlaneGeometry(2.70,.39),new THREE.MeshBasicMaterial({map:sign}),[E.x,3.38,E.z-.113],[0,Math.PI,0]);
 box(.25,.32,.075,[E.x+1.55,1.22,E.z+.18],black,.02);box(.115,.125,.09,[E.x+1.55,1.22,E.z+.225],glow,.012);
 interact([.26,.32,.24],{x:E.x+1.55,y:1.22,z:E.z+.25},"Fitness studio lights",2.6,inside,()=>housePower.toggle("fitness"));
 const equipmentLabel=paint(256,64,(c,w,h)=>{c.fillStyle="#182a33";c.fillRect(0,0,w,h);c.fillStyle="#c4a67c";c.font="700 24px system-ui";c.textAlign="center";c.fillText("ESTATE / STUDIO",w/2,38);});
 const mark=new THREE.MeshBasicMaterial({map:equipmentLabel});
 const keys=paint(256,64,(c,w,h)=>{
  c.fillStyle="#7a603c";c.fillRect(0,0,w/2,h);c.fillStyle="#364d59";c.fillRect(w/2,0,w/2,h);
  c.fillStyle="#fff5df";c.textAlign="center";c.font="700 22px system-ui";c.fillText("START",w/4,26);c.font="500 15px system-ui";c.fillText("STOP",w/4,47);
  c.font="700 28px system-ui";c.fillText("TAP",3*w/4,42);
 });
 const keyMat=new THREE.MeshBasicMaterial({map:keys});
 const keyG=[0,1].map(i=>{const g=new THREE.PlaneGeometry(.136,.052),uv=g.getAttribute("uv");for(let n=0;n<uv.count;n++)uv.setX(n,(uv.getX(n)+i)/2);return g;});
 const screenDark=new THREE.MeshBasicMaterial({color:0x0b151c});
 const accent=circuitGlow(new THREE.MeshBasicMaterial({color:0x62d1be}),"fitness");
 const games:Array<(p:Point,dt:number)=>void>=[];
 for(const [index,s] of FITNESS_BIKES.entries()){
  const {x,z}=s,f=batch.frame(x,0,z,0);
  // Flywheel side faces, curved frame rails, bearings, pedal cranks and saddle.
  for(const zz of [-.64,.65]){
   f.add(rboxG(.91,.15,.18,.038),black,[0,.11,zz]);
   for(const side of [-1,1])f.add(rboxG(.16,.07,.22,.022),m.rubber,[side*.46,.055,zz]);
  }
  f.add(rboxG(.18,.24,1.37,.070),powder,[0,.26,0]);
  f.add(cylG(.35,.35,.20,seg),black,[0,.53,-.35],[0,0,Math.PI/2]);
  for(const side of [-1,1]){
   f.add(cylG(.29,.29,.022,seg),m.hardware,[side*.115,.53,-.35],[0,0,Math.PI/2]);
   f.add(cylG(.105,.105,.048,seg),powder,[side*.15,.53,-.35],[0,0,Math.PI/2]);
   for(let j=0;j<(mobile?6:12);j++){const a=j*Math.PI*(mobile?1/3:1/6);
    f.add(cylG(.021,.021,.016,8),black,[side*.132,.53+.21*Math.cos(a),-.35+.21*Math.sin(a)],[0,0,Math.PI/2]);}
   f.rod([side*.16,.50,.20],[side*.31,.35,.38],.028,m.hardware,seg);
   f.add(rboxG(.22,.055,.13,.018),m.rubber,[side*.36,.35,.38]);
  }
  f.rod([0,.34,.38],[0,1.04,.31],.065,powder,seg);
  f.rod([0,.72,.32],[0,1.08,.29],.043,m.touchSteel,seg);
  f.add(rboxG(.39,.11,.45,.05),pad,[0,1.09,.32]);
  f.rod([0,.30,-.51],[0,1.43,-.68],.061,powder,seg);
  for(const side of [-1,1]){
   f.rod([0,1.40,-.66],[side*.35,1.40,-.62],.029,m.hardware,seg);
   f.rod([side*.35,1.40,-.62],[side*.35,1.33,-.35],.034,m.rubber,seg);
  }
  f.add(rboxG(.42,.26,.11,.030),black,[0,1.54,-.70]);
  f.add(boxG(.36,.19,.012),screenDark,[0,1.54,-.633]);
  f.add(boxG(.29,.025,.015),accent,[0,1.54,-.625]);
  batch.add(new THREE.PlaneGeometry(.28,.07),mark,[x,1.47,z-.624]);
  block(x,z,.98,1.56,0,1.67);shadow(x,.04,z,1.13,1.75,0,"soft");
  if(sit)interact([.45,.26,.48],{x,y:1.10,z:z+.32},"Stationary bike seat",2.4,inside,()=>sit({k:"bench",n:"Fitness bike",x,y:1.72,z:z+.32,yaw:0,pitch:0,out:{x:x+1.1,z:z+.32,yaw:0}}));
  games.push(buildTimingPanel(x,z-.56,1.54,"Bike "+(index+1)));
 }
 for(const [index,s] of FITNESS_TREADMILLS.entries()){
  const {x,z}=s,f=batch.frame(x,0,z,0);
  f.add(rboxG(1.00,.20,2.31,.055),black,[0,.17,0]);
  f.add(rboxG(.72,.08,1.84,.025),m.rubber,[0,.29,.08]);
  for(const side of [-1,1]){
   f.add(rboxG(.12,.065,1.95,.016),m.hardware,[side*.42,.32,.08]);
   f.rod([side*.43,.20,-.80],[side*.40,1.42,-.66],.061,powder,seg);
   f.rod([side*.40,1.42,-.66],[side*.49,1.32,.11],.04,m.rubber,seg);
   for(const zz of [-.91,.98])f.add(rboxG(.19,.08,.18,.022),m.rubber,[side*.34,.07,zz]);
  }
  f.add(rboxG(.96,.31,.19,.045),black,[0,1.48,-.67]);
  f.add(boxG(.83,.22,.014),screenDark,[0,1.48,-.56]);
  f.add(boxG(.33,.035,.016),accent,[0,1.51,-.551]);
  batch.add(new THREE.PlaneGeometry(.38,.095),mark,[x,1.40,z-.551]);
  f.add(rboxG(.10,.065,.07,.013),trim,[.31,1.36,-.55]);
  for(let i=0;i<(mobile?7:15);i++)f.add(boxG(.65,.003,.012),black,[0,.334,-.69+i*(mobile?.22:.102)]);
  block(x,z,1.04,2.33,0,1.65);shadow(x,.04,z,1.28,2.48,0,"base");
  games.push(buildTimingPanel(x,z-.49,1.49,"Treadmill "+(index+1)));
 }
 // Resistance equipment and benches are static props; no physical simulation or moving weights.
 for(const x of [-15.3,-7.2]){
  const z=72.4,f=batch.frame(x,0,z,0);
  f.add(rboxG(.49,.18,1.49,.055),pad,[0,.63,0]);
  for(const zz of [-.55,.55]){
   f.add(rboxG(.59,.13,.17,.026),black,[0,.09,zz]);f.rod([0,.13,zz],[0,.54,zz*.7],.061,powder,seg);
  }
  f.rod([0,.31,-.52],[0,.31,.52],.05,m.hardware,seg);
  block(x,z,.65,1.55,0,.78);shadow(x,.04,z,.89,1.76,0,"soft");
  if(sit)interact([.52,.22,.65],{x,y:.63,z},"Fitness bench seat",2.4,inside,()=>sit({k:"bench",n:"Fitness bench",x,y:1.31,z,yaw:0,pitch:0,out:{x:x+(x<B.x?1.04:-1.04),z,yaw:0}}));
 }
 // Dual-column fixed resistance machine: real guide geometry, weight plates,
 // pulley rims, cable ends, guards and adjustment markings (all static).
 const towerX=B.x,towerZ=71.95,tower=batch.frame(towerX,0,towerZ,0);
 tower.add(rboxG(1.68,.17,.94,.04),powder,[0,.12,0]);
 for(const side of [-1,1]){
  const xx=side*.66;
  tower.add(rboxG(.15,2.36,.17,.022),powder,[xx,1.28,-.28]);
  tower.add(rboxG(.28,2.07,.10,.024),black,[xx,1.21,-.15]);
  for(const dx of [-.09,.09])tower.rod([xx+dx,.27,.03],[xx+dx,2.32,.03],.022,m.touchSteel,seg);
  for(let i=0;i<10;i++)tower.add(rboxG(.36,.057,.24,.012),black,[xx,.28+i*.061,.035]);
  tower.add(rboxG(.085,.045,.12,.012),trim,[xx,.69,.20]);
  for(const yy of [1.03,2.24]){
   tower.add(cylG(.115,.115,.065,seg),m.hardware,[xx,yy,.04],[0,0,Math.PI/2]);
   tower.add(cylG(.078,.078,.071,seg),m.rubber,[xx,yy,.04],[0,0,Math.PI/2]);
   tower.add(cylG(.023,.023,.078,seg),trim,[xx,yy,.04],[0,0,Math.PI/2]);
  }
  tower.rod([xx,.89,.10],[xx,2.34,.10],.008,m.rubber,8);
  tower.rod([xx,1.04,.15],[xx*.81,1.02,.42],.009,m.rubber,8);
  tower.rod([xx*.81,.98,.45],[xx*.81,1.16,.45],.025,m.rubber,seg);
  for(let i=0;i<(mobile?6:12);i++)tower.add(boxG(.046,.009,.009),trim,[xx+.089,1.13+i*.085,-.035]);
 }
 tower.add(rboxG(1.63,.18,.39,.045),powder,[0,2.42,-.19]);
 tower.add(rboxG(.92,.37,.08,.025),black,[0,2.16,.01]);
 batch.add(new THREE.PlaneGeometry(.78,.19),mark,[towerX,2.17,towerZ+.06]);
 block(towerX,towerZ,1.79,1.05,0,2.53);shadow(towerX,.018,towerZ,1.98,1.27,0,"base");
 const rack=batch.frame(B.x,0,B.z2-.57,0);
 rack.add(rboxG(3.75,.11,.57,.025),powder,[0,.18,0]);
 rack.add(rboxG(3.75,.11,.57,.025),powder,[0,.99,0]);
 for(const sx of [-1,1])rack.add(rboxG(.11,1.13,.54,.018),black,[sx*1.75,.60,0]);
 for(const yy of [.38,1.20])for(let i=0;i<7;i++){
  const x=-1.45+i*.48,r=.09+i*.009;
  rack.add(cylG(.033,.033,.28,seg),m.touchSteel,[x,yy,0],[0,0,Math.PI/2]);
  for(const side of [-1,1])rack.add(cylG(r,r,.12,mobile?8:16),black,[x+side*.14,yy,0],[0,0,Math.PI/2]);
 }
 block(B.x,B.z2-.57,3.82,.65,0,1.45);shadow(B.x,.018,B.z2-.57,4,.92,0,"base");
 return(p:Point,dt:number)=>{door(p,dt);for(const game of games)game(p,dt);};
 function buildTimingPanel(x:number,z:number,y:number,label:string){
  const game=createFitnessRhythm(),near=(p:Point)=>inside(p)&&Math.hypot(p.x-x,p.z-z)<2.6;
  const tex=paint(256,128,(c,w,h)=>{c.fillStyle="#0b151c";c.fillRect(0,0,w,h);});
  tex.generateMipmaps=false;tex.minFilter=THREE.LinearFilter;tex.anisotropy=1;
  const display=new THREE.Mesh(new THREE.PlaneGeometry(.34,.17),new THREE.MeshBasicMaterial({map:tex}));display.position.set(x,y+.008,z);display.name="Fitness rhythm console · "+label;root.add(display);
  box(.16,.065,.055,[x,y-.17,z+.02],trim,.012);
  box(.16,.065,.055,[x,y-.27,z+.02],powder,.012);
  for(let i=0;i<2;i++)batch.add(keyG[i],keyMat,[x,y-.17-i*.10,z+.049]);
  interact([.30,.083,.12],{x,y:y-.17,z:z+.02},label+" · START / STOP virtual rhythm",2.5,p=>near(p)&&housePower.on("fitness"),()=>{if(game.state().active)game.cancel();else game.start();});
  interact([.30,.083,.12],{x,y:y-.27,z:z+.02},label+" · TAP when marker crosses target",2.5,p=>near(p)&&housePower.on("fitness"),()=>game.tap());
  let last="",acc=0;
  function draw(powered:boolean){
   const v=game.state(),phase=game.phase(),key=powered?JSON.stringify([v.active,v.complete,v.hits,Math.floor(phase*12)]):"off";
   if(key===last)return;last=key;
   const c=tex.image.getContext("2d") as CanvasRenderingContext2D,w=256,h=128;
   c.fillStyle="#071018";c.fillRect(0,0,w,h);
   if(powered){
    c.fillStyle="#aad7d3";c.font="700 18px system-ui";c.fillText(v.complete?"ROUND COMPLETE":v.active?"VIRTUAL RHYTHM":"VIRTUAL RHYTHM · START",12,26);
    c.fillStyle="#274650";c.fillRect(12,46,232,25);
    c.fillStyle="#376b66";c.fillRect(12+232*(.5-HIT_WINDOW/BEAT_SECONDS),46,232*2*HIT_WINDOW/BEAT_SECONDS,25);
    if(v.active){c.fillStyle="#f3dc9e";c.fillRect(12+phase*230,43,4,31);}
    c.font="700 23px system-ui";c.fillStyle="#f6e8ce";c.fillText(v.hits+" / "+RHYTHM_BEATS,12,108);
    c.font="500 16px system-ui";c.fillStyle="#9bc4bf";c.fillText(v.active?"TAP TARGET":"LOCAL GAME",130,108);
   }
   tex.needsUpdate=true;
  }
  return(p:Point,dt:number)=>{
   const powered=housePower.on("fitness"),present=near(p);
   if((!powered||!present)&&game.state().active)game.cancel();
   if(!present){if(last!=="off")draw(false);return;}
   game.step(dt);acc+=Math.min(.15,Math.max(0,dt));
   if(acc>=.09||last==="off"||last===""){acc=0;draw(powered);}
  };
 }
}
