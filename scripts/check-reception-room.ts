import * as THREE from "three";
import {Batch} from "../src/rooms/auditorium/prop";
import {buildKit,finishes,type Block,type Interact,type Seating} from "../src/rooms/mansion/kit";
import {buildReception} from "../src/rooms/mansion/reception";
import {RECEPTION,RECEPTION_ENTRY,RECEPTION_SEATS} from "../src/rooms/mansion/reception-layout.ts";
import {housePower} from "../src/rooms/mansion/power";
import {installPartyCountdown,getPartyCountdown,COUNTDOWN_KEY} from "../src/party-countdown.ts";
import {getReceptionSchedule,RECEPTION_SCHEDULE_KEY} from "../src/reception-schedule.ts";
import {mapPrefs} from "../src/house-map-state.ts";
import {receptionChecklist} from "../src/reception-planning-model.ts";
import {openRoomRenderer} from "../src/rooms/renderer";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {installLightProbes} from "../src/rooms/mansion/light-probes";
export async function checkReceptionRoom(){
 const scene=new THREE.Scene(),root=new THREE.Group();scene.add(root);scene.background=new THREE.Color(0xa3b8c9);
 const batch=new Batch(),blocks:Block[]=[],controls=new Map<string,Parameters<Interact>[]>(),seated:Seating[]=[];
 const interact:Interact=(...args)=>{const a=controls.get(args[2])??[];a.push(args);controls.set(args[2],a);};
 const host=window as unknown as {Room:unknown;AU:unknown;SyncShared:Record<string,{get():Record<string,unknown>;set(v:Record<string,unknown>):void}>};
 host.AU={door(){}};
 let zone="reception";const pos={x:6.9,y:1.6,z:52};
 host.Room={rooms:{ids:["reception","future-annex"],current:()=>zone,floor:()=>0,inspect:(id:string)=>id==="reception"?{...RECEPTION,floor:0,entrance:RECEPTION_ENTRY}:undefined},camera:{position:pos,rotation:{y:0}},state:{},toggle(){}};
 installPartyCountdown();const step=buildReception(root,buildKit(batch,finishes(),blocks),interact,spot=>seated.push(spot));batch.flush(root,"Reception room test");
 const assert=(v:unknown,msg:string)=>{if(!v)throw Error(msg);};const click=(label:string)=>controls.get(label)![0][5]();
 const q=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!,inside={x:6.9,y:1.6,z:54},approach={x:6.9,y:1.6,z:59.2};
 const door=blocks.find(b=>b.open);
 assert(door&&!door.open!(),"Entrance starts sealed");click("Guest reception entrance");for(let i=0;i<50;i++)step(approach,.05);assert(door!.open!(),"Door collision did not open");
 for(const item of controls.get("Reception guest chair")??[])item[5]();assert(seated.length===RECEPTION_SEATS.length,"Native guest seating missing");
 housePower.set("master",true);housePower.set("reception",true);click("Open reception directory screen");assert(q<HTMLDialogElement>("dialog.reception-panel").open,"Native directory did not open");
 const search=q<HTMLInputElement>("input[type=search]");search.value="reception";search.dispatchEvent(new Event("input",{bubbles:true}));assert(document.querySelectorAll(".reception-rooms [role=listitem]").length===1,"Room search did not filter registry");
 q<HTMLButtonElement>(".reception-rooms button").click();assert(mapPrefs().target==="reception"&&mapPrefs().guidance,"House Map route not set");assert(!q<HTMLDialogElement>("dialog.reception-panel").open,"Routing did not close dialog");
 click("Open reception directory screen");q<HTMLInputElement>(".reception-checklist input").click();assert(receptionChecklist().includes("route"),"Private checklist does not persist");
 [...document.querySelectorAll<HTMLButtonElement>(".reception-timer-actions button")].find(b=>b.textContent==="5 min")!.click();assert(getPartyCountdown()>Date.now()&&host.SyncShared[COUNTDOWN_KEY].get().deadline===getPartyCountdown(),"Countdown was not synchronized");
 const activity=q<HTMLSelectElement>(".reception-schedule-row select");activity.focus();activity.value="5";activity.dispatchEvent(new Event("change",{bubbles:true}));assert(getReceptionSchedule().first.activity===5,"Agenda edit failed");
 host.SyncShared[RECEPTION_SCHEDULE_KEY].set({first:{activity:3,offset:45},second:{activity:2,offset:60},third:{activity:4,offset:90}});
 assert(getReceptionSchedule().first.activity===3,"Remote shared state was rejected");
 assert(activity.value==="3","Remote schedule did not update immediately while focused");
 // Allow the queued close event from the earlier rapid close/reopen to
 // fire. It must not clear the newly opened schedule subscription.
 await new Promise(r=>setTimeout(r,40));
 host.SyncShared[RECEPTION_SCHEDULE_KEY].set({first:{activity:6,offset:60},second:{activity:2,offset:60},third:{activity:4,offset:90}});
 assert(activity.value==="6","Rapid reopen lost shared schedule updates");
 const offset=q<HTMLSelectElement>('[aria-label="Minutes after start for activity 1"]');assert(offset.value==="60","Shared offset did not refresh");
 housePower.set("reception",false);step(inside,.016);assert(!q<HTMLDialogElement>("dialog.reception-panel").open,"Power-off did not close directory");
 housePower.set("reception",true);click("Open reception directory screen");zone="campus";step(approach,.016);assert(!q<HTMLDialogElement>("dialog.reception-panel").open,"Leaving room did not close directory");
 const camera=new THREE.PerspectiveCamera(67,720/420,.03,60);camera.position.set(6.9,1.65,57.1);camera.lookAt(6.9,1.65,50);
 const canvas=document.createElement("canvas");document.body.append(canvas);const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;renderer.setSize(720,420,false);
 installFixtureLighting(root);await installLightProbes(scene,[root]);renderer.render(scene,camera);
 return {doorCleared:true,seating:seated.length,directory:true,route:true,localChecklist:true,sharedSchedule:true,power:true,screenshot:canvas.toDataURL("image/png")};
}
