import * as THREE from "three";
import {Batch} from "../src/rooms/auditorium/prop";
import {buildKit,finishes,type Seating,type Block} from "../src/rooms/mansion/kit";
import {buildWorkshop,gearGeometry} from "../src/rooms/mansion/workshop";
import {WORKSHOP,WORKSHOP_ENTRY,WORKSHOP_LIGHTS,WORKSHOP_STATIONS} from "../src/rooms/mansion/workshop-layout";
import {housePower,breakerFeed} from "../src/rooms/mansion/power";
import {logicOutput,type WorkshopState} from "../src/rooms/mansion/workshop-model";
export function checkWorkshop(){
 const root=new THREE.Group(),batch=new Batch(),seats:Seating[]=[],blocks:Block[]=[];
 const controls:{mesh:THREE.Mesh;label:string;range:number;available:(p:THREE.Vector3)=>boolean;action:()=>void}[]=[];
 const step=buildWorkshop(root,buildKit(batch,finishes(),blocks),(size,p,label,range,available,action)=>{
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshBasicMaterial());mesh.position.set(p.x,p.y,p.z);mesh.updateMatrixWorld();
  controls.push({mesh,label,range,available,action});
 },s=>seats.push(s));
 batch.flush(root,"Workshop verification");
 const lights:THREE.PointLight[]=[],screens:THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>[]=[];
 root.traverse(o=>{if(o instanceof THREE.PointLight&&o.userData.workshop)lights.push(o);if(o instanceof THREE.Mesh&&o.name.startsWith("Workshop display ·"))screens.push(o);});
 if(lights.length!==WORKSHOP_LIGHTS.length||lights.some(l=>!l.userData.bakeLayer)||screens.length!==2)throw Error("Missing workshop display or fixture");
 const ray=new THREE.Raycaster(),camera=new THREE.PerspectiveCamera(70,1.6,.05,50);
 function hit(label:string,position:THREE.Vector3){
  const expected=controls.find(c=>c.label===label);if(!expected)throw Error("Control absent "+label);
  camera.position.copy(position);camera.lookAt(expected.mesh.position);camera.updateMatrixWorld();
  const active=controls.filter(c=>c.available(position));ray.setFromCamera(new THREE.Vector2(0,0),camera);
  const first=ray.intersectObjects(active.map(c=>c.mesh))[0],target=active.find(c=>c.mesh===first?.object);
  if(!target||target.label!==label||first.distance>target.range)throw Error("Ray missed "+label+", hit "+target?.label);
  target.action();
 }
 const sync=(window as unknown as {SyncShared:Record<string,{get():WorkshopState;set(v:WorkshopState):boolean}>}).SyncShared["tap:workshop-exhibits"];
 const left=new THREE.Vector3(WORKSHOP_STATIONS[0].x,1.65,WORKSHOP_STATIONS[0].z-1.8);
 const right=new THREE.Vector3(WORKSHOP_STATIONS[1].x,1.65,WORKSHOP_STATIONS[1].z-1.8);
 hit("Motion model · Run / pause",left);hit("Motion model · Speed",left);
 if(!sync.get().running||sync.get().speed!==2)throw Error("Virtual motion controls failed");
 const gears=root.children.filter((o):o is THREE.Mesh=>o instanceof THREE.Mesh&&o.geometry instanceof THREE.ExtrudeGeometry);
 if(gears.length!==2)throw Error("Missing physical gear model");
 step(left,1/60);
 const before=gears.map(g=>g.rotation.z);
 for(let i=0;i<40;i++)step(left,1/60);
 const animated=gears.map(g=>g.rotation.z);
 if(!animated.every((v,i)=>Math.abs(v-before[i])>.05)||(animated[0]-before[0])*(animated[1]-before[1])>=0)throw Error("Physical gears did not counterrotate");

 hit("Logic exhibit · Toggle A",right);hit("Logic exhibit · Toggle B",right);
 if(!logicOutput(sync.get().a,sync.get().b,sync.get().mode))throw Error("Boolean signal control failed");
 hit("Logic exhibit · Change gate",right);if(sync.get().mode!=="OR")throw Error("Gate selection failed");
 if(!sync.set({running:false,speed:0,a:true,b:false,mode:"XOR"}))throw Error("Shared state rejected");
 if(!logicOutput(sync.get().a,sync.get().b,sync.get().mode))throw Error("Shared Boolean output wrong");
 if(sync.set({...sync.get(),speed:99})!==false)throw Error("Invalid remote state accepted");
 for(const c of controls.filter(c=>c.label==="Workshop seat"))c.action();
 if(seats.length!==2)throw Error("Workshop seats missing");
 const master=housePower.state.master,enabled=housePower.state.workshop,campus=housePower.state.campus;
 housePower.set("master",true);housePower.set("campus",true);
 sync.set({...sync.get(),running:true});housePower.set("workshop",false);step(left,.02);
 const stopped=gears.map(g=>g.rotation.z);
 for(let i=0;i<30;i++)step(left,1/60);
 if(!gears.every((g,i)=>g.rotation.z===stopped[i]))throw Error("Workshop gears move without power");

 if(housePower.on("workshop")||!housePower.on("campus")||breakerFeed("workshop")!=="master")throw Error("Workshop breaker malfunction");
 if(controls.filter(c=>c.label.startsWith("Motion model")).some(c=>c.available(left)))throw Error("Unpowered exhibit still active");
 for(const screen of screens){
  const off=(screen.material.map!.image as HTMLCanvasElement).getContext("2d")!.getImageData(20,20,1,1).data;
  if(off[0]>15||off[1]>17||off[2]>20)throw Error("Unpowered screen is not blank");
 }
 housePower.set("workshop",enabled);housePower.set("campus",campus);housePower.set("master",master);
 const entrance=controls.find(c=>c.label==="Maker workshop entrance")!;entrance.action();
 for(let i=0;i<100;i++)step(new THREE.Vector3(WORKSHOP_ENTRY.x,1.65,WORKSHOP_ENTRY.z-.6),1/60);
 const blocked=(x:number,z:number)=>blocks.some(b=>b.bottom<1&&b.top>.06&&x>b.x1-.27&&x<b.x2+.27&&z>b.z1-.27&&z<b.z2+.27&&!b.open?.());
 if(blocked(WORKSHOP_ENTRY.x,WORKSHOP_ENTRY.z)||!blocked(WORKSHOP.x1,WORKSHOP.z))throw Error("Workshop entrance/wall collision wrong");
 const verts=[gearGeometry(.25,12),gearGeometry(.5,24)].map(g=>{const a=g.getAttribute("position");if([...a.array].some(n=>!Number.isFinite(n)))throw Error("Nonfinite gear geometry");const count=a.count;g.dispose();return count;});
 return {exhibits:screens.length,fixtures:lights.length,seats:seats.length,controls:controls.length,blocks:blocks.length,gearVertices:verts,gearRotation:animated};
}
