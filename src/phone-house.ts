import {CHEF_APPLIANCES} from "./rooms/mansion/chef-layout.ts";
import {KITCHEN_APPLIANCES} from "./rooms/mansion/rooms/kitchen-model.ts";
import { comfort } from "./comfort";
import {LIGHTING_SCENES,type LightingSceneId} from "./rooms/mansion/lighting-scene-model.ts";
import {phoneGestureLabel,phoneShortcutLabel} from "./phone-input.ts";
import {matchesHomeSearch,roomSupplyLabel,roomLocationLabel} from "./phone-home-model.ts";
import {cinemaLocal} from "./rooms/mansion/basement";
import {CONTROL_HEIGHT,CONTROL_ROOMS,TIER_Y} from "./rooms/auditorium/layout";
import { housePower, breakerFeed, breakerTitles, type Breaker, type Circuit } from "./rooms/mansion/power";

export function instructions(container:HTMLElement) {
  container.innerHTML=`<div class="house-app"><h1>Instructions</h1>
    <p>Everything is interactive. Tap objects directly to use them.</p>
    <h2>Explore</h2><p>Drag to move and look around. On desktop use WASD and the mouse. Tap a seat to sit, then stand to leave.</p>
    <h2>Phone</h2><p><span data-phone-gesture>${phoneGestureLabel()}</span> or press <span data-phone-shortcut>${phoneShortcutLabel()}</span>. Swipe up from the bottom to unlock or return Home. Double-tap the lock screen to resize. Tap × to put it away.</p>
    <h2>Rooms</h2><p>Use Home for lights, curtains and appliances. Sit at the desk and tap the monitor. Double-tap it to resize. <span data-no-share>Use PIN 0201 on the phone and PCs.</span></p>
    <h2>Kitchen Plating Studio</h2><p>Tap the physical cooktop, oven and fridge to operate fictional displays, or tap the prep board for a private symbolic plating challenge. Home controls the same shared displays. This is a game, not real cooking or appliance guidance.</p>
    <h2>Conservatory</h2><p>Open the west garden door at G and follow the paved path to the glass reading lounge. Tap the entrance, seats or shades; the Home app controls lights and privacy shades.</p>
    <h2>East wellness</h2><p>Leave through the east garden door, walk north beyond the trees to the paved wellness pavilion. Tap the hydrotherapy jets, lights or lounge seats; Home controls the jets and room power.</p>
    <h2>North observatory</h2><p>Follow the rear veranda path west to the open-air observatory terrace. Tap a lounger or sky-view seat, or tap the telescope to open its native game-sky chart and choose a shared tracking target. Home controls tracking and terrace lights. Toggle estate rain in Home from the grounds or observatory.</p>
    <h2>South art atelier</h2><p>Follow the paved path east from the circular arrival drive. Tap the silver sculpture to turn it, the entry switch to control gallery power, or use Home. Four benches offer views of the original abstract art.</p>
    <h2>Fitness studio</h2><p>Take the south campus cross-promenade west to the glazed studio. Tap a bike or bench seat, or play the optional local rhythm game using START and TAP on a machine. Tap the wall switch or use Home for lighting.</p>
    <h2>Estate arcade</h2><p>Follow the south leisure campus promenade to the arcade. Approach a cabinet, press START and use the four physical buttons to play Pulse Line, Pattern Vault or Signal Rush. Each cabinet keeps a local session best.</p>
    <h2>Private screening</h2><p>From the west half-court path, tap the opaque pavilion entrance. Tap a seat, then the screen or rear console to open a local video/image or play/pause. The separate lighting switch allows a dark room; local files are not shared or transmitted to the B auditorium.</p>
    <h2>West half-court</h2><p>Follow the path beside the west entrance to the outdoor basketball court. Watch the release meter and tap the ball in the green zone. Tap the scoreboard to reset, or use Home for floodlights and rain.</p>
    <h2>Chess lounge</h2><p>Follow the paved extension from the south art atelier approach north. Select a chess piece, then a green ring. Choose a promotion piece when offered. A brass button resets the shared board.</p>
    <h2>North library</h2><p>Follow the rear garden path east to the reading pavilion. Tap a chair or sit at the draughts table; choose a piece and a green square. Captures are mandatory and repeated jumps stay with the same piece. Use Home for lights.</p>
    <h2>South thermal spa</h2><p>Enter the westmost pavilion beside the centre campus crosswalk. Native sauna, steam room, and lounge seating; use the thermal controller or Home for lighting, sauna heating and the steam generator.</p>
    <h2>Form / Field art gallery</h2><p>In the south campus gallery, tap Orbital or Interval to change the kinetic sculptures. Try the seating and read the exhibition labels.</p>
    <h2>Maker workshop</h2><p>Follow the south campus promenade to the maker room. Explore the visual motion model and Boolean logic exhibit. These are virtual demonstrations only.</p>
    <h2>Open-air cinema terrace</h2><p>At the east campus plot, the rear kiosk opens private local files by default. Tap its panel to opt into the picture from an already active party auditorium stream, or tap again to return to your paused local file. Shared view is read-only and picture-only; no change to auditorium playback or audio. Your private file stays on your device.</p>
    <h2>Chef’s demonstration kitchen</h2><p>Beyond the east gate on the central campus promenade, open the glass entry and explore two chef islands, presentation appliances and tasting seating. Tap a virtual display or prep board for a private symbolic plating challenge. Home controls the same shared display modes. No heating or real appliance use.</p>
    <h2>Quiet meditation garden</h2><p>The southeast garden beyond the terrace has four seats beside reflecting pools. Use the physical control stand or Home to enable the quiet water spout and switch the garden lights.</p>
    <h2>South leisure campus</h2><p>Pass through the new southern gateway at the circular arrival drive. Covered and open stone promenades connect the leisure plots. Home controls the independent campus walkway lights and estate weather.</p>
    <h2>North botanical greenhouse</h2><p>Follow the observatory path to the short north-facing spur. Use the room controller for lights, irrigation and roof ventilation. Each planted bed has a readable botanical specimen card; the rear observation bench has two native seats.</p>
    <h2>West koi garden</h2><p>Follow the path north of the conservatory. Sit beside the two ponds or tap the circulation, feeding mode and lights controls at the far end of the central aisle. Home controls the same shared switches.</p>
    <h2>Music pavilion</h2><p>Find the detached pavilion along the western garden path. Play the rehearsal keys, record original notes in the studio and export your own WAV. Upload it to the auditorium manually if desired; the studio never opens your microphone.</p>
    <h2>Lift</h2><p>1 goes upstairs, G to the main floor and B to the cinema. <span data-no-share>For L1, use 0201 on the rear keypad at G.</span> Tap the door to enter or leave.</p>
    <h2>Cinema</h2><p>At B, open Home for media anywhere, even backstage. Use Appliances for curtains. Server files load in Preview. Tap Transmit to play in the hall. Drive waits for everyone to buffer 10 seconds.</p>
    <h2>Speaker gallery</h2><p>At B turn right, pass the piano bay door and continue to Speaker Gallery. Climb to the overhead tracks. Follow the end wall to the metal landing and descend to 01 SCREEN for the cabinets or 00 LOOMS for the wiring. Open Movement on a studio PC for actual simulated rail positions, command setpoints, tracking error and test sounds. Phone Home shows read-only rail health at B.</p>
    <h2>Power</h2><p>If a room is dark, check the breakers inside the speaker gallery at B, to the right of the entrance.</p></div>`;
  comfort(container.firstElementChild as HTMLElement);
}

