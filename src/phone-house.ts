import { comfort } from "./comfort";
import { housePower, type Circuit } from "./rooms/mansion/power";

export function instructions(container:HTMLElement) {
  container.innerHTML=`<div class="house-app"><h1>Instructions</h1>
    <p>Everything is interactive. Tap objects directly to use them.</p>
    <h2>Explore</h2><p>Drag to move and look around. On desktop use WASD and the mouse. Tap a seat to sit, then stand to leave.</p>
    <h2>Phone</h2><p>Swipe up with two fingers or press P. Swipe up from the bottom to unlock or return Home. Double-tap the lock screen to resize. Tap × to put it away.</p>
    <h2>Rooms</h2><p>Use Home for lights, curtains and appliances. Sit at the desk and tap the monitor. Double-tap it to resize. Use PIN 0201 on the phone and PCs.</p>
    <h2>Conservatory</h2><p>Open the west garden door at G and follow the paved path to the glass reading lounge. Tap the entrance, seats or shades; the Home app controls lights and privacy shades.</p>
    <h2>East wellness</h2><p>Leave through the east garden door, walk north beyond the trees to the paved wellness pavilion. Tap the hydrotherapy jets, lights or lounge seats; Home controls the jets and room power.</p>
    <h2>North observatory</h2><p>Follow the rear veranda path west to the open-air observatory terrace. Tap a lounger or sky-view seat, or switch telescope moon tracking and terrace lights from Home. Toggle estate rain in Home from the grounds or observatory.</p>
    <h2>South art atelier</h2><p>Follow the paved path east from the circular arrival drive. Tap the silver sculpture to turn it, the entry switch to control gallery power, or use Home. Four benches offer views of the original abstract art.</p>
    <h2>West half-court</h2><p>Follow the path beside the west entrance to the outdoor basketball court. Watch the release meter and tap the ball in the green zone. Tap the scoreboard to reset, or use Home for floodlights and rain.</p>
    <h2>North library</h2><p>Follow the rear garden path east to the reading pavilion. Tap a chair or sit at the draughts table; choose a piece and a green square. Captures are mandatory and repeated jumps stay with the same piece. Use Home for lights.</p>
    <h2>West koi garden</h2><p>Follow the path north of the conservatory. Sit beside the two ponds or tap the circulation, feeding mode and lights controls at the far end of the central aisle. Home controls the same shared switches.</p>
    <h2>Lift</h2><p>1 goes upstairs, G to the main floor and B to the cinema. For L1, use 0201 on the rear keypad at G. Tap the door to enter or leave.</p>
    <h2>Cinema</h2><p>At B, open Home for media anywhere, even backstage. Use Appliances for curtains. Server files load in Preview. Tap Transmit to play in the hall. Drive waits for everyone to buffer 10 seconds.</p>
    <h2>Speaker gallery</h2><p>At B turn right, pass the piano bay door and continue to Speaker Gallery. Climb to the overhead tracks. Follow the end wall to the metal landing and descend to 01 SCREEN for the cabinets or 00 LOOMS for the wiring. Open Movement on a studio PC for live positions, levels and test sounds.</p>
    <h2>Power</h2><p>If a room is dark, check the breakers inside the speaker gallery at B, to the right of the entrance.</p></div>`;
  comfort(container.firstElementChild as HTMLElement);
}

type Switch={ name:string; on:()=>boolean; change:()=>void };
type World = Window & {
  Cinema?:{controls:HTMLElement;atLanding:boolean;syncTransport():void;releasePhone(target:HTMLElement):void};
  Room?:{rooms:{current():string};camera:{position:{x:number;z:number}};state:Record<string,number>;toggle:(key:string)=>void};
  SyncShared?:Record<string,{get():{open:boolean};set(v:{open:boolean}):void}>;
};

