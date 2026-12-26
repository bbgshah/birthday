import * as THREE from "three";
import {createPhotoMode} from "../src/rooms/photo-mode.ts";
import {installHousePuzzle,getHousePuzzle,PUZZLE_CHANNEL} from "../src/house-puzzle.ts";
import {puzzleBoard} from "../src/house-puzzle-model.ts";
import {installPartyCountdown,getPartyCountdown,COUNTDOWN_KEY} from "../src/party-countdown.ts";
import {houseMapApp} from "../src/house-map-app.ts";
import {mapPrefs,setMapPrefs} from "../src/house-map-state.ts";
import {exploration} from "../src/exploration.ts";
import {interactionHintDue,updateInteractionHint} from "../src/interaction-hint.ts";

export async function checkHouseMap(){
 const host=window as unknown as {Room:unknown;AU:unknown;SyncShared:Record<string,{get():Record<string,unknown>;set(v:Record<string,unknown>):void}>};
 installPartyCountdown();installHousePuzzle();let audioCues=0;host.AU={click(){audioCues++;}};
 let zone="foyer",floor=0;
 const pos={x:18,y:1.6,z:4};
 const fixtures:Record<string,unknown>={
   L2:{name:"Garden suite",floor:4.2,x1:4,x2:11.5,z1:-10,z2:-1,doorAxis:"x",door:8.6,doorAt:-1},
   greenhouse:{name:"Botanical greenhouse",floor:0,x1:44,x2:54,z1:-8,z2:3,entrance:{x:44,y:0,z:-2}},
   "speaker-gallery":{entrance:{x:8,y:-14,z:12}}
 };
 host.Room={rooms:{ids:["L2","greenhouse","unmapped-extension","speaker-gallery"],current:()=>zone,floor:()=>floor,inspect:(id:string)=>fixtures[id]},camera:{position:pos,rotation:{x:0,y:0},fov:70},partyPose:()=>({seated:false}),state:{},toggle(){}};
 document.body.innerHTML='<div id="ph"><div id="phscr"><div id="phos"></div></div></div>';
 const app=houseMapApp(document.querySelector("#phos")!);
 const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
 const assert=(v:unknown,msg:string)=>{if(!v)throw Error(msg);};
 const el=<T extends HTMLElement=HTMLElement>(s:string)=>document.querySelector<T>(s)!;
 const text=(s:string)=>el(s).textContent||"";
 const click=(s:string)=>el(s).click();
 const query=(q:string)=>{const input=el<HTMLInputElement>(".map-search");input.value=q;input.dispatchEvent(new Event("input",{bubbles:true}));};
 try{
   assert(!!el('.map-room-choice[data-id="greenhouse"]'),"New registry annex missing");
   assert(text('.map-room-choice[data-id="unmapped-extension"]').includes("Level unknown"),"Unmapped extension invented a marker");
   assert(!!document.querySelector('.map-room[data-id="greenhouse"]'),"Native bounds were not plotted");
   query("botanical");assert(document.querySelectorAll(".map-room-choice").length===1,"Directory search was not scoped to the matching room");
   click('.map-room-choice[data-id="greenhouse"]');
   assert(text(".map-route-description").includes("Exit the mansion"),"Route incorrectly skipped the exterior portal");
   assert(text(".map-route-description").includes("straight-line distance"),"Route incorrectly claimed walking distance");
   click(".map-guide");await wait(520);assert(!el("#house-route-guidance").hidden,"Opt-in route HUD did not appear");
   el("#ph").classList.add("on");await wait(520);assert(el("#house-route-guidance").hidden,"Route HUD covered the phone");
   el("#ph").classList.remove("on");
   zone="grounds";pos.x=40;pos.z=0;await wait(550);assert(text(".map-route-description").includes("walkways"),"Outdoor leg did not guide to entrance");
   zone="greenhouse";pos.x=50;pos.z=0;await wait(550);assert(text(".map-route-description").includes("Destination reached"),"Arrival not detected");
   click('[data-floor="1"]');assert(!!document.querySelector('.map-room[data-id="L2"]'),"Upper map omitted native suite");
   click(".map-locate");assert(el('[data-floor="G"]').getAttribute("aria-pressed")==="true","Locate did not select current level");
   query("");
   [...document.querySelectorAll<HTMLButtonElement>(".map-tour-actions button")].find(b=>b.textContent==="Start guided tour")!.click();
   assert([...document.querySelectorAll<HTMLButtonElement>(".map-tour-actions button")].find(b=>b.textContent==="Continue tour")!.disabled,"Tour could complete a room not visited");
   zone="foyer";pos.x=18;pos.z=8;await wait(550);
   const continueButton=[...document.querySelectorAll<HTMLButtonElement>(".map-tour-actions button")].find(b=>b.textContent==="Continue tour")!;
   assert(!continueButton.disabled,"Tour arrival not registered");continueButton.click();
   assert(mapPrefs().completed.includes("foyer")&&mapPrefs().target==="westGames","Tour progress not persisted");
   app.hide();app.show();assert(mapPrefs().completed.includes("foyer"),"App re-open reset tour");
   [...document.querySelectorAll<HTMLButtonElement>(".map-tour-actions button")].find(b=>b.textContent==="End tour")!.click();
   [...document.querySelectorAll<HTMLButtonElement>(".map-tour-actions button")].find(b=>b.textContent==="Start discovery trail")!.click();
   assert(mapPrefs().target===""&&!mapPrefs().revealed,"Discovery clue leaked route prematurely");
   [...document.querySelectorAll<HTMLButtonElement>(".map-tour-actions button")].find(b=>b.textContent==="Reveal destination")!.click();
   assert(mapPrefs().target==="foyer","Discovery reveal did not choose destination");
   click(".explore-favorite");assert(exploration().favoriteRooms.includes("foyer"),"Favorite room failed to persist");
   click(".explore-photo");assert(exploration().views.some(v=>v.room==="foyer"&&v.kind==="photo"),"Native camera reference missing");
   click(".explore-discover");assert(exploration().discovered.includes("foyer"),"Local discovery failed");
   assert(el<HTMLButtonElement>(".explore-seat").disabled,"Favorite seat allowed without a real seat");
   let photoRequest=0;const requested=()=>{photoRequest++};window.addEventListener("mansion:photo-request",requested);
   click(".map-photo-mode");window.removeEventListener("mansion:photo-request",requested);
   assert(photoRequest===1,"House Map did not request photo mode");
   // Actual WebGL canvas export and portrait UI composition on a small
   // deterministic scene; separate full-mansion harness covers startup and
   // real-world player/party collision. No external content used.
   const camera=new THREE.PerspectiveCamera(70,16/9,.1,50);
   camera.position.set(18,1.6,8);
   (host.Room as any).camera=camera;
   const scene=new THREE.Scene();scene.background=new THREE.Color(0x122b44);
   const cube=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:0xf2ba55}));
   cube.position.set(18,1.6,5);cube.rotation.y=.5;scene.add(cube);
   const renderer=new THREE.WebGLRenderer({antialias:false});renderer.setSize(320,180);
   document.body.append(renderer.domElement);const abortPhoto=new AbortController();
   const photo=createPhotoMode({signal:abortPhoto.signal,camera:()=>camera,floor:()=>0,zone:()=>"foyer",canEnter:()=>true,canTravel:()=>true,request:()=>{},onEnter:()=>{},onExit:()=>{}});
   try{
    assert(photo.open(),"Actual photo overlay failed to open");
    const lens=el<HTMLSelectElement>("#photo-focal");lens.value="50";lens.dispatchEvent(new Event("change",{bubbles:true}));
    el<HTMLButtonElement>('[data-photo-move="forward"]').click();
    const posed=photo.state().pose!;assert(posed.z<8,"Photo position did not advance");
    click("#photo-bookmark");assert(exploration().views.some(v=>v.kind==="photo"&&Math.abs(v.z-posed.z)<.02&&v.fov<45),"Photo composition bookmark did not use temporary pose/lens");
    click("#photo-shutter");
    photo.render(renderer,renderer.domElement,()=>renderer.render(scene,camera));
    assert(camera.position.z===8&&camera.fov===70,"Actual temporary render modified native camera");
    for(let i=0;i<400&&photo.state().busy;i++)await wait(50);
    assert(photo.state().localCount===1,"Actual PNG not saved: "+photo.state().status);
    click("#photo-count");const preview=el<HTMLImageElement>("#photo-preview");
    for(let i=0;i<100&&!preview.naturalWidth;i++)await wait(50);
    assert(preview.naturalWidth===320&&preview.naturalHeight===180,"Export did not preserve native pixels");
    const copy=document.createElement("canvas");copy.width=320;copy.height=180;
    const ctx=copy.getContext("2d")!;ctx.drawImage(preview,0,0);const image=ctx.getImageData(0,0,320,180).data;
    assert(image.some((v,i)=>i%4===0&&v!==image[0]),"Actual screenshot was blank");
    assert(text("#photo-storage").includes("Stored on this device"),"IndexedDB album unavailable");
    click("#photo-album-back");click("#photo-exit");
    assert(!photo.active,"Photo exit did not clear overlay");
   }finally{abortPhoto.abort();renderer.dispose();renderer.domElement.remove();cube.geometry.dispose();(cube.material as THREE.Material).dispose();(host.Room as any).camera={position:pos,rotation:{x:0,y:0},fov:70};}

   click(".map-hints");
   assert(interactionHintDue(performance.now()+300),"Opt-in interaction hint not enabled");updateInteractionHint("Garden door",performance.now(),true);
   assert(text("#house-interaction-hint")==="Garden door","Accepted tap hint did not display");
   click(".map-hints");assert(el("#house-interaction-hint").hidden,"Disabling hints did not hide feedback");
   click(".map-countdown-set");assert(getPartyCountdown()>Date.now()&&host.SyncShared[COUNTDOWN_KEY].get().deadline===getPartyCountdown(),"Shared countdown registry did not publish local target");
   const remote=Date.now()+10_000;host.SyncShared[COUNTDOWN_KEY].set({deadline:remote});await wait(550);
   assert(getPartyCountdown()===remote&&text(".map-countdown-clock").startsWith("00:00:"),"Remote target did not update local countdown");
   click(".map-countdown-clear");assert(getPartyCountdown()===0,"Shared countdown did not clear");
   zone="L1";floor=0;pos.x=27;pos.z=-16;await wait(550);
   const birthday=el<HTMLButtonElement>(".map-birthday-action");assert(!birthday.disabled,"Birthday moment was not available at actual balcony");
   birthday.click();birthday.click();birthday.click();
   assert(!el(".map-birthday-confetti").hidden&&audioCues===3,"Birthday sequence did not complete with original game feedback");
   birthday.click();assert(el(".map-birthday-confetti").hidden,"Finishing birthday moment left celebration active");
   assert(el(".puzzle-board").hidden,"Cooperative puzzle should be opt-in");
   click(".puzzle-join");assert(!el(".puzzle-board").hidden,"Join did not expose the board");
   const before=getHousePuzzle();click(".puzzle-grid [data-cell='0']");
   assert(getHousePuzzle().moves===before.moves+1,"Puzzle tap did not use the shared game action");
   click(".puzzle-reset");click(".puzzle-cancel");assert(getHousePuzzle().round===before.round,"Cancel restarted the shared board");
   click(".puzzle-reset");click(".puzzle-restart");assert(getHousePuzzle().round===before.round+1,"Confirmed reset did not restart the shared puzzle");
   click(".puzzle-join");assert(el(".puzzle-board").hidden,"Opting out left an active puzzle board");
   const remoteRound=before.round+3;host.SyncShared[PUZZLE_CHANNEL].set({round:remoteRound,board:puzzleBoard(remoteRound),moves:1});
   click(".puzzle-join");assert(text(".puzzle-status").includes("Round "+remoteRound),"Rejoining did not reflect the latest shared snapshot");
   click(".puzzle-join");
   return {nativeDirectory:true,extensionDiscovery:true,portalRouting:true,arrival:true,levelSelection:true,optionalHUD:true,tourProgress:true,optionalClues:true,contextualHints:true,sharedCountdown:true,birthdayMoment:true,cooperativePuzzle:true,localExploration:true,photoEntry:true,actualWebGLPhoto:true,photoBookmark:true,localAlbum:true};
 }finally{app.hide();setMapPrefs({target:"",guidance:false,tour:"off",completed:[],interactionHints:false});}
}
