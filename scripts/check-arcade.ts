import * as THREE from "three";
import {Batch} from "../src/rooms/auditorium/prop";
import {buildKit,finishes,type Seating,type Block} from "../src/rooms/mansion/kit";
import {buildArcade} from "../src/rooms/mansion/arcade";
import {ARCADE,ARCADE_ENTRY,ARCADE_CABINETS,ARCADE_LIGHTS} from "../src/rooms/mansion/arcade-layout";
import {housePower,breakerFeed} from "../src/rooms/mansion/power";
export function checkArcade(){
 const root=new THREE.Group(),batch=new Batch(),seats:Seating[]=[],blocks:Block[]=[];
 const controls:{mesh:THREE.Mesh;label:string;range:number;available:(p:THREE.Vector3)=>boolean;action:()=>void}[]=[];
 const step=buildArcade(root,buildKit(batch,finishes(),blocks),(size,p,label,range,available,action)=>{
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshBasicMaterial());mesh.position.set(p.x,p.y,p.z);mesh.updateMatrixWorld();
  controls.push({mesh,label,range,available,action});
 },s=>seats.push(s));
 batch.flush(root,"Arcade verification");
 const lights:THREE.PointLight[]=[],screens:THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>[]=[];
 root.traverse(o=>{if(o instanceof THREE.PointLight&&o.userData.arcade)lights.push(o);if(o instanceof THREE.Mesh&&o.name.startsWith("Arcade cabinet ·"))screens.push(o);});
 if(lights.length!==ARCADE_LIGHTS.length||lights.some(l=>!l.userData.bakeLayer)||screens.length!==3)throw Error("Missing cabinet or fixture");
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
 for(const cabinet of ARCADE_CABINETS){
  const p=new THREE.Vector3(cabinet.x,1.65,cabinet.z+1.8),screen=screens.find(s=>s.name.endsWith(cabinet.name))!,tex=screen.material.map!;
  const initial=tex.version;
  hit(cabinet.name+" · START",p);for(let n=0;n<30;n++)step(p,1/60);
  if(tex.version<=initial)throw Error("Cabinet canvas failed to update");
  hit(cabinet.name+" · 1 · Amber",p);step(p,.02);versions.push(tex.version);
  step(new THREE.Vector3(29,1.65,57),.02);
 }
 for(const c of controls.filter(c=>c.label==="Arcade spectator bench"))c.action();
 if(seats.length!==4)throw Error("Spectator seats missing");
 const master=housePower.state.master,enabled=housePower.state.arcade,grounds=housePower.state.grounds;
 housePower.set("master",true);housePower.set("grounds",true);housePower.set("arcade",false);const p=new THREE.Vector3(29,1.65,50);step(p,.02);
 if(housePower.on("arcade")||!housePower.on("grounds")||breakerFeed("arcade")!=="master")throw Error("Arcade breaker malfunction");
 if(controls.filter(c=>c.label.startsWith("PATTERN VAULT")).some(c=>c.available(p)))throw Error("Unpowered arcade controls still active");
 const canvas=screens[1].material.map!.image as HTMLCanvasElement,off=canvas.getContext("2d")!.getImageData(20,20,1,1).data;
 if(off[0]>15||off[1]>17||off[2]>20)throw Error("Unpowered screen is not blank");
 housePower.set("arcade",enabled);housePower.set("grounds",grounds);housePower.set("master",master);
 const entrance=controls.find(c=>c.label==="Arcade pavilion entrance")!;entrance.action();
 for(let i=0;i<100;i++)step(new THREE.Vector3(ARCADE_ENTRY.x,1.65,ARCADE_ENTRY.z+.6),1/60);
 const blocked=(x:number,z:number)=>blocks.some(b=>b.bottom<1&&b.top>.06&&x>b.x1-.27&&x<b.x2+.27&&z>b.z1-.27&&z<b.z2+.27&&!b.open?.());
 if(blocked(ARCADE_ENTRY.x,ARCADE_ENTRY.z)||!blocked(ARCADE.x1,ARCADE.z))throw Error("Arcade entrance/wall collision wrong");
 return {cabinets:screens.length,versions,fixtures:lights.length,seats:seats.length,controls:controls.length,blocks:blocks.length,off:[...off]};
}