type Switch={ name:string; on:()=>boolean; change:()=>void; status?:()=>string; pressed?:()=>boolean; group?:"scene" };
type World = Window & {
  Cinema?:{controls:HTMLElement;atLanding:boolean;syncTransport():void;releasePhone(target:HTMLElement):void};
  Room?:{rooms:{current():string};camera:{position:{x:number;y:number;z:number}};state:Record<string,number>;toggle:(key:string)=>void};
  SyncShared?:Record<string,{get():{open:boolean};set(v:{open:boolean}):void}>;
};

export function roomControls() {
  const host=window as World, game=host.Room;
  const items:Switch[]=[];
  if (!game) return {zone:"Home",items,supply:null as Breaker|null};
  let zone=game.rooms.current()||"grounds";
  if(zone==="elevator" && host.Cinema?.atLanding)zone="auditorium";
  const {x,z}=game.camera.position;
  if (zone==="foyer" && z<20 && (x<10.8 || x>25.2)) {
    const row=z< -3?0:z<11.7?1:2;
    zone=(x<10.8?["kitchen","westGames","westLounge"]:["bath","eastGames","eastLounge"])[row];
  }
  let supply:Breaker|null=zone==="archive"?"L1":zone==="elevator"?"lift":zone==="auditorium"||zone==="speaker-gallery"?"auditorium":Object.hasOwn(breakerTitles,zone)?zone as Breaker:null;
  if(zone==="auditorium"){
    const p=cinemaLocal(game.camera.position);
    if(p.y>=TIER_Y-.05&&p.y<=TIER_Y+CONTROL_HEIGHT){
      const i=CONTROL_ROOMS.findIndex(r=>p.x>=r.x1&&p.x<=r.x2&&p.z>=r.z1&&p.z<=r.z2);
      if(i>=0)supply=i===0?"studio":"powerRoom";
    }
  }
  function power(name:string,key:Circuit) {
    items.push({name,on:()=>housePower.on(key),change:()=>housePower.toggle(key),status:()=>housePower.status(key),pressed:()=>housePower.state[key]});
  }
  function shared(name:string,key:string) {
    const item=host.SyncShared?.[key];
    if (item) items.push({name,on:()=>item.get().open,change:()=>item.set({open:!item.get().open})});
  }
  const bedroom=/^L[1-5]$/.test(zone);
  if (bedroom) {
    for (const [key,name] of Object.entries({room:"Ceiling",desk:"Desk lamp",bed:"Bedside lamp",tv:"TV",spk:"Speaker"}))
      items.push({name,on:()=>!!game.state[key]&&housePower.on(zone as Circuit),pressed:()=>!!game.state[key],status:()=>!game.state[key]?"Off":housePower.on(zone as Circuit)?"On":"No supply",change:()=>game.toggle(key)});
    for(const side of ["side","back"]) shared(side==="side"?"Side curtains":"Back curtains","curtain:"+zone+":"+(zone==="L1"?"balcony-":"")+side);
    power("Room supply",zone as Circuit);
  } else if (zone==="auditorium"||zone==="speaker-gallery") {
    for(const [id,preset] of Object.entries(LIGHTING_SCENES) as [LightingSceneId,typeof LIGHTING_SCENES[LightingSceneId]][]){
      const selected=()=>housePower.lightingScene()===id;
      items.push({name:preset.label,group:"scene",on:selected,pressed:selected,change:()=>housePower.selectLightingScene(id),status:()=>selected()?housePower.lightingFading()?"Fading":"Selected":"Select"});
    }
    power("Hall lights","auditorium");
    shared("Screen curtains","curtain:cinema");
    power("Screen and sound","cinemaAV");
    power("Studio ceiling","studioCeiling");
    power("Studio strips","studioStrip");
    power("Pumps and electrical room","powerRoom");
  } else if (zone!=="elevator") {
    power(zone==="screening"?"Screening lights":"Room power",zone==="archive"?"L1":zone as Circuit);
    if (zone==="foyer") power("Cove lights","foyerCove");
    if (zone==="grounds") shared("Garden fountain pump","tap:garden-fountain");
    if(zone==="grounds"||zone==="campus"||zone==="terrace"||zone==="quiet"||zone==="observatory"||zone==="court"||zone==="koi")shared("Estate rain","tap:weather-rain");
    if (zone==="bath") shared("Basin tap","tap:bath");
    if(zone==="kitchen")for(const {label,channel} of KITCHEN_APPLIANCES){
      const item=host.SyncShared?.[channel];if(!item)continue;
      const wanted=()=>Boolean(item.get().open);
      items.push({name:label,on:()=>wanted()&&housePower.on("kitchen"),pressed:wanted,change:()=>item.set({open:!wanted()}),status:()=>!wanted()?"Off":housePower.on("kitchen")?"On":"No supply"});
    }
    if (zone==="wellness") shared("Hydrotherapy jets","tap:wellness-jets");
    if (zone==="greenhouse"){shared("Irrigation","tap:greenhouse-irrigation");shared("Roof ventilation","tap:greenhouse-ventilation");}
    if (zone==="spa"){shared("Sauna heat","tap:spa-sauna");shared("Steam generator","tap:spa-steam");}
    if (zone==="koi"){shared("Pond circulation","tap:koi-pump");shared("Koi feeding mode","tap:koi-feeder");}
    if (zone==="art"){shared("Orbital · change pose","art:pose:orbital");shared("Interval · change pose","art:pose:interval");}
    if(zone==="chef")for(const a of CHEF_APPLIANCES){const r=host.SyncShared?.[a.channel];if(r)items.push({name:a.label,on:()=>r.get().open&&housePower.on("chef"),pressed:()=>r.get().open,status:()=>!r.get().open?"Off":housePower.on("chef")?"On":"No supply",change:()=>r.set({open:!r.get().open})});}
    if (zone==="quiet") shared("Quiet water circulation","tap:quiet-water");
    if (zone==="atelier") shared("Sculpture turntable","tap:atelier-turntable");
    if (zone==="observatory") shared("Telescope tracking","tap:observatory-tracking");
    if (zone==="conservatory"){
      shared("North shades","curtain:conservatory:north");
      shared("South shades","curtain:conservatory:south");
    }
  }
  return {zone,items,supply};
}

