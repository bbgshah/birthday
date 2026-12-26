import * as THREE from "three";
import {cylG} from "../auditorium/prop";
import {paint,powderCoatSurface} from "../auditorium/tex";
import {isMobileScreen} from "../../video-render";
import {housePower} from "./power";
import {bakeFixture,bakeLineEmitter} from "./light-fixtures";
import {rainExposedGlass,rainGlassPane} from "./glass-rain";
import {hingedDoor} from "./architecture";
import {circuitGlow,type Kit,type Interact,type Seating} from "./kit";
import {buildChefControls} from "./chef-controls.ts";
import {CHEF as B,CHEF_ENTRY as E,CHEF_SEATS,CHEF_LIGHTS,chefInside,chefWalls,chefFurniture,chefOpaqueWalls,CHEF_WINDOWS} from "./chef-layout.ts";
import type {Point} from "./layout";

// Original demonstration kitchen. All equipment is decorative except the
// bounded fictional display activity. No thermal or real appliance simulation.
export function buildChefKitchen(root:THREE.Group,kit:Kit,interact:Interact,sit?:(spot:Seating)=>void){
 const {batch,box,block,materials:m}=kit,compact=isMobileScreen(navigator),W=B.x2-B.x1,D=B.z2-B.z1,H=B.height;
 const plaster=m.plaster.clone();plaster.color.setHex(0xe5e1d7);
 const timber=m.walnut.clone();timber.color.setHex(0x917b60);timber.roughness=.58;
 const stone=m.stone.clone();stone.roughness=.40;
 const powder=powderCoatSurface(),enamel=new THREE.MeshPhysicalMaterial({color:0x324742,map:powder.color,roughnessMap:powder.linear,bumpMap:compact?null:powder.linear,bumpScale:.0006,roughness:.52,metalness:.3,clearcoat:.18,envMap:m.hardware.envMap,userData:{estateReflection:"finish"}});
 const black=m.iron.clone();black.roughness=.45;
 const stainless=m.hardware,brass=m.brass;
 const glow=circuitGlow(new THREE.MeshBasicMaterial({color:0xffe8d1}),"chef");
 const darkGlass=new THREE.MeshPhysicalMaterial({color:0x20292a,roughness:.18,metalness:.28,clearcoat:.7,envMap:m.glass.envMap,userData:{estateReflection:"finish"}});
 box(W,.055,D,[B.x,-.021,B.z],stone,.008);
 for(const b of chefOpaqueWalls())box(b.w,b.top-b.bottom,b.d,[b.x,(b.top+b.bottom)/2,b.z],plaster);
 for(const b of chefWalls())block(b.x,b.z,b.w,b.d,b.bottom,b.top);
 const windowGlass=rainExposedGlass(m.visionGlass);
 for(const w of CHEF_WINDOWS){const h=w.top-w.bottom,y=(w.top+w.bottom)/2;const pane=rainGlassPane(w.width-.065,h-.065,w.x);batch.add(pane,windowGlass,[w.x,y,w.z]);pane.dispose();
  for(const x of [w.x-w.width/2,w.x,w.x+w.width/2])box(.055,h+.09,.24,[x,y,w.z],black,.009);
  for(const yy of [w.bottom,w.top])box(w.width+.08,.066,.24,[w.x,yy,w.z],black,.008);
  box(w.width+.16,.075,.42,[w.x,w.bottom-.025,w.z],stone,.009);
 }
 box(W,.21,D,[B.x,H-.105,B.z],m.limestone,.03);
 box(W+.18,.09,D+.18,[B.x,H+.045,B.z],black,.015);
 // Continuous warm timber acoustic ceiling, no hundreds of independent draws.
 for(let x=B.x1+.48;x<B.x2-.4;x+=.34)box(.075,.11,D-.65,[x,3.78,B.z],timber,.009);
 // Honed stone floor with calibrated meter-scale joints.
 for(let x=B.x1+1.6;x<B.x2-.3;x+=1.6)box(.008,.004,D-.5,[x,.009,B.z],black);
 for(let z=B.z1+1.6;z<B.z2-.3;z+=1.6)box(W-.5,.004,.008,[B.x,.009,z],black);
 // Interior wall skirts and brass reveals, repeated modularity but exact joins.
 for(const x of [B.x1+.27,B.x2-.27])for(const [a,b] of x<B.x?[[B.z1+.25,E.z-E.width/2],[E.z+E.width/2,B.z2-.25]]:[[B.z1+.25,B.z2-.25]])box(.055,.12,b-a,[x,.07,(a+b)/2],black,.005);
 for(const z of [B.z1+.27,B.z2-.27])box(W-.52,.12,.055,[B.x,.07,z],black,.005);
 // Existing shared native glass hinge/hold/collision rather than bespoke door state.
 const door=hingedDoor(root,kit,interact,"z",B.x1+.125,E.z,E.width,0,"Chef's kitchen entrance",1,false,true);
 for(const z of [E.z-E.width/2-.05,E.z+E.width/2+.05])box(.32,2.84,.12,[B.x1+.125,1.42,z],stainless,.013);
 box(.32,.09,E.width+.22,[B.x1+.125,2.80,E.z],stainless,.012);
 const text=paint(1024,192,(c,w,h)=>{c.fillStyle="#24332f";c.fillRect(0,0,w,h);c.strokeStyle="#b69b74";c.lineWidth=5;c.strokeRect(9,9,w-18,h-18);c.fillStyle="#f0e9d8";c.textAlign="center";c.font="600 66px system-ui";c.fillText("THE CHEF'S TABLE",w/2,91);c.font="28px system-ui";c.fillText("ESTATE DEMONSTRATION KITCHEN",w/2,147);});
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(3.24,.608),new THREE.MeshStandardMaterial({map:text,roughness:.83}));sign.position.set(B.x1-.016,3.37,E.z);sign.rotation.y=-Math.PI/2;root.add(sign);
 // Island cabinetry: inset door seams, recessed kick, true stone edge, handle rails.
 function island(z:number,palette:boolean){
  box(3.58,.12,1.24,[B.x,.07,z],black,.018);
  box(3.65,.79,1.33,[B.x,.52,z],enamel,.025);
  box(3.8,.085,1.48,[B.x,.980,z],stone,.022);
  for(const s of [-1,1])for(let i=0;i<4;i++){
   const x=B.x-1.37+i*.91,face=z+s*.674;
   box(.875,.65,.035,[x,.52,face],enamel,.011);
   box(.78,.009,.008,[x,.67,face+s*.020],brass,.001);
   batch.rod([x-.20,.82,face+s*.055],[x+.20,.82,face+s*.055],.013,stainless,8);
   for(const dx of [-.19,.19])batch.rod([x+dx,.82,face],[x+dx,.82,face+s*.055],.010,stainless,8);
  }
  if(palette){
   box(1.25,.013,.79,[B.x,1.029,z],darkGlass,.032);
   for(const dx of [-.38,.38])for(const dz of [-.27,.27]){
    const ring=new THREE.TorusGeometry(.145,.005,5,compact?18:28);ring.rotateX(-Math.PI/2);batch.add(ring,stainless,[B.x+dx,1.038,z+dz]);ring.dispose();
   }
   // Vent canopy physically suspended above the demonstration island.
   box(2.90,.19,1.07,[B.x,2.78,z],stainless,.028);
   box(1.72,.66,.62,[B.x,3.18,z],stainless,.018);
   for(let x=B.x-1.18;x<=B.x+1.2;x+=.14)box(.06,.018,.65,[x,2.671,z],black,.004);
   box(2.5,.022,.12,[B.x,2.668,z-.43],glow,.008);
   const lamp=bakeLineEmitter(bakeFixture(new THREE.SpotLight(0xfff1df,17,3.6,.86,.55,2),"fixed"),2.5,[1,0,0]);lamp.position.set(B.x,2.64,z-.43);lamp.target.position.set(B.x,.99,z);lamp.userData.chef=true;root.add(lamp,lamp.target);
  }else{
   box(.55,.035,.70,[B.x,1.04,z],timber,.028);
   for(const dx of [-.80,.80]){
    batch.add(cylG(.27,.245,.025,compact?20:32),m.trim,[B.x+dx,1.035,z]);
    batch.add(cylG(.18,.18,.008,compact?20:32),stone,[B.x+dx,1.051,z]);
   }
  }
 }
 island(56.5,true);island(60.5,false);
 // Full east appliance wall: paired tall cabinets, fridge, presentation oven,
 // sink bench, drainboard, banked storage and cool perforated toe grille.
 for(const z of [53.15,55.85,58.45,61.65,64.35,67.55]){
  box(.94,2.29,1.24,[70.80,1.20,z],enamel,.024);
  for(const yy of [.60,1.79]){box(.045,1.07,1.16,[70.30,yy,z],timber,.015);batch.rod([70.245,yy-.23,z-.43],[70.245,yy+.23,z-.43],.014,stainless,8);}
 }
 function equipment(z:number,w:number,fridge:boolean){
  box(.98,2.32,w,[70.77,1.21,z],stainless,.032);
  if(fridge){for(const y of [.55,1.72]){box(.051,1.07,w-.09,[70.255,y,z],stainless,.018);batch.rod([70.18,y-.34,z+.33],[70.18,y+.34,z+.33],.019,stainless,10);}}
  else{for(const y of [.67,1.64]){box(.059,.78,w-.11,[70.25,y,z],darkGlass,.025);box(.062,.11,w-.11,[70.245,y+.43,z],black,.012);batch.rod([70.17,y+.33,z-.36],[70.17,y+.33,z+.36],.017,stainless,12);}}
  for(let j=0;j<7;j++)box(.058,.012,w-.16,[70.252,.084+j*.019,z],black,.002);
 }
 equipment(54.5,1.12,true);equipment(60.5,1.25,false);
 // Other wall segments are regular base cabinet modules with continuous counter.
 for(const z of [57.2,63.1,65.92]){
  box(.96,.82,1.22,[70.80,.51,z],enamel,.018);box(1.03,.075,1.28,[70.76,.972,z],stone,.014);
  for(const dz of [-.3,.3])batch.rod([70.24,.81,z+dz-.17],[70.24,.81,z+dz+.17],.014,stainless,8);
 }
 // Tasting counter plus three native stools, facing the demonstration islands.
 box(6.7,.085,.80,[B.x,.985,66.63],stone,.025);box(6.4,.79,.55,[B.x,.53,66.83],timber,.015);
 for(const [i,p] of CHEF_SEATS.entries()){
  batch.add(cylG(.24,.28,.09,compact?12:20),black,[p.x,.05,p.z]);batch.add(cylG(.05,.065,.68,12),stainless,[p.x,.4,p.z]);
  batch.add(cylG(.29,.27,.12,compact?16:24),enamel,[p.x,.77,p.z]);
  const foot=new THREE.TorusGeometry(.18,.017,6,compact?14:24);foot.rotateX(-Math.PI/2);batch.add(foot,stainless,[p.x,.34,p.z]);foot.dispose();
  box(.49,.32,.11,[p.x,1.01,p.z+.23],timber,.035);
  if(sit)interact([.58,1.15,.62],{x:p.x,y:.63,z:p.z},"Sit at chef's tasting counter",2.5,chefInside,()=>sit({k:"stool",n:`Chef tasting stool ${i+1}`,x:p.x,y:1.46,z:p.z,yaw:0,pitch:-.10,out:{x:p.x,z:p.outZ,yaw:0}}));
 }
 for(const f of chefFurniture())block(f.x,f.z,f.w,f.d,f.bottom,f.top);
 // Nine broad recessed LED apertures, one hood task light, all fixed probes.
 for(const p of CHEF_LIGHTS){
  box(1.58,.11,.32,[p.x,3.76,p.z],black,.013);box(1.40,.022,.20,[p.x,3.696,p.z],glow,.009);
  const lamp=bakeLineEmitter(bakeFixture(new THREE.SpotLight(0xffead6,40,6.3,.84,.48,2),"fixed"),1.40,[1,0,0]);lamp.position.set(p.x,p.y,p.z);lamp.target.position.set(p.tx,p.ty,p.tz);lamp.userData.chef=true;root.add(lamp,lamp.target);
 }
 const panel={x:60.02,y:1.18,z:58.73};box(.085,.28,.19,[panel.x,panel.y,panel.z],black,.018);box(.026,.095,.11,[panel.x-.054,panel.y,panel.z],glow,.009);
 interact([.23,.4,.27],panel,"Chef kitchen supply",2.5,chefInside,()=>housePower.toggle("chef"));
 const stepControls=buildChefControls(root,interact);
 return(p:Point,dt:number)=>{door(p,dt);stepControls(p);};
}
