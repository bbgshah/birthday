import * as THREE from "three";
import {Batch} from "../src/rooms/auditorium/prop";
import {buildKit,finishes,type Block,type Seating,type Interact} from "../src/rooms/mansion/kit";
import {buildChefKitchen} from "../src/rooms/mansion/chef-kitchen.ts";
import {buildCampus} from "../src/rooms/mansion/campus.ts";
import {CHEF_GATE,CHEF_ENTRY,CHEF_APPLIANCES,CHEF_SEATS,CHEF_CAPTURE} from "../src/rooms/mansion/chef-layout.ts";
import {PLATING_CARDS} from "../src/rooms/mansion/rooms/kitchen-model.ts";
import {housePower,bakedTransportOwner,shareHousePower} from "../src/rooms/mansion/power";
import {estateStandingClear} from "../src/rooms/resume-position.ts";
import {createCollisionGrid} from "../src/rooms/collision-grid.ts";
import {estateZone} from "../src/rooms/mansion/layout";
import {roomControls} from "../src/phone-house";
import {isMobileScreen} from "../src/video-render";
export function checkChefKitchen(){
 const root=new THREE.Group(),batch=new Batch(),blocks:Block[]=[],m=finishes(),kit=buildKit(batch,m,blocks);
 const controls:{mesh:THREE.Mesh;label:string;range:number;available:(p:THREE.Vector3)=>boolean;action:()=>void}[]=[],seats:Seating[]=[];
 const interaction:Interact=(size,p,label,range,available,action)=>{
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshBasicMaterial());mesh.position.set(p.x,p.y,p.z);mesh.updateMatrixWorld();controls.push({mesh,label,range,available,action});
 };
 const garden=new THREE.Group();buildCampus(kit,garden,()=>{},{grass:m.plaster,paving:m.stone,gravel:m.limestone});
 const step=buildChefKitchen(root,kit,interaction,s=>seats.push(s));batch.flush(root,"Chef fixture",12);
 root.updateMatrixWorld(true);
 const g=createCollisionGrid(blocks),clear=(x:number,z:number)=>estateStandingClear(x,z,0,.28,()=>g.candidates(x,z,.28));
 for(let x=55.8;x<59;x+=.05)if(!clear(x,CHEF_GATE.z))throw Error("Native chef gate blocked "+x);
 for(const z of [56,58,63,67])if(clear(57,z))throw Error("Native east boundary gap "+z);
 if(clear(CHEF_ENTRY.x+.125,CHEF_ENTRY.z))throw Error("Closed native leaf not collidable");
 controls.find(c=>c.label==="Chef's kitchen entrance")!.action();
 const outside=new THREE.Vector3(58.6,1.65,60.5);for(let i=0;i<110;i++)step(outside,1/60);
 if(!clear(CHEF_ENTRY.x+.125,CHEF_ENTRY.z))throw Error("Native glass leaf did not open");
 for(let x=58.5;x<62.8;x+=.08)if(!clear(x,60.5))throw Error("Native entrance route blocked "+x);
 if(estateZone(65.4,60.5,0)!=="chef"||estateZone(58.6,60.5,0)!=="campus"||!clear(CHEF_CAPTURE[0],CHEF_CAPTURE[2])||clear(65.4,60.5))throw Error("Zone or island collision failed");
 const ray=new THREE.Raycaster(),camera=new THREE.PerspectiveCamera(70,1.6,.05,50);
 function hit(label:string,p:THREE.Vector3){
  const wanted=controls.find(c=>c.label===label);if(!wanted||!clear(p.x,p.z))throw Error("Control missing or approach blocked "+label);
  camera.position.copy(p);camera.lookAt(wanted.mesh.position);camera.updateMatrixWorld();const active=controls.filter(c=>c.available(p));ray.setFromCamera(new THREE.Vector2(0,0),camera);
  const first=ray.intersectObjects(active.map(c=>c.mesh))[0];if(first?.object!==wanted.mesh||first.distance>wanted.range)throw Error("Ray miss "+label);wanted.action();
 }
 housePower.set("master",true);housePower.set("chef",true);housePower.set("campus",true);shareHousePower();
 const host=window as any,standing=new THREE.Vector3(62.8,1.65,60.5);host.Room={rooms:{current:()=>"chef"},camera:{position:standing}};
 let total=0,meshes=0,fixtures=0,nonbaked=0;root.traverse(o=>{if(o instanceof THREE.Mesh){total+=o.geometry.getAttribute("position").count;meshes++;}if(o instanceof THREE.Light){if(o.userData.bakeLayer==="fixed"&&o.userData.chef===true)fixtures++;else nonbaked++;}});
 step(standing,.016);if(root.getObjectByName("Chef live virtual indicators"))throw Error("Offline default indicator allocation");
 for(const a of CHEF_APPLIANCES)if(host.SyncShared[a.channel].get().open!==false)throw Error("Chef default mode on");
 const close=()=>document.querySelector<HTMLButtonElement>("#chef-studio [data-close]")!.click();
 hit(CHEF_APPLIANCES[0].label,new THREE.Vector3(65.4,1.65,54.85));close();
 hit(CHEF_APPLIANCES[1].label,new THREE.Vector3(68.6,1.65,60.5));close();
 hit(CHEF_APPLIANCES[2].label,new THREE.Vector3(68.6,1.65,54.5));close();
 step(standing,.016);const indicator=root.getObjectByName("Chef live virtual indicators")!;if(!indicator?.visible)throw Error("Virtual displays not visible");
 hit("Open private plating studio",new THREE.Vector3(65.4,1.65,58.85));const dialog=document.querySelector<HTMLDialogElement>("#chef-studio")!;
 for(const id of PLATING_CARDS[0].symbols)dialog.querySelector<HTMLButtonElement>("[data-symbol='"+id+"']")!.click();
 dialog.querySelector<HTMLButtonElement>("[data-prepare]")!.click();dialog.querySelector<HTMLButtonElement>("[data-present]")!.click();
 if(!dialog.querySelector("[data-progress]")!.textContent!.includes("Private plates: 1"))throw Error("Private fictional plate incomplete");close();
 const home=roomControls();if(home.zone!=="chef"||home.supply!=="chef"||home.items.length!==4)throw Error("Chef Phone Home not integrated");
 const pantry=home.items.find(i=>i.name===CHEF_APPLIANCES[2].label)!;pantry.change();step(standing,.016);if(host.SyncShared[CHEF_APPLIANCES[2].channel].get().open)throw Error("Phone mode toggle failed");pantry.change();
 housePower.set("chef",false);step(standing,.016);if(indicator.visible||pantry.status?.()!=="No supply"||!housePower.on("campus")||bakedTransportOwner(65,1.6,60.5)!=="chef"||bakedTransportOwner(57,1.6,60.5)!=="campus")throw Error("Independent chef supply or transport failed");
 housePower.set("chef",true);step(standing,.016);if(!indicator.visible||!pantry.on())throw Error("Restored wanted mode failed");
 for(const p of CHEF_SEATS){const c=controls.find(c=>c.label==="Sit at chef's tasting counter"&&Math.abs(c.mesh.position.x-p.x)<.01)!;c.action();if(!clear(p.x,p.outZ))throw Error("Tasting seat exit blocked");}
 if(seats.length!==3||fixtures!==10||nonbaked||total>85000)throw Error("Fixture budget mismatch: "+[total,fixtures,nonbaked,seats.length]);
 return {mobile:isMobileScreen(navigator),vertices:total,meshes,fixtures,nonbaked,seats:seats.length,controls:controls.length,nativeGate:true,nativeDoor:true,phoneHome:true,privateCompleted:1,offlineDefaultUntouched:true};
}
