import * as THREE from "three";
import {boxG,rboxG,cylG} from "../auditorium/prop";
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
import {WORKSHOP as B,WORKSHOP_ENTRY as E,WORKSHOP_PATH as P,WORKSHOP_LIGHTS,WORKSHOP_STATIONS,workshopWalls} from "./workshop-layout";
import {sharedPanel} from "../../party-state";
import {WORKSHOP_DEFAULT,validWorkshopState,nextWorkshopState,gearAngleStep,gearPair,logicOutput,type WorkshopState} from "./workshop-model";

export function buildWorkshop(root:THREE.Group,kit:Kit,interact:Interact,sit?:(s:Seating)=>void){
 const {batch,box,block,materials:m}=kit,W=B.x2-B.x1,D=B.z2-B.z1,mobile=isMobileScreen(navigator);
 const inside=(p:Point)=>Math.abs(p.y-EYE)<.74&&within(B,p.x,p.z);
 const dark=m.walnut.clone();dark.color.setHex(0x594437);
 const powder=new THREE.MeshStandardMaterial({color:0x334047,roughness:.46,metalness:.45,envMap:m.steel.envMap,userData:{estateReflection:"finish"}});
 const bronze=new THREE.MeshStandardMaterial({color:0x9d8d75,roughness:.34,metalness:.75,envMap:m.steel.envMap,userData:{estateReflection:"finish"}});
 const fabric=m.linen.clone();fabric.color.setHex(0x394b59);
 const glow=circuitGlow(new THREE.MeshBasicMaterial({color:0xf9ead7}),"workshop");
 const shadow=createContactShadows(batch);
 box(P.width,.05,P.depth,[P.x,-.011,P.z],wettableSurface(m.stone),.015);
 box(W+.12,.065,D+.12,[B.x,-.018,B.z],m.limestone,.022);
 const floor=new THREE.PlaneGeometry(W,D),uv=floor.getAttribute("uv");
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*W/28,uv.getY(i)*D/30);
 batch.add(floor,m.marble,[B.x,.018,B.z],[-Math.PI/2,0,0]);
 for(const side of [-1,1]){
  box(W-.42,.009,.052,[B.x,.025,B.z+side*(D/2-.26)],bronze);
  box(.052,.009,D-.42,[B.x+side*(W/2-.26),.025,B.z],bronze);
 }
 for(const wall of workshopWalls()){
  const along=wall.axis==="x",span=wall.to-wall.from,mid=(wall.from+wall.to)/2;
  const f=batch.frame(along?0:wall.at,0,along?wall.at:0,along?0:-Math.PI/2);
  if(wall.solid){
   f.add(boxG(span,B.height,.25),m.limestone,[mid,B.height/2,0]);
   for(let u=wall.from+.20;u<wall.to-.18;u+=.4)f.add(boxG(.31,3.65,.10),dark,[u,2,-.18]);
  }else{
   f.add(boxG(span,.56,.24),m.limestone,[mid,.28,0]);
   for(const y of [.58,B.height-.16])f.add(boxG(span,.09,.18),bronze,[mid,y,0]);
   const n=Math.ceil(span/2.3),step=span/n;
   for(let i=0;i<n;i++){
    const at=wall.from+i*step;
    f.add(rainGlassPane(step-.10,B.height-.80,at+wall.at),rainExposedGlass(m.visionGlass),[at+step/2,B.height/2+.20,0]);
    f.add(boxG(.10,B.height-.58,.18),bronze,[at,B.height/2+.23,0]);
   }
   f.add(boxG(.10,B.height-.58,.18),bronze,[wall.to,B.height/2+.23,0]);
  }
  block(along?mid:wall.at,along?wall.at:mid,along?span:.25,along?.25:span,0,B.height);
 }
 const door=hingedDoor(root,kit,interact,"x",E.z,E.x,E.width,0,"Maker workshop entrance",E.sign,false,true);
 for(const sign of [-1,1])box(.14,B.height,.20,[E.x+sign*E.width/2,B.height/2,E.z],bronze,.012);
 box(E.width,B.height-2.76,.12,[E.x,(B.height+2.76)/2,E.z],m.visionGlass);
 box(W+.22,.21,D+.22,[B.x,B.height+.06,B.z],m.limestone,.045);
 for(let x=B.x1+.35;x<B.x2;x+=.65)
  box(.19,.14,D-.24,[x,B.height-.13,B.z],dark,.015);
 // Recessed linear diffusers and deep acoustic battens avoid bare neon or
 // numerous dynamic local lights. Fixtures feed the directional bake.
 for(const p of WORKSHOP_LIGHTS){
  box(2.45,.16,.32,[p.x,p.y+.11,p.z],powder,.033);
  box(2.30,.026,.24,[p.x,p.y+.022,p.z],glow,.012);
  const l=bakeFixture(new THREE.PointLight(0xf2e4d0,22,6),"fixed");
  l.position.set(p.x,p.y-.03,p.z);l.userData.workshop=true;root.add(l);
 }
 const marquee=paint(512,144,(c,w,h)=>{
  c.fillStyle="#18232c";c.fillRect(0,0,w,h);
  c.strokeStyle="#a88b63";c.lineWidth=4;c.strokeRect(8,8,w-16,h-16);
  c.fillStyle="#f7e3bd";c.font="700 47px system-ui";c.textAlign="center";c.fillText("MAKER WORKSHOP",w/2,69);
  c.font="500 19px system-ui";c.fillText("MECHANICS · ELECTRONICS · DESIGN",w/2,111);
 });
 box(2.8,.50,.14,[E.x,3.40,E.z-.04],powder,.025);
 batch.add(new THREE.PlaneGeometry(2.64,.43),new THREE.MeshBasicMaterial({map:marquee}),[E.x,3.40,E.z-.118],[0,Math.PI,0]);
 box(.25,.32,.075,[E.x+1.52,1.22,E.z+.18],powder,.02);
 box(.115,.125,.09,[E.x+1.52,1.22,E.z+.225],glow,.012);
 interact([.26,.32,.24],{x:E.x+1.52,y:1.22,z:E.z+.25},"Workshop lights",2.6,inside,()=>housePower.toggle("workshop"));
 // Furniture footprint and clear aisle: side-wall storage and two discrete
 // workstations face the entrance. No heavy real-world machinery is operable.
 const steel=m.hardware,black=m.rubber;
 const benchTop=m.walnut.clone();benchTop.color.setHex(0x9d7652);
 const teal=new THREE.MeshStandardMaterial({color:0x355f60,roughness:.52,metalness:.42,envMap:m.steel.envMap,userData:{estateReflection:"finish"}});
 const copper=new THREE.MeshStandardMaterial({color:0xbd6e45,metalness:.75,roughness:.45,envMap:m.steel.envMap,userData:{estateReflection:"finish"}});
 const cord=new THREE.MeshStandardMaterial({color:0x24282c,roughness:.83});
 const frameMaterial=m.iron;
 const bitSegments=mobile?8:14;
 let state:WorkshopState={...WORKSHOP_DEFAULT},angle=0;
 sharedPanel("tap:workshop-exhibits",()=>({...state}),next=>{if(!validWorkshopState(next))return false;state={...next};return true;});
 function bench(x:number,z:number,w:number,d:number){
  box(w,.095,d,[x,1.02,z],benchTop,.023);
  for(const sx of [-1,1])for(const sz of [-1,1]){
   box(.075,.95,.075,[x+sx*(w/2-.11),.49,z+sz*(d/2-.11)],frameMaterial,.012);
   box(.13,.037,.13,[x+sx*(w/2-.11),.038,z+sz*(d/2-.11)],black,.009);
  }
  box(w-.16,.07,.10,[x,.29,z+d/2-.12],frameMaterial,.009);
  box(w-.16,.07,.10,[x,.91,z-d/2+.10],frameMaterial,.009);
  block(x,z,w,d,0,1.10);shadow(x,.018,z,w+.20,d+.23,0,"base");
 }
 for(const {x,z} of WORKSHOP_STATIONS){
  bench(x,z,3.22,1.32);
  const stoolZ=z-1.24;
  batch.add(cylG(.34,.32,.12,mobile?16:24),fabric,[x,.59,stoolZ]);
  batch.rod([x,.08,stoolZ],[x,.53,stoolZ],.055,steel,bitSegments);
  for(let i=0;i<4;i++){
   const a=i*Math.PI/2+.40;
   batch.rod([x,.10,stoolZ],[x+.34*Math.cos(a),.06,stoolZ+.34*Math.sin(a)],.035,steel,bitSegments);
  }
  block(x,stoolZ,.75,.75,0,.68);shadow(x,.018,stoolZ,.84,.83,0,"soft");
  if(sit)interact([.70,.62,.70],{x,y:.43,z:stoolZ},"Workshop seat",2.5,inside,()=>sit({k:"bench",n:"Workshop stool "+x,x,y:1.43,z:stoolZ,yaw:Math.PI,pitch:-.24,out:{x:x+1.10,z:stoolZ,yaw:Math.PI}}));
 }
 // Locked passive tool storage: powder-coated drawer fronts, folded
 // corner seams and metal pulls, tabletop cases and original diagrams.
 for(const side of [-1,1]){
  const x=B.x+side*5.62,z=67.25,yaw=side===-1?-Math.PI/2:Math.PI/2;
  const f=batch.frame(x,0,z,yaw);
  f.add(rboxG(3.6,.90,.81,.04),teal,[0,.49,0]);
  f.add(rboxG(3.7,.084,.92,.026),benchTop,[0,.97,0]);
  for(let col=0;col<3;col++)for(let row=0;row<4;row++){
   const u=-1.16+col*1.16,y=.20+row*.205;
   f.add(rboxG(1.10,.186,.055,.015),powder,[u,y,-.423]);
   f.add(rboxG(.49,.027,.038,.009),steel,[u,y+.026,-.465]);
  }
  for(const u of [-1.52,1.52])f.add(rboxG(.12,.083,.48,.009),black,[u,.06,0]);
  block(x,z,.93,3.71,0,1.04);shadow(x,.018,z,3.85,1.12,yaw,"base");
  // Cable reels and storage trays. Fine circular ridges are sampled
  // with mobile-friendly segment counts, not individual wire turns.
  for(let i=0;i<3;i++){
   const u=-1.13+i*1.13,r=.20+.024*i;
   f.add(cylG(r,r,.047,mobile?14:24),dark,[u,1.08,0]);
   f.add(cylG(r-.036,r-.036,.25,mobile?14:24),i===1?copper:cord,[u,1.23,0]);
   f.add(cylG(r,r,.042,mobile?14:24),dark,[u,1.39,0]);
   f.add(cylG(.058,.058,.04,12),steel,[u,1.42,0]);
   const ring=new THREE.TorusGeometry(r-.035,.009,5,mobile?12:22);
   for(let k=0;k<7;k++)f.add(ring,i===1?copper:cord,[u,1.115+k*.032,0],[Math.PI/2,0,0]);ring.dispose();
  }
 }
 // Back-wall pegboard with a single texture for holes and labels,
 // individual non-operable hand tools and small steel hook geometry.
 const peg=paint(mobile?512:1024,mobile?192:384,(c,w,h)=>{
  c.fillStyle="#62594b";c.fillRect(0,0,w,h);c.fillStyle="#292824";
  for(let x=12;x<w;x+=w/43)for(let y=14;y<h;y+=h/16){c.beginPath();c.arc(x,y,Math.max(1,w/460),0,Math.PI*2);c.fill();}
  c.font="600 "+Math.round(w/27)+"px system-ui";c.fillStyle="#e9dfca";c.fillText("HAND TOOL STORAGE  ·  ESTATE MAKER LAB",w*.045,h*.12);
 });
 box(8.7,1.72,.08,[29,2.10,B.z2-.22],powder,.02);
 batch.add(new THREE.PlaneGeometry(8.55,1.60),new THREE.MeshBasicMaterial({map:peg}),[29,2.10,B.z2-.27],[0,Math.PI,0]);
 for(let i=0;i<9;i++){
  const x=25.2+i*.95,z=B.z2-.34,y=1.78+(i%3)*.13;
  batch.rod([x,y,z],[x,y+.42,z],.027,steel,bitSegments);
  if(i%3===0){box(.12,.24,.10,[x,y-.09,z],teal,.03);box(.08,.035,.10,[x,y+.44,z],steel,.005);}
  else if(i%3===1){box(.10,.19,.10,[x,y-.07,z],dark,.028);box(.31,.105,.11,[x,y+.44,z],frameMaterial,.021);}
  else {batch.add(new THREE.TorusGeometry(.075,.020,6,bitSegments),steel,[x,y+.43,z]);box(.045,.18,.065,[x,y-.03,z],steel,.008);}
 }
 // Central lower storage island with trays of labelled passive parts.
 bench(29,65.65,3.30,1.05);
 for(let i=0;i<3;i++){
  const x=27.88+i*1.12;
  box(.97,.08,.72,[x,1.11,65.65],teal,.026);
  for(let k=0;k<4;k++)box(.16,.08,.15,[x-.30+k*.20,1.17,65.51+i*.11],k%2?steel:black,.01);
 }
 const left=WORKSHOP_STATIONS[0],right=WORKSHOP_STATIONS[1];
 // Miniature tabletop mechanical motion model: two visible lightweight
 // virtual gears. The geometry is a decorative teaching model, not CAD.
 const mounts=[{x:left.x-.43,z:left.z+.07,r:.25,n:12},{x:left.x+.27,z:left.z+.07,r:.50,n:24}];
 box(2.15,.11,.95,[left.x,1.12,left.z],powder,.025);
 const gears=mounts.map(v=>{
  batch.add(cylG(.065,.10,.13,bitSegments),steel,[v.x,1.23,v.z]);
  const mat=v.n===12?copper:bronze;
  const mesh=new THREE.Mesh(gearGeometry(v.r,v.n),mat);mesh.position.set(v.x,1.33,v.z);mesh.rotation.x=-Math.PI/2;root.add(mesh);return mesh;
 });
 // The teaching model is displayed on the worktop, with a clear pane
 // separating the aesthetic demonstration from the environment.
 box(2.04,.051,.75,[left.x,1.51,left.z],m.visionGlass,.012);
 for(const a of [-1,1])for(const b of [-1,1])box(.034,.38,.034,[left.x+a*.99,1.32,left.z+b*.365],steel,.005);
 // Electronics exhibit: decorative PCB, silkscreen, traces, ceramic
 // packages, pin strips, three front signals and a live Boolean display.
 box(1.74,.07,.78,[right.x,1.11,right.z],powder,.022);
 const board=new THREE.MeshStandardMaterial({color:0x225b44,roughness:.59,metalness:.16});
 box(1.53,.018,.60,[right.x,1.178,right.z],board,.009);
 for(let i=0;i<8;i++){
  const x=right.x-.65+i*.185,z=right.z-.13+(i%3)*.13;
  box(.015,.008,.36,[x,1.194,right.z],copper);
  box(.14,.037,.09,[x,1.219,z],black,.009);
  for(const a of [-1,1])for(const b of [-1,1])box(.041,.013,.016,[x+a*.071,1.202,z+b*.028],steel);
 }
 for(const sx of [-1,1])for(const sz of [-1,1])batch.add(cylG(.022,.022,.013,10),bronze,[right.x+sx*.71,1.198,right.z+sz*.26]);
 const lit=new THREE.MeshBasicMaterial({color:0x7af0a4}),dim=new THREE.MeshStandardMaterial({color:0x263b32,roughness:.58});
 const leds=Array.from({length:3},(_,i)=>{
  const mesh=new THREE.Mesh<THREE.SphereGeometry,THREE.Material>(new THREE.SphereGeometry(.053,10,7),dim);mesh.position.set(right.x+(i-1)*.43,1.25,right.z-.17);root.add(mesh);return mesh;
 });
 // Clearly labelled physical controls reached from the seated/front side.
 const controlDefs=[
  {x:left.x-.50,z:left.z-.48,control:"run",label:"Motion model · Run / pause"},
  {x:left.x+.50,z:left.z-.48,control:"speed",label:"Motion model · Speed"},
  {x:right.x-.52,z:right.z-.49,control:"a",label:"Logic exhibit · Toggle A"},
  {x:right.x,z:right.z-.49,control:"b",label:"Logic exhibit · Toggle B"},
  {x:right.x+.52,z:right.z-.49,control:"mode",label:"Logic exhibit · Change gate"},
 ] as const;
 for(const b of controlDefs){
  batch.add(cylG(.12,.12,.025,mobile?12:18),steel,[b.x,1.10,b.z]);
  batch.add(cylG(.092,.104,.061,mobile?12:18),teal,[b.x,1.133,b.z]);
  interact([.23,.15,.22],{x:b.x,y:1.13,z:b.z},b.label,2.45,p=>inside(p)&&p.z<left.z+.1&&housePower.on("workshop"),()=>{state=nextWorkshopState(state,b.control);});
 }
 const displays=[left,right].map((spec)=>{
  const tex=paint(mobile?384:768,mobile?128:256,(c,w,h)=>{c.fillStyle="#090d10";c.fillRect(0,0,w,h);});
  tex.generateMipmaps=false;tex.anisotropy=1;tex.minFilter=THREE.LinearFilter;
  box(1.96,.48,.09,[spec.x,1.48,spec.z+.71],powder,.028);
  const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1.84,.37),new THREE.MeshBasicMaterial({map:tex}));
  mesh.name="Workshop display · "+spec.name;mesh.position.set(spec.x,1.48,spec.z+.654);mesh.rotation.y=Math.PI;root.add(mesh);
  return tex;
 });
 let key="";
 function draw(){
  const powered=housePower.on("workshop"),next=JSON.stringify(state)+powered;if(next===key)return;key=next;
  const status=[["MOTION MODEL",state.running?"RUNNING · "+["SLOW","MEDIUM","FAST"][state.speed]:"PAUSED · MODEL ONLY"],
   ["BOOLEAN LOGIC · "+state.mode,"A "+Number(state.a)+"     B "+Number(state.b)+"     OUTPUT "+Number(logicOutput(state.a,state.b,state.mode))]];
  for(let i=0;i<2;i++){
   const tex=displays[i],c=(tex.image as HTMLCanvasElement).getContext("2d")!,w=tex.image.width,h=tex.image.height;
   c.fillStyle=powered?"#15252a":"#090d10";c.fillRect(0,0,w,h);
   if(powered){c.fillStyle="#d7ece1";c.font="700 "+Math.floor(h*.23)+"px system-ui";c.textAlign="center";c.fillText(status[i][0],w/2,h*.38,w*.94);c.font="500 "+Math.floor(h*.19)+"px system-ui";c.fillText(status[i][1],w/2,h*.74,w*.94);}
   tex.needsUpdate=true;
  }
  [state.a,state.b,logicOutput(state.a,state.b,state.mode)].forEach((v,i)=>leds[i].material=powered&&v?lit:dim);
 }
 draw();
 return(p:Point,dt:number)=>{
  door(p,dt);angle=gearAngleStep(angle,dt,state,housePower.on("workshop"));
  const turns=gearPair(angle);gears.forEach((g,i)=>g.rotation.z=turns[i]);draw();
 };
}
export function gearGeometry(radius:number,teeth:number){
 const shape=new THREE.Shape();
 // Decorative flat toothed silhouette; shared low-count segments.
 for(let i=0;i<teeth*4;i++){
  const a=i*Math.PI*2/(teeth*4),r=i%4===1||i%4===2?radius:radius*.91;
  if(!i)shape.moveTo(Math.cos(a)*r,Math.sin(a)*r);else shape.lineTo(Math.cos(a)*r,Math.sin(a)*r);
 }
 shape.closePath();
 const hole=new THREE.Path();hole.absarc(0,0,radius*.24,0,Math.PI*2,true);shape.holes.push(hole);
 return new THREE.ExtrudeGeometry(shape,{depth:.055,bevelEnabled:false,curveSegments:8});
}
