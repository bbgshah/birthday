import {houseMapApp} from "../src/house-map-app.ts";
import {mapPrefs,setMapPrefs} from "../src/house-map-state.ts";
import {installHousePuzzle} from "../src/house-puzzle.ts";
import {installPartyCountdown} from "../src/party-countdown.ts";
import {CHEF,CHEF_ENTRY} from "../src/rooms/mansion/chef-layout.ts";
import {GREENHOUSE,GREENHOUSE_ENTRY} from "../src/rooms/mansion/greenhouse-layout.ts";
import type {RoomInspection} from "../src/house-map-model.ts";
export async function checkMapComparison(){
 const fixtures:Record<string,RoomInspection>={chef:{...CHEF,floor:0,entrance:{...CHEF_ENTRY,y:0}},greenhouse:{...GREENHOUSE,floor:0,entrance:{...GREENHOUSE_ENTRY,y:0}}};
 const ids=["chef","greenhouse","unmapped-wing","L2"];
 const pose={x:18,y:1.6,z:4};
 Object.assign(window,{Room:{rooms:{ids,current:()=>"foyer",floor:()=>0,inspect:(id:string)=>fixtures[id]},camera:{position:pose,rotation:{y:0},fov:70},partyPose:()=>({seated:false}),state:{},toggle(){}}});
 installPartyCountdown();installHousePuzzle();
 document.body.innerHTML='<div id="ph"><div id="phscr"><div id="phos"></div></div></div>';
 const app=houseMapApp(document.querySelector<HTMLElement>("#phos")!);
 const q=<T extends Element=HTMLElement>(s:string)=>document.querySelector<T>(s)!;
 const assert=(v:unknown,m:string)=>{if(!v)throw Error(m);};
 const wait=(ms:number)=>new Promise(r=>setTimeout(r,ms));
 const panel=q<HTMLDetailsElement>(".map-comparison");
 const inspect=(id:string)=>q<SVGGElement>(`.map-room[data-id="${id}"]`);
 const summary=()=>q(".map-comparison-summary").textContent??"";
 try{
  assert(!panel.open&&!!inspect("chef")&&!inspect("chef").classList.contains("map-extension"),"Default map already changed");
  const originalView=q("svg").getAttribute("viewBox");
  const prefs=JSON.stringify(mapPrefs()),position=JSON.stringify(pose);
  panel.open=true;await wait(100);
  assert(inspect("chef").classList.contains("map-extension")&&inspect("greenhouse").getAttribute("aria-label")?.includes("extension"),"Expanded map omitted native extension markers");
  assert(inspect("chef").querySelector("rect")?.getAttribute("x")===String(CHEF.x1),"Native chef bounds replaced by fabricated geometry");
  assert(q("svg").getAttribute("viewBox")===originalView&&summary().includes("unmapped"),"Scale or unmapped summary incorrect");
  q<HTMLButtonElement>('[data-comparison="reference"]').click();
  assert(!inspect("chef")&&!inspect("greenhouse")&&inspect("foyer")&&inspect("grounds"),"Core reference omitted original or retained extension");
  assert(q("svg").getAttribute("viewBox")===originalView&&q(".map-player").getAttribute("style")?.includes("none"),"Core reference changed scale or showed live marker");
  assert(q('.map-room-choice[data-id="chef"]'),"Directory was filtered by visual comparison");
  assert(JSON.stringify(mapPrefs())===prefs&&JSON.stringify(pose)===position,"Comparison changed player/guidance state");
  q<HTMLButtonElement>('[data-comparison="expanded"]').click();
  ids.push("future-rooftop","future-cellar");
  fixtures["future-rooftop"]={floor:9,x1:4,x2:12,z1:3,z2:8};
  fixtures["future-cellar"]={floor:-17,entrance:{x:22,y:-17,z:12}};
  await wait(600);
  q<HTMLButtonElement>('[data-floor="1"]').click();
  assert(inspect("future-rooftop").classList.contains("map-extension")&&inspect("L2")&&!inspect("L2").classList.contains("map-extension"),"Dynamic upper extension not classified");
  q<HTMLButtonElement>('[data-floor="B"]').click();
  assert(inspect("future-cellar").classList.contains("map-extension")&&!inspect("AUD-N").classList.contains("map-extension"),"Dynamic basement extension or core control wrong");
  q<HTMLButtonElement>('[data-floor="G"]').click();
  panel.open=false;await wait(100);
  assert(inspect("chef")&&!inspect("chef").classList.contains("map-extension")&&q("svg").getAttribute("viewBox")===originalView,"Closing comparison did not restore default map");
  return {defaultUnchanged:true,nativeChef:true,extensionAria:true,sameScale:true,unmappedHonest:true,coreReference:true,directoryUnchanged:true,localOnly:true,dynamicUpper:true,dynamicBasement:true,restoredNormal:true};
 }finally{app.hide();setMapPrefs({target:"",guidance:false});}
}