export function roomControls() {
  const host=window as World, game=host.Room;
  const items:Switch[]=[];
  if (!game) return {zone:"Home",items};
  let zone=game.rooms.current()||"grounds";
  if(zone==="elevator" && host.Cinema?.atLanding)zone="auditorium";
  const {x,z}=game.camera.position;
  if (zone==="foyer" && z<20 && (x<10.8 || x>25.2)) {
    const row=z< -3?0:z<11.7?1:2;
    zone=(x<10.8?["kitchen","westGames","westLounge"]:["bath","eastGames","eastLounge"])[row];
  }
  function power(name:string,key:Circuit) {
    items.push({name,on:()=>housePower.on(key),change:()=>housePower.toggle(key)});
  }
  function shared(name:string,key:string) {
    const item=host.SyncShared?.[key];
    if (item) items.push({name,on:()=>item.get().open,change:()=>item.set({open:!item.get().open})});
  }
  const bedroom=/^L[1-5]$/.test(zone);
  if (bedroom) {
    for (const [key,name] of Object.entries({room:"Ceiling",desk:"Desk lamp",bed:"Bedside lamp",tv:"TV",spk:"Speaker"}))
      items.push({name,on:()=>!!game.state[key],change:()=>game.toggle(key)});
    for(const side of ["side","back"]) shared(side==="side"?"Side curtains":"Back curtains","curtain:"+zone+":"+(zone==="L1"?"balcony-":"")+side);
    power("Room supply",zone as Circuit);
  } else if (zone==="auditorium"||zone==="speaker-gallery") {
    power("Hall lights","auditorium");
    shared("Screen curtains","curtain:cinema");
    power("Screen and sound","cinemaAV");
    power("Studio ceiling","studioCeiling");
    power("Studio strips","studioStrip");
    power("Pumps and electrical room","powerRoom");
  } else if (zone!=="elevator") {
    power("Room power",zone==="archive"?"L1":zone as Circuit);
    if (zone==="foyer") power("Cove lights","foyerCove");
    if (zone==="grounds") shared("Garden fountain pump","tap:garden-fountain");
    if(zone==="grounds"||zone==="observatory"||zone==="court"||zone==="koi")shared("Estate rain","tap:weather-rain");
    if (zone==="bath") shared("Basin tap","tap:bath");
    if (zone==="wellness") shared("Hydrotherapy jets","tap:wellness-jets");
    if (zone==="koi"){shared("Pond circulation","tap:koi-pump");shared("Koi feeding mode","tap:koi-feeder");}
    if (zone==="atelier") shared("Sculpture turntable","tap:atelier-turntable");
    if (zone==="observatory") shared("Telescope moon tracking","tap:observatory-tracking");
    if (zone==="conservatory"){
      shared("North shades","curtain:conservatory:north");
      shared("South shades","curtain:conservatory:south");
    }
  }
  return {zone,items};
}

export function homeApp(container:HTMLElement) {
  const card=document.createElement("div");
  card.className="house-app phone-home";
  card.innerHTML=`<h1>Home</h1><p class="home-location"></p>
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
    <section class="home-switches"></section>`;
  container.append(card);
  const location=card.querySelector<HTMLElement>(".home-location")!;
  const cinema=card.querySelector<HTMLElement>(".home-cinema")!;
  const switches=card.querySelector<HTMLElement>(".home-switches")!;
  let timer=0,last="",transport:World["Cinema"];
  function release(){
    transport?.releasePhone(cinema);
    transport=undefined;
  }
  function render() {
    const {zone,items}=roomControls();
    const atB=zone==="auditorium"||zone==="speaker-gallery";
    const player=atB?(window as World).Cinema:undefined;
    if(transport!==player){
      release();
      if(player){
        transport=player;
        cinema.append(player.controls);
        player.syncTransport();
      }
    }
    cinema.hidden=!player;
    const snapshot=zone+items.map(item=>item.name).join();
    if(snapshot!==last){
      last=snapshot;
      card.scrollTop=0;
      location.textContent=atB?(zone==="speaker-gallery"?"B  ·  Speaker gallery":"B  ·  Auditorium floor"):
        zone==="elevator"?"Use the lift panel to select a floor.":zone==="conservatory"?"G · West conservatory":zone==="wellness"?"G · East wellness pavilion":zone==="observatory"?"G · North observatory terrace":zone==="atelier"?"G · South art atelier":zone==="court"?"G · West half-court":zone==="library"?"G · North library":zone==="koi"?"G · West koi garden":zone.replace(/([a-z])([A-Z])/g,"$1 $2");
      switches.replaceChildren();
      function group(title:string,groupItems:Switch[]){
        if(!groupItems.length)return;
        const heading=document.createElement("h2");
        heading.textContent=title;
        switches.append(heading);
        for(const item of groupItems){
          const button=document.createElement("button");
          button.type="button";
          button.dataset.device=item.name;
          button.onclick=()=>{item.change();render();};
          switches.append(button);
        }
      }
      if(atB){
        const appliance=(item:Switch)=>item.name==="Screen curtains"||item.name==="Screen and sound";
        group("Appliances",items.filter(appliance));
        group("Lighting",items.filter(item=>!appliance(item)));
      }else group("Room controls",items);
    }
    for(const button of switches.querySelectorAll("button")){
      const item=items.find(i=>i.name===button.dataset.device)!;
      const on=item.on();
      if(button.getAttribute("aria-pressed")===String(on))continue;
      button.setAttribute("aria-pressed",String(on));
      button.textContent=item.name==="Screen curtains"?(on?"Close curtains":"Open curtains"):item.name;
      button.dataset.value=item.name.includes("curtains")?(on?"Open":"Closed"):(on?"On":"Off");
    }
  }
  function hide(){clearInterval(timer);release();}
  function show(){hide();render();timer=window.setInterval(render,750);}
  show();
  return {show,hide,destroy:hide};
}
