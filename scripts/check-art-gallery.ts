import * as THREE from "three";
import {Batch} from "../src/rooms/auditorium/prop";
import {buildKit,finishes,type Seating,type Block} from "../src/rooms/mansion/kit";
import {buildArtGallery} from "../src/rooms/mansion/art-gallery";
import {ART,ART_ENTRY,ART_LIGHTS,ART_INSTALLATIONS,ART_BENCHES} from "../src/rooms/mansion/art-layout";
import {housePower,breakerFeed} from "../src/rooms/mansion/power";
export function checkArtGallery(){
 const root=new THREE.Group(),batch=new Batch(),seats:Seating[]=[],blocks:Block[]=[];
 const controls:{mesh:THREE.Mesh;label:string;range:number;available:(p:THREE.Vector3)=>boolean;action:()=>void}[]=[];
 const step=buildArtGallery(root,buildKit(batch,finishes(),blocks),(size,p,label,range,available,action)=>{
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshBasicMaterial());mesh.position.set(p.x,p.y,p.z);mesh.updateMatrixWorld();controls.push({mesh,label,range,available,action});
 },s=>seats.push(s));
 batch.flush(root,"Art gallery verification");
 const lights:THREE.SpotLight[]=[];
 root.traverse(o=>{if(o instanceof THREE.SpotLight&&o.userData.art)lights.push(o);});
 if(lights.length!==ART_LIGHTS.length||lights.some(l=>l.userData.bakeLayer!=="fixed"))throw Error("Missing gallery baked fixture");
 const ray=new THREE.Raycaster(),camera=new THREE.PerspectiveCamera(70,1.6,.05,50);
 function hit(label:string,position:THREE.Vector3){
  const expected=controls.find(c=>c.label===label);if(!expected)throw Error("Control absent "+label);
  camera.position.copy(position);camera.lookAt(expected.mesh.position);camera.updateMatrixWorld();
  const active=controls.filter(c=>c.available(position));ray.setFromCamera(new THREE.Vector2(0,0),camera);
  const first=ray.intersectObjects(active.map(c=>c.mesh))[0],target=active.find(c=>c.mesh===first?.object);
  if(!target||target.label!==label||first.distance>target.range)throw Error("Ray missed "+label+", hit "+target?.label);
  target.action();
 }
 const master=housePower.state.master,enabled=housePower.state.art,campus=housePower.state.campus;
 housePower.set("master",true);housePower.set("campus",true);housePower.set("art",true);
 const outside=new THREE.Vector3(ART_ENTRY.x,1.64,ART_ENTRY.z-1.60);
 const inside=new THREE.Vector3(ART_ENTRY.x,1.64,ART_ENTRY.z+1.60);
 const blocked=(x:number,z:number)=>blocks.some(b=>b.bottom<1&&b.top>.06&&x>b.x1-.27&&x<b.x2+.27&&z>b.z1-.27&&z<b.z2+.27&&!b.open?.());
 if(!blocked(ART_ENTRY.x,ART_ENTRY.z))throw Error("Door not closed");
 hit("Art gallery entrance",outside);for(let i=0;i<100;i++)step(outside,1/60);
 if(blocked(ART_ENTRY.x,ART_ENTRY.z)||!blocked(ART.x1,ART.z))throw Error("Open door or wall collision wrong");
 const moving=ART_INSTALLATIONS.map(p=>{
  const rotor=root.getObjectByName("Kinetic installation · "+p.name);if(!rotor)throw Error("Missing artwork");
  let vertices=0;rotor.traverse(o=>{if(o instanceof THREE.Mesh){const attr=o.geometry.getAttribute("position");vertices+=attr.count;if([...attr.array].some(n=>!Number.isFinite(n)))throw Error("Invalid geometry");}});
  if(vertices<=50)throw Error("Artwork has no physical geometry");
  return {p,rotor,vertices};
 });
 for(const {p} of moving)hit(p.name+" · change pose",new THREE.Vector3(p.x,1.64,p.z-p.size/2-1.35));
 for(let i=0;i<60;i++)step(inside,1/60);
 const rotation=moving.map(x=>x.rotor.rotation.y);if(rotation.some(v=>v<=.05))throw Error("Artwork did not move");
 for(let i=0;i<20;i++)step(inside,1/60);
 housePower.set("art",false);const halted=moving.map(x=>x.rotor.rotation.y);
 for(let i=0;i<60;i++)step(inside,1/60);
 if(!moving.every((x,i)=>x.rotor.rotation.y===halted[i])||housePower.on("art")||!housePower.on("campus")||breakerFeed("art")!=="master")throw Error("Art breaker not independent");
 if(controls.filter(c=>c.label.endsWith("change pose")).some(c=>c.available(inside)))throw Error("Unpowered artwork still active");
 for(const c of controls.filter(c=>c.label==="Gallery viewing bench"))c.action();
 if(seats.length!==ART_BENCHES.length*2)throw Error("Gallery seats absent");
 housePower.set("art",enabled);housePower.set("campus",campus);housePower.set("master",master);
 return {artworks:moving.length,vertices:moving.map(x=>x.vertices),rotation,fixtures:lights.length,controls:controls.length,seats:seats.length,blocks:blocks.length};
}
