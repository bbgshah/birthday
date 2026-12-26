import * as THREE from "three";
import {Batch} from "../src/rooms/auditorium/prop";
import {buildKit,finishes,type Seating,type Block} from "../src/rooms/mansion/kit";
import {buildFitness} from "../src/rooms/mansion/fitness";
import {FITNESS,FITNESS_ENTRY,FITNESS_BIKES,FITNESS_TREADMILLS,FITNESS_LIGHTS} from "../src/rooms/mansion/fitness-layout";
import {housePower,breakerFeed} from "../src/rooms/mansion/power";
export function checkFitness(){
 const root=new THREE.Group(),batch=new Batch(),seats:Seating[]=[],blocks:Block[]=[];
 const controls:{mesh:THREE.Mesh;label:string;range:number;available:(p:THREE.Vector3)=>boolean;action:()=>void}[]=[];
 const step=buildFitness(root,buildKit(batch,finishes(),blocks),(size,p,label,range,available,action)=>{
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshBasicMaterial());
  mesh.position.set(p.x,p.y,p.z);mesh.updateMatrixWorld();controls.push({mesh,label,range,available,action});
 },s=>seats.push(s));batch.flush(root,"Fitness verification");
 const lights:THREE.PointLight[]=[],screens:THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>[]=[];
 root.traverse(o=>{if(o instanceof THREE.PointLight&&o.userData.fitness)lights.push(o);if(o instanceof THREE.Mesh&&o.name.startsWith("Fitness rhythm console ·"))screens.push(o);});
 if(lights.length!==FITNESS_LIGHTS.length||lights.some(l=>!l.userData.bakeLayer)||screens.length!==4)throw Error("Missing fitness consoles or baked fixtures");
 const ray=new THREE.Raycaster(),camera=new THREE.PerspectiveCamera(70,1.6,.05,50);
 function hit(label:string,position:THREE.Vector3){
  const expected=controls.find(c=>c.label===label);if(!expected)throw Error("Control absent "+label);
  camera.position.copy(position);camera.lookAt(expected.mesh.position);camera.updateMatrixWorld();
  const active=controls.filter(c=>c.available(position));ray.setFromCamera(new THREE.Vector2(0,0),camera);
  const first=ray.intersectObjects(active.map(c=>c.mesh))[0],target=active.find(c=>c.mesh===first?.object);
  if(!target||target.label!==label||first.distance>target.range)throw Error("Ray missed "+label+", hit "+target?.label);
  target.action();
 }
 const versions:number[]=[];
 const specs=[...FITNESS_BIKES.map((s,i)=>({...s,n:"Bike "+(i+1),dx:1.12})),...FITNESS_TREADMILLS.map((s,i)=>({...s,n:"Treadmill "+(i+1),dx:-1.18}))];
 const master=housePower.state.master,enabled=housePower.state.fitness,grounds=housePower.state.grounds;
 housePower.set("master",true);housePower.set("fitness",true);housePower.set("grounds",true);
 try{
  for(const s of specs){
   const p=new THREE.Vector3(s.x+s.dx,1.65,s.z+.17),screen=screens.find(v=>v.name.endsWith(s.n))!,tex=screen.material.map!;
   const initial=tex.version;hit(s.n+" · START / STOP virtual rhythm",p);
   for(let n=0;n<25;n++)step(p,1/60);
   if(tex.version<=initial)throw Error("Console texture failed to update");
   hit(s.n+" · TAP when marker crosses target",p);step(p,.10);versions.push(tex.version);
   const remote=new THREE.Vector3(FITNESS_ENTRY.x,1.65,FITNESS_ENTRY.z-.8);
   step(remote,.02);const frozen=tex.version;for(let i=0;i<30;i++)step(remote,1/60);
   if(tex.version!==frozen)throw Error("Remote console uploads continued");
  }
  for(const c of controls.filter(c=>c.label==="Fitness bench seat"||c.label==="Stationary bike seat"))c.action();
  if(seats.length!==4)throw Error("Native seats missing");
  housePower.set("fitness",false);
  const p=new THREE.Vector3(FITNESS_BIKES[0].x+1.12,1.65,FITNESS_BIKES[0].z+.17);
  step(p,.12);
  if(housePower.on("fitness")||!housePower.on("grounds")||breakerFeed("fitness")!=="master")throw Error("Fitness breaker malfunction");
  if(controls.filter(c=>c.label.includes("virtual rhythm")||c.label.includes("marker crosses")).some(c=>c.available(p)))throw Error("Unpowered machine still interactive");
  const canvas=screens[0].material.map!.image as HTMLCanvasElement,off=canvas.getContext("2d")!.getImageData(20,20,1,1).data;
  if(off[0]>10||off[1]>20||off[2]>27)throw Error("Unpowered display lit");
 }finally{housePower.set("fitness",enabled);housePower.set("grounds",grounds);housePower.set("master",master);}
 const entrance=controls.find(c=>c.label==="South fitness studio entrance")!;
 entrance.action();for(let i=0;i<100;i++)step(new THREE.Vector3(FITNESS_ENTRY.x,1.65,FITNESS_ENTRY.z-.6),1/60);
 const blocked=(x:number,z:number)=>blocks.some(b=>b.bottom<1&&b.top>.06&&x>b.x1-.27&&x<b.x2+.27&&z>b.z1-.27&&z<b.z2+.27&&!b.open?.());
 if(blocked(FITNESS_ENTRY.x,FITNESS_ENTRY.z)||!blocked(FITNESS.x1,FITNESS.z))throw Error("Fitness door/wall collision incorrect");
 for(const seat of seats)if(blocked(seat.out.x,seat.out.z))throw Error("Seat exit clipped by equipment");
 return {consoles:screens.length,versions,fixtures:lights.length,seats:seats.length,controls:controls.length,blocks:blocks.length};
}
