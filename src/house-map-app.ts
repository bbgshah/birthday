import {comparisonRole,comparisonRooms,comparisonSummary,type MapComparison} from "./house-map-comparison.ts";
import {houseDirectory,houseLocation,houseRoute,currentMappedRoom} from "./house-map-data.ts";
import {floorKey,mapQuery,midpoint,localRoom,validBounds,type Floor,type MapRoom,type Bounds} from "./house-map-model.ts";
import {mapFallbackBounds,mapLiftBounds} from "./house-map-layout.ts";
import {mapPrefs,setMapPrefs,TOUR_STOPS} from "./house-map-state.ts";
import {syncHouseGuidance} from "./house-map-hud.ts";
import {getPartyCountdown,setPartyCountdown} from "./party-countdown.ts";
import {countdownText,localDateTimeValue} from "./party-countdown-model.ts";
import {housePuzzleUI} from "./house-puzzle-ui.ts";
import {explorationPanel} from "./exploration-ui.ts";
import {exploration,setExploration} from "./exploration.ts";
import "./house-map.css";

const FLOORS:Floor[]=["G","1","B","L1"];
const floorNames:Record<Floor,string>={G:"Ground",1:"Upper",B:"Basement",L1:"Original"};
const SVG_NS="http://www.w3.org/2000/svg";
function svg<T extends keyof SVGElementTagNameMap>(tag:T,attrs:Record<string,string|number>={}):SVGElementTagNameMap[T]{
 const node=document.createElementNS(SVG_NS,tag);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));return node;
}
const E=<T extends keyof HTMLElementTagNameMap>(tag:T,text="")=>{const el=document.createElement(tag);el.textContent=text;return el;};
function mapExtent(floor:Floor,rooms:MapRoom[]):Bounds{
 const b={...mapFallbackBounds[floor]};for(const r of rooms){if(r.bounds&&validBounds(r.bounds)){b.x1=Math.min(b.x1,r.bounds.x1);b.x2=Math.max(b.x2,r.bounds.x2);b.z1=Math.min(b.z1,r.bounds.z1);b.z2=Math.max(b.z2,r.bounds.z2);}}return b;
}
export function houseMapApp(container:HTMLElement){
 const root=E("section");root.className="house-map-app";root.innerHTML=`
 <header><h1>House Map</h1><p class="map-location">Locating…</p></header>
 <div class="map-floor-buttons" role="group" aria-label="Map level"></div>
 <div class="map-graphic"><svg role="group" aria-label="Interactive mansion floor map" preserveAspectRatio="xMidYMid meet"></svg></div>
 <p class="map-legend">North is up. Shapes show room footprints, not a walking path.</p>
 <details class="map-comparison"><summary>Compare estate footprint</summary>
 <p>Plan-view reference, not an archived screenshot. Core reference shows the main mansion, original bedroom, grounds and cinema wing. Current plan also shows registered extensions, highlighted in amber. Both use the same scale.</p>
 <div class="map-comparison-buttons" role="group" aria-label="Footprint comparison"><button type="button" data-comparison="reference" aria-pressed="false">Core reference</button><button type="button" data-comparison="expanded" aria-pressed="false">Current + extensions</button></div>
 <p class="map-comparison-summary" role="status"></p>
 <p>Comparison changes this map only. The live house, directory and guidance remain unchanged.</p></details>
 <button class="map-locate" type="button">Locate me</button>
 <section class="map-route" aria-label="Route guidance"><h2>Route guidance</h2><p class="map-route-description">Choose a room below.</p><button class="map-guide" type="button">Show route while exploring</button><button class="map-clear" type="button">Clear destination</button><button class="map-hints" type="button">Contextual interaction hints</button></section>
 <section aria-label="House directory"><h2>House directory</h2><label>Find a room<input type="search" class="map-search" placeholder="Search names, floors or room IDs"></label><div class="map-room-list"></div><p class="map-empty" hidden>No matching rooms.</p></section>
 <section class="map-countdown" aria-label="Party countdown"><h2>Party countdown</h2><strong class="map-countdown-clock">No countdown set</strong><p class="map-countdown-date"></p><label>Local date and time<input type="datetime-local" class="map-countdown-input"></label><p>Setting a target shares the same time with everyone in the party, shown in each player’s local time.</p><button type="button" class="map-countdown-set">Set shared countdown</button><button type="button" class="map-countdown-clear">Clear shared countdown</button><p class="map-countdown-status" role="status"></p></section>
 <section class="map-birthday" aria-label="Birthday moment"><h2>Birthday moment</h2><p class="map-birthday-text">Visit the original birthday balcony to begin.</p><div class="map-birthday-confetti" aria-hidden="true" hidden></div><button type="button" class="map-birthday-action" disabled>Start moment</button></section>
 <section class="map-tour" aria-label="Photo mode"><h2>Photo mode</h2><p>Compose a local photograph without moving your player. Photos stay on this device.</p><div class="map-photo-actions"><button type="button" class="map-photo-mode">Open photo mode</button></div></section>
 <section class="map-tour" aria-label="Optional tour"><h2>Explore at your pace</h2><p class="map-tour-status">Start a guided visit or discover hidden details using clues. No scores or timed pressure.</p><div class="map-tour-actions"></div></section>`;
 container.append(root);const explore=explorationPanel(root,()=>render(true));const puzzle=housePuzzleUI(root);
 const $=<T extends HTMLElement>(selector:string)=>root.querySelector<T>(selector)!;
 const graphic=root.querySelector("svg")!,list=$(".map-room-list"),search=$<HTMLInputElement>(".map-search"),routeText=$(".map-route-description"),tourStatus=$(".map-tour-status"),actions=$(".map-tour-actions");
 let rooms=houseDirectory(),floor:Floor="G",follow=true,interval=0,signature="",mapItems=new Map<string,SVGGElement>();
 let comparison:MapComparison="normal";
 let playerMarker:SVGGElement|undefined,routeMarker:SVGGElement|undefined,birthdayStep=0;
 const countdownInput=$<HTMLInputElement>(".map-countdown-input"),countdownStatus=$(".map-countdown-status");
 countdownInput.value=localDateTimeValue(Date.now()+5*60_000);
 $(".map-countdown-set").onclick=()=>{
   const time=new Date(countdownInput.value).getTime();
   countdownStatus.textContent=setPartyCountdown(time)?"Shared countdown set.":"Choose a valid date within seven days.";render();
 };
 $(".map-countdown-clear").onclick=()=>{setPartyCountdown(0);countdownStatus.textContent="Shared countdown cleared.";render();};
 const birthdayButton=$<HTMLButtonElement>(".map-birthday-action"),confetti=$(".map-birthday-confetti");
 for(let i=0;i<18;i++){const dot=E("span");dot.style.setProperty("--i",String(i));dot.style.left=(8+(i*17)%82)+"%";dot.style.top=((i*19)%76)+"%";confetti.append(dot);}
 birthdayButton.onclick=()=>{
   if(currentMappedRoom()?.id!=="L1-balcony")return;
   birthdayStep=(birthdayStep+1)%4;
   try{(window as unknown as {AU?:{click():void}}).AU?.click();}catch{}
   render();
 };
 function renderBirthday(){
   const arrived=currentMappedRoom()?.id==="L1-balcony";
   birthdayButton.disabled=!arrived;
   confetti.hidden=!arrived||birthdayStep!==3;
   text($(".map-birthday-text"),!arrived?"Visit the original birthday balcony to begin.":
      ["The original birthday balcony is ready. Begin a quiet personal birthday moment.",
       "Find the birthday cake and its interactive candles. Take a moment to make a wish.",
       "Return to the game and tap the candles, then reopen House Map when you are ready to celebrate.",
       "Happy birthday! Enjoy the original room and the mansion at your own pace."][birthdayStep]);
   text(birthdayButton,["Start moment","Make a wish","Celebrate","Finish moment"][birthdayStep]);
 }
 function renderCountdown(){
   const deadline=getPartyCountdown();text($(".map-countdown-clock"),countdownText(deadline,Date.now()));
   text($(".map-countdown-date"),deadline?new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"}).format(new Date(deadline)):"Choose a date and time to begin.");
 }
 function button(text:string,fn:()=>void){const b=E("button",text);b.type="button";b.onclick=fn;return b;}
 function pick(id:string){if(exploration().target)setExploration({target:""});setMapPrefs({target:id,revealed:true});render(true);}
 for(const id of FLOORS){const b=button(floorNames[id],()=>{follow=false;floor=id;render(true);});b.dataset.floor=id;$(".map-floor-buttons").append(b);}
 const comparePanel=$<HTMLDetailsElement>(".map-comparison");
 const compareButtons=root.querySelectorAll<HTMLButtonElement>("[data-comparison]");
 function setComparison(mode:MapComparison){
  if(comparison===mode)return;
  comparison=mode;render(true);
 }
 comparePanel.addEventListener("toggle",()=>setComparison(comparePanel.open?"expanded":"normal"));
 for(const b of compareButtons)b.onclick=()=>setComparison(b.dataset.comparison==="reference"?"reference":"expanded");
 $(".map-photo-mode").onclick=()=>window.dispatchEvent(new Event("mansion:photo-request"));
 $(".map-locate").onclick=()=>{follow=true;render(true);};
 $(".map-guide").onclick=()=>{setMapPrefs({guidance:!mapPrefs().guidance});syncHouseGuidance();render(true);};
 $(".map-clear").onclick=()=>{if(exploration().target)setExploration({target:""});setMapPrefs({target:"",guidance:false});render(true);};
 $(".map-hints").onclick=()=>{setMapPrefs({interactionHints:!mapPrefs().interactionHints});render(true);};
 search.oninput=()=>render(true);
 const text=(el:Element,value:string)=>{if(el.textContent!==value)el.textContent=value;};
 function drawMap(items:MapRoom[]){
  graphic.replaceChildren();mapItems.clear();
  const b=mapExtent(floor,items),w=b.x2-b.x1,h=b.z2-b.z1,scale=Math.max(w,h),pad=scale*.045;
  graphic.setAttribute("viewBox",`${b.x1-pad} ${b.z1-pad} ${w+pad*2} ${h+pad*2}`);
  graphic.append(svg("rect",{x:b.x1,y:b.z1,width:w,height:h,rx:pad*.25,class:"map-bg"}));
  const lift=mapLiftBounds;
  if(floor!=="L1"){const el=svg("rect",{x:lift.x1,y:lift.z1,width:lift.x2-lift.x1,height:lift.z2-lift.z1,class:"map-lift"});const t=svg("title");t.textContent="Lift";el.append(t);graphic.append(el);}
  const r=scale*.018;
  comparisonRooms(items,comparison).filter(room=>room.bounds||room.entrance).sort((a,b)=>((b.bounds?.x2??0)-(b.bounds?.x1??0))*((b.bounds?.z2??0)-(b.bounds?.z1??0))-((a.bounds?.x2??0)-(a.bounds?.x1??0))*((a.bounds?.z2??0)-(a.bounds?.z1??0))).forEach(room=>{
    const role=comparisonRole(room),className=comparison==="expanded"&&role==="extension"?"map-room map-extension":"map-room";
    const node=svg("g",{role:"button",tabindex:"0","aria-label":comparison==="normal"?room.name:room.name+(role==="extension"?", extension":", core reference"),class:className, "data-id":room.id});
    const title=svg("title");title.textContent=room.name;node.append(title);
    if(room.bounds)node.append(svg("rect",{x:room.bounds.x1,y:room.bounds.z1,width:room.bounds.x2-room.bounds.x1,height:room.bounds.z2-room.bounds.z1,rx:r*.22,class:room.kind==="hub"?"outline-hub":"outline-room"}));
    const at=room.entrance??(room.bounds?midpoint(room.bounds):null);
    if(at&&room.kind!=="hub"){
      node.append(svg("circle",{cx:at.x,cy:at.z,r,class:"map-room-dot"}));
      const label=svg("text",{x:at.x,y:at.z-r*1.45,"font-size":scale*.024,class:"map-name","text-anchor":"middle"});label.textContent=room.id;node.append(label);
    }
    const choose=()=>pick(room.id);node.addEventListener("click",choose);node.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose();}});graphic.append(node);mapItems.set(room.id,node);
  });
  playerMarker=svg("g",{class:"map-player","aria-label":"Your position"});playerMarker.append(svg("path",{d:`M0 ${-r*1.6} L${r} ${r} L0 ${r*.6} L${-r} ${r} Z`}));
  routeMarker=svg("g",{class:"map-waypoint","aria-label":"Next route access point"});routeMarker.append(svg("circle",{r:r*1.4}));graphic.append(routeMarker,playerMarker);
  const north=svg("text",{x:b.x1+pad*.1,y:b.z1+pad*.85,"font-size":scale*.034,class:"map-name"});north.textContent="↑ N";graphic.append(north);
 }
 function drawList(filtered:MapRoom[]){
  list.replaceChildren();for(const group of [...FLOORS,"unmapped"] as const){
    const matching=filtered.filter(r=>group==="unmapped"?r.unmapped:!r.unmapped&&r.floor===group);if(!matching.length)continue;
    list.append(E("h3",group==="unmapped"?"Unmapped extensions":floorNames[group]));
    for(const room of matching){
      const b=button(room.name,()=>{follow=false;if(!room.unmapped)floor=room.floor;pick(room.id);});
      b.dataset.id=room.id;b.className="map-room-choice";const tag=E("small",room.unmapped?"Level unknown":room.entrance||room.bounds?room.floor:"Map marker pending");b.append(tag);list.append(b);
    }
  }
  $(".map-empty").hidden=filtered.length!==0;
 }
 function renderTour(){
  const pref=mapPrefs(),stops=TOUR_STOPS.filter(s=>rooms.some(r=>r.id===s.id)),stop=stops.find(s=>!pref.completed.includes(s.id)),current=currentMappedRoom();
  const tourSignature=JSON.stringify([pref.tour,pref.completed,pref.revealed,current?.id]);
  if(actions.dataset.signature===tourSignature)return;
  actions.dataset.signature=tourSignature;actions.replaceChildren();
  if(pref.tour==="off"){
    text(tourStatus,"A guided route and an optional discovery trail. Visit existing spaces without changing a shared game.");
    for(const mode of ["guided","discovery"] as const)actions.append(button(mode==="guided"?"Start guided tour":"Start discovery trail",()=>{
      if(exploration().target)setExploration({target:""});
      setMapPrefs({tour:mode,completed:[],revealed:mode==="guided",target:mode==="guided"?stops[0]?.id??"":"",guidance:false});render(true);
    }));
    return;
  }
  if(!stop){text(tourStatus,`Tour complete · ${pref.completed.length} stops explored.`);actions.append(button("Finish",()=>{setMapPrefs({tour:"off",guidance:false,target:""});render(true);}));return;}
  const name=rooms.find(r=>r.id===stop.id)?.name??stop.id;
  const revealed=pref.tour==="guided"||pref.revealed;
  const arrived=current?.id===stop.id;
  text(tourStatus,`Stop ${pref.completed.length+1} of ${stops.length} · ${revealed?name+": ":""}${stop.clue}${arrived?" — You’re in the right room.":""}`);
  if(!revealed)actions.append(button("Reveal destination",()=>{if(exploration().target)setExploration({target:""});setMapPrefs({revealed:true,target:stop.id});render(true);}));
  else actions.append(button("Show this stop on map",()=>{follow=false;floor=rooms.find(r=>r.id===stop.id)?.floor??"G";pick(stop.id);}));
  const finish=button(pref.tour==="discovery"?"I found the detail":"Continue tour",()=>{
    if(!arrived)return;
    if(exploration().target)setExploration({target:""});
    const complete=[...pref.completed,stop.id],next=stops.find(s=>!complete.includes(s.id));
    setMapPrefs({completed:complete,revealed:pref.tour==="guided",target:pref.tour==="guided"?next?.id??"":"",guidance:pref.tour==="guided"&&pref.guidance});render(true);
  });finish.disabled=!arrived;actions.append(finish,button("End tour",()=>{setMapPrefs({tour:"off",guidance:false,target:""});render(true);}));
 }
 function render(force=false){
  const location=houseLocation();rooms=houseDirectory();if(follow&&location)floor=floorKey(location.zone,location.floor);
  const pref=mapPrefs(),current=location?localRoom(rooms,location):undefined,route=houseRoute(pref.target);
  text($(".map-location"),current?`You are here · ${current.name}`:"Open the house to locate your position.");
  text(routeText,route?`${route.target.name}: ${route.route.instruction}${route.route.distance!==undefined?` Access point: ${Math.round(route.route.distance)} m ${route.route.direction} (straight-line distance).`:""}`:"Choose a room from the map or directory.");
  for(const [selector,active,label] of [[".map-guide",pref.guidance,"Route guidance"],[".map-hints",pref.interactionHints,"Interaction hints"]] as const){
    const b=$(selector);b.setAttribute("aria-pressed",String(active));text(b,label+" · "+(active?"On":"Off"));
  }
  for(const b of root.querySelectorAll<HTMLButtonElement>("[data-floor]"))b.setAttribute("aria-pressed",String(b.dataset.floor===floor));
  for(const b of compareButtons)b.setAttribute("aria-pressed",String(b.dataset.comparison===comparison));
  if(comparison!=="normal"){
    const report=comparisonSummary(rooms.filter(r=>r.floor===floor&&!r.unmapped));
    const pending=rooms.filter(r=>r.unmapped).length;
    text($(".map-comparison-summary"),`${floorNames[floor]} · ${report.core} core mapped areas · ${report.extensions} extension mapped areas${report.unmapped?` · ${report.unmapped} without bounds or entrance`:""}${pending?` · ${pending} unmapped across estate`:""}`);
  }
  const nextSignature=JSON.stringify([comparison,floor,search.value,rooms.map(r=>[r.id,r.floor,r.name,r.bounds,r.entrance]),pref.target]);
  if(force||signature!==nextSignature){
    const focused=document.activeElement as HTMLElement|SVGElement|null,focusId=focused?.getAttribute("data-id");
    const onMap=focused?.closest(".map-graphic")!==null&&focused?.closest(".map-graphic")!==undefined;
    signature=nextSignature;drawMap(rooms.filter(r=>r.floor===floor));drawList(rooms.filter(r=>mapQuery(search.value,r)));
    if(focusId){const restore=onMap?mapItems.get(focusId):[...list.querySelectorAll<HTMLButtonElement>("button[data-id]")].find(b=>b.dataset.id===focusId);restore?.focus({preventScroll:true});}
  }
  for(const [id,node] of mapItems){node.classList.toggle("selected",id===pref.target);node.classList.toggle("current",id===current?.id);}
  for(const b of list.querySelectorAll<HTMLButtonElement>("button[data-id]"))b.setAttribute("aria-pressed",String(b.dataset.id===pref.target));
  if(playerMarker){const visible=comparison!=="reference"&&location&&floorKey(location.zone,location.floor)===floor;playerMarker.style.display=visible?"":"none";if(location&&visible)playerMarker.setAttribute("transform",`translate(${location.x} ${location.z}) rotate(${-(location.yaw??0)*180/Math.PI})`);}
  if(routeMarker){const portal=route?.route.waypoint;routeMarker.style.display=comparison!=="reference"&&portal?.floor===floor?"":"none";if(portal?.floor===floor)routeMarker.setAttribute("transform",`translate(${portal.point.x} ${portal.point.z})`);}
  renderTour();renderCountdown();renderBirthday();puzzle.render();explore.render();
 }
 function hide(){clearInterval(interval);interval=0;}
 function show(){hide();render(true);syncHouseGuidance();interval=window.setInterval(render,500);}
 show();return{show,hide,destroy:hide};
}