export function homeApp(container:HTMLElement) {
  const card=document.createElement("div");
  card.className="house-app phone-home";
  card.innerHTML=`<h1>Home</h1><p class="home-location"></p>
    <p class="home-supply" aria-label="Current room power"></p>
    <label class="home-search-label">Find a control or breaker<input class="home-search" type="search" placeholder="e.g. lights, studio, garden" autocomplete="off" aria-label="Search rooms and breakers"></label>
    <section class="home-cinema" aria-label="Auditorium media" hidden>
      <header>
        <svg viewBox="0 0 56 48" width="52" height="46" aria-hidden="true">
          <path d="M4 6Q28 13 52 6V33Q28 27 4 33Z" fill="none" stroke="currentColor" stroke-width="2.4"/>
          <path d="M24 14L35 20L24 26Z" fill="currentColor"/>
          <path d="M9 40Q28 35 47 40" fill="none" stroke="currentColor" stroke-width="2"/>
        </svg>
        <strong>Auditorium</strong>
        <span class="home-output"></span>
      </header>
    </section>
    <p class="home-rail-health" data-no-share hidden aria-label="Local rail model diagnostics"></p>
    <section class="home-switches"></section>
    <p class="home-empty" hidden>No matching controls.</p>
    <details class="home-power-directory"><summary>House breaker directory</summary><p>Live supply status. Use the physical panel at B to operate other rooms.</p><div class="home-breaker-list"></div></details>`;
  container.append(card);
  const location=card.querySelector<HTMLElement>(".home-location")!;
  const cinema=card.querySelector<HTMLElement>(".home-cinema")!;
  const switches=card.querySelector<HTMLElement>(".home-switches")!;
  const railStatus=card.querySelector<HTMLElement>(".home-rail-health")!;
  const supplyLabel=card.querySelector<HTMLElement>(".home-supply")!;
  const search=card.querySelector<HTMLInputElement>(".home-search")!;
  const directory=card.querySelector<HTMLDetailsElement>(".home-power-directory")!;
  const listing=card.querySelector<HTMLElement>(".home-breaker-list")!;
  const empty=card.querySelector<HTMLElement>(".home-empty")!;
  const breakerRows=new Map<Breaker,HTMLElement>();
  for(const [name,title] of Object.entries(breakerTitles)){
    const row=document.createElement("div");row.className="home-breaker-row";
    const label=document.createElement("span"),status=document.createElement("strong");
    label.textContent=title;row.append(label,status);listing.append(row);breakerRows.set(name as Breaker,row);
  }
  const text=(el:HTMLElement,value:string)=>{if(el.textContent!==value)el.textContent=value;};
  function filter(){
    const q=search.value;let visible=0;
    for(const section of switches.querySelectorAll<HTMLElement>(".home-group")){
      let count=0;
      for(const button of section.querySelectorAll<HTMLButtonElement>("button")){
        button.hidden=!matchesHomeSearch(q,button.dataset.device||"",button.dataset.value||"");
        if(!button.hidden)count++;
      }
      section.hidden=count===0;visible+=count;
    }
    for(const [key,row] of breakerRows){
      row.hidden=!matchesHomeSearch(q,breakerTitles[key],key,row.dataset.status||"");
      if(!row.hidden&&q.trim())visible++;
    }
    empty.hidden=!q.trim()||visible>0;
  }
  search.addEventListener("input",()=>{if(search.value.trim())directory.open=true;filter();});
  let timer=0,last="",transport:World["Cinema"],unsubscribe:(()=>void)|undefined,unsubscribeScene:(()=>void)|undefined;
  let currentItems=new Map<string,Switch>();
  function release(){
    transport?.releasePhone(cinema);
    transport=undefined;
  }
  function render() {
    const {zone,items,supply}=roomControls();
    currentItems=new Map(items.map(i=>[i.name,i]));
    const atB=zone==="auditorium"||zone==="speaker-gallery";
    const player=atB?(window as World).Cinema:undefined;
    railStatus.hidden=!atB;
    if(atB){
      const rail=window.mansionRailHealth?.();
      const supply=housePower.on("cinemaAV")?"AV supply on":"AV supply off";
      const error=rail?.worst?Math.round(rail.worst.error*1000)+" mm max error":"No live error reading";
      text(railStatus,rail?"Rail model · "+rail.link+" · "+supply+" · "+(rail.moving??"—")+"/"+rail.drives+" moving · "+error:
        "Rail model · IDLE · "+supply);
    }
    if(transport!==player){
      release();
      if(player){
        transport=player;
        cinema.append(player.controls);
        player.syncTransport();
      }
    }
    cinema.hidden=!player;
    const upstream=supply?breakerFeed(supply):null;
    text(supplyLabel,supply?roomSupplyLabel(breakerTitles[supply],housePower.status(supply),upstream?{title:breakerTitles[upstream],status:housePower.status(upstream)}:undefined):"Room power not available here");
    supplyLabel.dataset.status=supply?housePower.status(supply):"Unknown";
    text(location,roomLocationLabel(zone,supply));
    const snapshot=JSON.stringify([zone,items.map(item=>item.name)]);
    if(snapshot!==last){
      last=snapshot;
      card.scrollTop=0;
      switches.replaceChildren();
      function group(title:string,groupItems:Switch[]){
        if(!groupItems.length)return;
        const section=document.createElement("section");section.className="home-group";
        const heading=document.createElement("h2");heading.textContent=title;section.append(heading);switches.append(section);
        for(const item of groupItems){
          const button=document.createElement("button");
          button.type="button";
          button.dataset.device=item.name;
          button.onclick=()=>{
            // The player may have crossed a room boundary while a timer
            // was suspended. Never operate a stale room control.
            const latest=roomControls();
            if(latest.zone===zone)latest.items.find(i=>i.name===item.name)?.change();
            render();
          };
          section.append(button);
        }
      }
      if(atB){
        const appliance=(item:Switch)=>item.name==="Screen curtains"||item.name==="Screen and sound";
        group("Appliances",items.filter(appliance));
        group("Lighting scenes",items.filter(item=>item.group==="scene"));
        group("Lighting",items.filter(item=>item.group!=="scene"&&!appliance(item)));
      }else group("Room controls",items);
    }
    for(const button of switches.querySelectorAll("button")){
      const item=currentItems.get(button.dataset.device||"");if(!item)continue;
      const on=item.on(),pressed=item.pressed?.()??on;
      const status=item.status?.()??(item.name.includes("curtains")?(on?"Open":"Closed"):(on?"On":"Off"));
      if(button.getAttribute("aria-pressed")!==String(pressed))button.setAttribute("aria-pressed",String(pressed));
      text(button,item.name==="Screen curtains"?(on?"Close curtains":"Open curtains"):item.name);
      if(button.dataset.value!==status)button.dataset.value=status;
    }
    for(const [key,row] of breakerRows){
      const status=housePower.status(key);
      if(row.dataset.status!==status){row.dataset.status=status;text(row.lastElementChild as HTMLElement,status);}
    }
    filter();
  }
  function hide(){clearInterval(timer);unsubscribe?.();unsubscribe=undefined;unsubscribeScene?.();unsubscribeScene=undefined;release();}
  function show(){hide();render();unsubscribe=housePower.listen(render);unsubscribeScene=housePower.listenLightingStatus(render);timer=window.setInterval(render,750);}
  show();
  return {show,hide,destroy:hide};
}
