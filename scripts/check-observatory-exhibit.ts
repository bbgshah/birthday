import * as THREE from "three";
import {Batch} from "../src/rooms/auditorium/prop";
import {buildKit,type Finish,type Interact,type Block,type Seating} from "../src/rooms/mansion/kit";
import {buildObservatory} from "../src/rooms/mansion/observatory";
import {OBSERVATORY,OBSERVATORY_TELESCOPE} from "../src/rooms/mansion/observatory-layout.ts";
import {housePower} from "../src/rooms/mansion/power";
import {gameStarMap,PARKED_SCOPE} from "../src/observatory-sky-model.ts";
export async function checkObservatoryExhibit(){
 const root=new THREE.Group(),batch=new Batch(),blocks:Block[]=[],controls=new Map<string,Parameters<Interact>[]>(),seats:Seating[]=[];
 const interact:Interact=(...args)=>{const group=controls.get(args[2])??[];group.push(args);controls.set(args[2],group);};
 const host=window as unknown as {SyncShared:Record<string,{get():Record<string,unknown>;set(value:Record<string,unknown>):void}>};
 housePower.set("master",true);housePower.set("observatory",true);
 // Use lightweight placeholder materials: native geometry, collision and
 // controls are tested without compiling scene shaders or baking textures.
 const materials=Object.fromEntries(["stone","trim","limestone","iron","steel","hardware","walnut","linen","brass","visionGlass"].map(key=>[key,new THREE.MeshStandardMaterial({color:0x8c929c})])) as unknown as Finish;
 const step=buildObservatory(root,buildKit(batch,materials,blocks),interact,spot=>seats.push(spot));
 batch.flush(root,"Observatory geometry fixture");
 const assert=(value:unknown,message:string)=>{if(!value)throw Error(message);};
 const q=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!;
 const scope=root.getObjectByName("Observatory tracking telescope")!;
 const inside={x:OBSERVATORY_TELESCOPE.x,y:1.6,z:OBSERVATORY_TELESCOPE.z+1.5};
 const checkDirection=(expected:readonly[number,number,number])=>new THREE.Vector3(0,1,0).applyQuaternion(scope.quaternion).distanceTo(new THREE.Vector3(...expected))<.0001;
 for(const item of controls.get("Sit in observatory")??[])item[5]();
 assert(seats.length===4,"Original observatory seats missing");
 const hit=controls.get("Open telescope star chart")?.[0];assert(hit&&hit[4](inside),"Native telescope interaction unavailable");hit![5]();
 assert(q<HTMLDialogElement>("dialog.observatory-exhibit").open,"Physical telescope did not open chart");
 assert(document.querySelectorAll(".observatory-chart circle").length>80,"Game star field missing");
 assert(q(".observatory-exhibit").textContent?.includes("not a real-world star catalogue"),"Illustrative disclosure missing");
 q<HTMLButtonElement>('.observatory-targets [data-target="north"]').click();step(inside,.016);
 assert(host.SyncShared["tap:observatory-target"].get().target==="north"&&checkDirection(gameStarMap().targets.north.direction),"Local chart selection did not aim existing mount");
 host.SyncShared["tap:observatory-target"].set({target:"east"});step(inside,.016);
 assert(checkDirection(gameStarMap().targets.east.direction)&&q(".observatory-readout").textContent?.includes("East star marker")&&q('.observatory-targets [data-target="east"]').getAttribute("aria-pressed")==="true","Shared target did not refresh native chart/position");
 host.SyncShared["tap:observatory-target"].set({target:"invalid"});
 assert(host.SyncShared["tap:observatory-target"].get().target==="east","Invalid target accepted");
 housePower.set("observatory",false);step(inside,.016);
 assert(checkDirection(PARKED_SCOPE)&&q(".observatory-power").textContent?.includes("Power off"),"Power transition did not park mount");
 housePower.set("observatory",true);step(inside,.016);assert(checkDirection(gameStarMap().targets.east.direction),"Supply restore did not resume target");
 q<HTMLButtonElement>(".observatory-tracking").click();step(inside,.016);
 assert(checkDirection(PARKED_SCOPE)&&host.SyncShared["tap:observatory-tracking"].get().open===false,"Tracking off did not park physical mount");
 const keyboard=document.querySelector<SVGGElement>('.observatory-chart [data-target="west"]')!;
 keyboard.dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true,cancelable:true}));step(inside,.016);
 assert(checkDirection(gameStarMap().targets.west.direction)&&host.SyncShared["tap:observatory-tracking"].get().open===true,"Keyboard chart target did not work");
 step({x:OBSERVATORY.x2+2,y:1.6,z:OBSERVATORY.z},.016);
 assert(!q<HTMLDialogElement>("dialog.observatory-exhibit").open,"Leaving observatory did not close chart");
 return {physicalInteraction:true,realGameStarMap:true,localTarget:true,sharedTarget:true,powerPark:true,trackingPark:true,keyboard:true,leaveCloses:true,originalSeats:seats.length};
}
