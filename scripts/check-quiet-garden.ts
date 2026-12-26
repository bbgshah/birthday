import * as THREE from "three";
import {Batch} from "../src/rooms/auditorium/prop";
import {buildKit,finishes,type Seating,type Block} from "../src/rooms/mansion/kit";
import {buildQuietGarden} from "../src/rooms/mansion/quiet-garden";
import {QUIET,QUIET_ENTRY,QUIET_LIGHTS,QUIET_POOLS,QUIET_PLANTS,QUIET_SEATS,QUIET_CONTROL,QUIET_SOURCE,quietDeckSurface} from "../src/rooms/mansion/quiet-garden-layout.ts";
import {campusPathAt} from "../src/rooms/mansion/campus-layout.ts";
import {createCollisionGrid} from "../src/rooms/collision-grid.ts";
import {within} from "../src/rooms/mansion/layout";
import {housePower,breakerFeed,shareHousePower} from "../src/rooms/mansion/power";
import {sampleRoomEnvironment} from "../src/rooms/mansion/environment-audio.ts";
import {bakedReflection,whenBakedReflectionsReady,requestHighReflection} from "../src/rooms/mansion/baked-reflections.ts";
import {chooseEstateProbe} from "../src/rooms/mansion/reflection-probes.ts";
import {isMobileScreen} from "../src/video-render";

