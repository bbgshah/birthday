import { comfort } from "./comfort";
import { housePower, type Circuit } from "./rooms/mansion/power";

export function instructions(container:HTMLElement) {
  container.innerHTML=`<div class="house-app"><h1>Instructions</h1>
    <p>Everything is interactive. Tap objects directly to use them.</p>
    <h2>Explore</h2><p>Drag to move and look around. On desktop use WASD and the mouse. Tap a seat to sit, then stand to leave.</p>
    <h2>Phone</h2><p>Swipe up with two fingers or press P. Swipe up from the bottom to unlock or return Home. Double-tap the lock screen to resize. Tap × to put it away.</p>
    <h2>Rooms</h2><p>Use Home for lights, curtains and appliances. Sit at the desk and tap the monitor. Double-tap it to resize. Use PIN 0201 on the phone and PCs.</p>
    <h2>Lift</h2><p>1 goes upstairs, G to the main floor and B to the cinema. For L1, use 0201 on the rear keypad at G. Tap the door to enter or leave.</p>
    <h2>Cinema</h2><p>Go right for the piano. Tap the screen for curtains or media. Upstairs, sign in and open Media &amp; Drive. Choose a file and press Transmit. Drive waits for everyone to buffer 10 seconds.</p>
    <h2>Speaker gallery</h2><p>At B turn right, pass the piano bay door and continue to Speaker Gallery. Climb to the overhead tracks. Follow the wall to 03 SCREEN ↓ and descend to 01 SCREEN for the cabinets or 00 LOOMS for the wiring. Open Movement on a studio PC for live positions, levels and test sounds.</p>
    <h2>Power</h2><p>If a room is dark, check the breakers upstairs in the auditorium electrical room.</p></div>`;
  comfort(container.firstElementChild as HTMLElement);
}

type Switch={ name:string; on:()=>boolean; change:()=>void };
type World = Window & {
  Room?:{rooms:{current():string};camera:{position:{x:number;z:number}};state:Record<string,number>;toggle:(key:string)=>void};
  SyncShared?:Record<string,{get():{open:boolean};set(v:{open:boolean}):void}>;
};

export function roomControls() {
  const host=window as World, game=host.Room;
  const items:Switch[]=[];
  if (!game) return {zone:"Home",items};
  let zone=game.rooms.current()||"grounds";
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
    power("Electrical room","powerRoom");
  } else if (zone!=="elevator") {
    power("Room power",zone==="archive"?"L1":zone as Circuit);
    if (zone==="foyer") power("Cove lights","foyerCove");
    if (zone==="bath") shared("Basin tap","tap:bath");
  }
  return {zone,items};
}

export function homeApp(container:HTMLElement) {
  const card=document.createElement("div");
  card.className="house-app";
  container.append(card);
  let timer=0, last="";
  function render() {
    const {zone,items}=roomControls();
    const snapshot=zone+items.map(item=>item.name+item.on()).join();
    if (snapshot===last) return;
    last=snapshot;
    card.replaceChildren();
    const heading=document.createElement("h1");
    heading.textContent="Home";
    const location=document.createElement("p");
    location.textContent=zone==="elevator"?"Use the lift panel to select a floor.":zone.replace(/([a-z])([A-Z])/g,"$1 $2");
    card.append(heading,location);
    for (const item of items) {
      const button=document.createElement("button");
      button.textContent=item.name;
      button.setAttribute("aria-pressed",String(item.on()));
      const open=item.name.includes("curtains");
      button.dataset.value=item.on()?(open?"Open":"On"):(open?"Closed":"Off");
      button.onclick=()=>{item.change();render();};
      card.append(button);
    }
  }
  function hide(){clearInterval(timer);}
  function show(){hide();render();timer=window.setInterval(render,750);}
  show();
  return {show,hide,destroy:hide};
}