export async function checkQuietGarden(){
 const mobile=isMobileScreen(navigator),root=new THREE.Group(),batch=new Batch(),seats:Seating[]=[],blocks:Block[]=[];
 const controls:{mesh:THREE.Mesh;label:string;range:number;available:(p:THREE.Vector3)=>boolean;action:()=>void}[]=[];
 // Matching release must actually decode the room-specific compact row.
 const reflection=bakedReflection("quiet");
 await whenBakedReflectionsReady();
 if(reflection.userData.reflectionResolution!==128)throw Error("Quiet compact reflection did not decode");
 requestHighReflection("quiet");
 const faces=reflection.images as HTMLCanvasElement[];
 if(faces.length!==6||faces.some(face=>!face||face.width<1||face.height!==face.width)||reflection.userData.probe!=="quiet")throw Error("Quiet local fallback cube invalid");
 if(chooseEstateProbe("campus",1.65,QUIET.x,QUIET.z,"quiet",{x1:0,x2:36,z1:-10,z2:20},4.2)!=="quiet")throw Error("Quiet local probe not selected");
 const materials=finishes();materials.glass.envMap=reflection;
 const step=buildQuietGarden(root,buildKit(batch,materials,blocks),(size,p,label,range,available,action)=>{
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshBasicMaterial());
  mesh.position.set(p.x,p.y,p.z);mesh.updateMatrixWorld();controls.push({mesh,label,range,available,action});
 },s=>seats.push(s));
 batch.flush(root,"Quiet garden verification",12);
 const lights:THREE.SpotLight[]=[],pools:THREE.Mesh<THREE.PlaneGeometry,THREE.MeshPhysicalMaterial>[]=[];
 let staticVertices=0,meshes=0;
 root.traverse(o=>{
  if(o instanceof THREE.SpotLight&&o.userData.quiet)lights.push(o);
  if(o instanceof THREE.Mesh){
   meshes++;const vertex=o.geometry.getAttribute("position");staticVertices+=vertex.count;
   if([...vertex.array].some(n=>!Number.isFinite(n)))throw Error("Non-finite quiet garden geometry");
   if(o.name==="Quiet garden pool")pools.push(o as typeof pools[number]);
  }
 });
 if(lights.length!==QUIET_LIGHTS.length||lights.some(l=>l.userData.bakeLayer!=="fixed")||pools.length!==2)throw Error("Missing native fixture/pools");
 if(!pools.every(p=>p.material.envMap===reflection&&p.material.ior===1.333&&p.material.normalMap))throw Error("Pool material is not real dielectric/reflection map");
 const jet=root.getObjectByName("Quiet garden water spout"),drops=root.getObjectByName("Quiet garden drops") as THREE.InstancedMesh;
 if(!jet||!drops||drops.instanceMatrix.count!==(mobile?5:10))throw Error("Missing water or bad mobile particle budget");
 if(jet.visible)throw Error("Default-off water visible before first native step");
 const collision=createCollisionGrid(blocks);
 const blocked=(x:number,z:number)=>collision.candidates(x,z,.28).some(b=>.34>=b.bottom&&.06<b.top&&within(b,x,z,-.28)&&!b.open?.());
 if(!campusPathAt(QUIET_ENTRY.x,62.25))throw Error("Campus connector missing");
 for(let z=62.25;z<73;z+=.09)if(blocked(QUIET_ENTRY.x,z))throw Error("Blocked central route "+z);
 for(const p of [...QUIET_POOLS,...QUIET_PLANTS,QUIET_CONTROL])if(!blocked(p.x,p.z))throw Error("Missing physical collision");
 if(!blocked(QUIET.x1+.25,QUIET.z)||!blocked(QUIET.x2-.25,QUIET.z))throw Error("Side screen collision not modeled");
 if(quietDeckSurface(QUIET.x,68)!=="wood"||quietDeckSurface(QUIET.x1+1,65)!=="tile")throw Error("Incorrect deck footsteps");
 const ray=new THREE.Raycaster(),camera=new THREE.PerspectiveCamera(70,1.6,.05,50);
 function hit(label:string,position:THREE.Vector3,closest?:{x:number;z:number}){
  const candidates=controls.filter(c=>c.label===label);
  const expected=closest?candidates.find(c=>Math.abs(c.mesh.position.x-closest.x)<.05&&Math.abs(c.mesh.position.z-closest.z)<.05):candidates[0];
  if(!expected)throw Error("Control missing "+label);
  camera.position.copy(position);camera.lookAt(expected.mesh.position);camera.updateMatrixWorld();
  const active=controls.filter(c=>c.available(position));ray.setFromCamera(new THREE.Vector2(0,0),camera);
  const first=ray.intersectObjects(active.map(c=>c.mesh))[0],target=active.find(c=>c.mesh===first?.object);
  if(target!==expected||first.distance>target.range)throw Error("Ray missed "+label+", hit "+target?.label);
  target.action();
 }
 for(const p of QUIET_SEATS){
  if(!blocked(p.x,p.z)||blocked(p.exitX,p.z))throw Error("Seat collision/exit invalid");
  hit("Sit by the reflecting pool",new THREE.Vector3(p.exitX,1.64,p.z),p);
 }
 if(seats.length!==4||seats.some(seat=>blocked(seat.out.x,seat.out.z)))throw Error("Native seats/standing exits missing");
 shareHousePower();
 const sync=(window as unknown as {SyncShared:Record<string,{get:()=>any;set:(v:unknown)=>void}>}).SyncShared;
 const water=sync["tap:quiet-water"];
 if(!water||water.get().open!==false)throw Error("Optional water must default off");
 const master=housePower.state.master,enabled=housePower.state.quiet,campus=housePower.state.campus;
 housePower.set("master",true);housePower.set("campus",true);housePower.set("quiet",true);
 const listener=new THREE.Vector3(QUIET_SOURCE.x+1.6,1.64,QUIET_SOURCE.z),consolePosition=new THREE.Vector3(QUIET_CONTROL.x,1.64,QUIET_ENTRY.z+.15);
 const sound=(position=listener,zone="quiet")=>sampleRoomEnvironment(zone,position,sync).water.find(s=>s.id==="quiet-water");
 step(listener,1/60);
 if(jet.visible||sound()?.gain!==0)throw Error("Default pump active");
 hit("Quiet water circulation",consolePosition);step(listener,1/60);
 if(!jet.visible||water.get().open!==true||drops.count!==(mobile?5:10)||!(Number(sound()?.gain)>0))throw Error("Pump visual/audio not activated");
 const rippleBefore=pools[0].material.normalMap!.offset.clone();
 for(let i=0;i<15;i++)step(listener,1/60);
 if(pools[0].material.normalMap!.offset.equals(rippleBefore))throw Error("Water normal phase does not move");
 const firstDrop=new THREE.Matrix4();drops.getMatrixAt(0,firstDrop);for(let i=0;i<10;i++)step(listener,1/60);
 const laterDrop=new THREE.Matrix4();drops.getMatrixAt(0,laterDrop);if(firstDrop.equals(laterDrop))throw Error("Water drops did not move");
 if(sound(new THREE.Vector3(60,1.64,77),"campus")?.gain!==0||sound(new THREE.Vector3(QUIET_SOURCE.x,-14,QUIET_SOURCE.z),"auditorium")?.gain!==0)throw Error("Spout leaks outside bounded zone");
 hit("Quiet garden lights",consolePosition);step(listener,1/60);
 if(housePower.on("quiet")||!housePower.on("campus")||jet.visible||sound()?.gain!==0||breakerFeed("quiet")!=="master"||water.get().open!==true)throw Error("Independent breaker failed to suppress water while preserving shared setting");
 hit("Quiet garden lights",consolePosition);step(listener,1/60);
 if(!jet.visible||!housePower.on("quiet"))throw Error("Pump wanted state lost on power restore");
 water.set({open:"invalid"});if(water.get().open!==true)throw Error("Invalid remote pump state accepted");
 water.set({open:false});step(listener,1/60);if(jet.visible||sound()?.gain!==0)throw Error("Shared off did not suppress pump");
 water.set({open:true});step(listener,1/60,false);if(jet.visible)throw Error("Culled garden still animates water");
 step(listener,1/60,true);if(!jet.visible)throw Error("Garden did not recover from culling");
 water.set({open:false});step(listener,1/60);
 housePower.set("quiet",enabled);housePower.set("campus",campus);housePower.set("master",master);
 return {mobile,staticVertices,meshes,fixtures:lights.length,pools:pools.length,seats:seats.length,controls:controls.length,blocks:blocks.length,dropCapacity:drops.instanceMatrix.count,reflectionResolution:reflection.userData.reflectionResolution,reflectionFaces:faces.length,defaultOff:true};
}
