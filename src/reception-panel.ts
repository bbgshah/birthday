import {houseDirectory} from "./house-map-data.ts";
import {mapQuery,type MapRoom} from "./house-map-model.ts";
import {setMapPrefs} from "./house-map-state.ts";
import {syncHouseGuidance} from "./house-map-hud.ts";
import {getPartyCountdown,setPartyCountdown} from "./party-countdown.ts";
import {SCHEDULE_ACTIVITIES,SCHEDULE_OFFSETS,PLANNER_TASKS,receptionChecklist,saveReceptionChecklist,type ReceptionSchedule} from "./reception-planning-model.ts";
import {getReceptionSchedule,setReceptionSlot,subscribeReceptionSchedule} from "./reception-schedule.ts";
import "./reception-panel.css";
const floorName=(r:MapRoom)=>r.unmapped?"Unmapped":r.floor==="G"?"Ground level":r.floor==="1"?"Upper level":r.floor==="B"?"Basement":"Private L1";
export function createReceptionPanel(){
 let dialog:HTMLDialogElement|undefined,timer=0,unsubscribe:(()=>void)|undefined;
 function stopUpdates(){clearInterval(timer);timer=0;unsubscribe?.();unsubscribe=undefined;}
 function close(){if(dialog?.open){stopUpdates();dialog.close();}}
 function open(){
  if(dialog?.open)return;

  if(!dialog){
   dialog=document.createElement("dialog");dialog.className="reception-panel";dialog.setAttribute("aria-labelledby","reception-title");
   dialog.innerHTML='<form method="dialog" class="reception-close"><button type="submit" aria-label="Close reception desk">Close</button></form><h2 id="reception-title">Guest reception</h2><p>Estate directory · Personal party checklist</p><label class="reception-search">Find a room<input type="search" placeholder="Search rooms and levels"></label><div class="reception-rooms" role="list"></div><p class="reception-route" role="status"></p><section><h3>Party planning</h3><p>This checklist stays on your device. It contains no guest names or personal information.</p><div class="reception-checklist"></div><button class="reception-reset" type="button">Clear checklist</button><h3>Shared session countdown</h3><p>Party members can see and change this timer. No calendar or message is sent.</p><p class="reception-timer" role="status"></p><div class="reception-timer-actions"></div><h3>Shared schedule board</h3><p>Choose fixed in-game activities and minute offsets from the shared start time. Every party member can edit these rows; no free text is shared.</p><div class="reception-schedule"></div></section>';
   const d=dialog;const search=d.querySelector<HTMLInputElement>("input")!;
   const list=d.querySelector<HTMLElement>(".reception-rooms")!,route=d.querySelector<HTMLElement>(".reception-route")!,tasks=d.querySelector<HTMLElement>(".reception-checklist")!,timerLabel=d.querySelector<HTMLElement>(".reception-timer")!,actions=d.querySelector<HTMLElement>(".reception-timer-actions")!;
   function renderRooms(){
    const rooms=houseDirectory().filter(r=>mapQuery(search.value,r));list.replaceChildren();
    for(const room of rooms){
     const row=document.createElement("div");row.setAttribute("role","listitem");const name=document.createElement("span");name.textContent=room.name+" · "+floorName(room);row.append(name);
     if(!room.unmapped){const b=document.createElement("button");b.type="button";b.textContent="Guide";b.setAttribute("aria-label","Guide to "+room.name);b.onclick=()=>{setMapPrefs({target:room.id,guidance:true});syncHouseGuidance();route.textContent="Route set to "+room.name+". Follow the access-point hint, or open House Map on your phone.";close();};row.append(b);}
     list.append(row);
    }
    if(!rooms.length){const empty=document.createElement("p");empty.textContent="No matching room.";list.append(empty);}
   }
   function renderTasks(){
    const selected=receptionChecklist();tasks.replaceChildren();
    for(const task of PLANNER_TASKS){const label=document.createElement("label"),check=document.createElement("input");check.type="checkbox";check.checked=selected.includes(task.id);check.onchange=()=>{const next=receptionChecklist().filter(id=>id!==task.id);if(check.checked)next.push(task.id);saveReceptionChecklist(next);};label.append(check,document.createTextNode(task.label));tasks.append(label);}
   }
   const board=d.querySelector<HTMLElement>(".reception-schedule")!;
   const slots=(["first","second","third"] as const).map((key,i)=>{
    const row=document.createElement("div"),activity=document.createElement("select"),offset=document.createElement("select"),when=document.createElement("span");
    row.className="reception-schedule-row";activity.setAttribute("aria-label","Activity "+(i+1));offset.setAttribute("aria-label","Minutes after start for activity "+(i+1));
    for(const [j,label] of SCHEDULE_ACTIVITIES.entries())activity.add(new Option(label,String(j)));
    for(const min of SCHEDULE_OFFSETS)offset.add(new Option("+"+min+" min",String(min)));
    activity.onchange=()=>setReceptionSlot(key,{activity:Number(activity.value)});
    offset.onchange=()=>setReceptionSlot(key,{offset:Number(offset.value)});
    row.append(activity,offset,when);board.append(row);return {key,activity,offset,when};
   });
   function updateSchedule(){
    const agenda=getReceptionSchedule(),start=getPartyCountdown();
    for(const row of slots){const slot=agenda[row.key as keyof ReceptionSchedule];if(row.activity.value!==String(slot.activity))row.activity.value=String(slot.activity);if(row.offset.value!==String(slot.offset))row.offset.value=String(slot.offset);
     const text=start?new Date(start+slot.offset*60_000).toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit"}):"Start not set";
     if(row.when.textContent!==text)row.when.textContent=text;}
   }
   let lastTimer="";
   function updateTimer(){
    const secs=Math.max(0,Math.ceil((getPartyCountdown()-Date.now())/1000)),minutes=Math.floor(secs/60),label=secs?`${minutes}m ${String(secs%60).padStart(2,"0")}s remaining`:getPartyCountdown()?"It’s time!":"No active countdown";
    // Avoid repeated spoken announcements at 1Hz; display as text, not live status.
    if(label!==lastTimer){timerLabel.textContent=label;lastTimer=label;}updateSchedule();
   }
   timerLabel.removeAttribute("role");timerLabel.setAttribute("aria-label","Shared party countdown");
   for(const n of [5,15,30]){const b=document.createElement("button");b.type="button";b.textContent=n+" min";b.onclick=()=>{setPartyCountdown(Date.now()+n*60000);updateTimer();};actions.append(b);}
   const clear=document.createElement("button");clear.type="button";clear.textContent="Clear countdown";clear.onclick=()=>{setPartyCountdown(0);updateTimer();};actions.append(clear);
   search.oninput=renderRooms;d.querySelector<HTMLButtonElement>(".reception-reset")!.onclick=()=>{saveReceptionChecklist([]);renderTasks();};
   d.addEventListener("keydown",e=>e.stopPropagation());
   // Native close events are queued; an old event must not tear down
   // subscriptions from a dialog that has already reopened.
   d.addEventListener("close",()=>{if(!d.open)stopUpdates();});
   d.addEventListener("reception:refresh",()=>{
    stopUpdates();search.value="";route.textContent="";renderRooms();renderTasks();updateTimer();
    unsubscribe=subscribeReceptionSchedule(()=>{if(d.open)updateSchedule();});
    timer=window.setInterval(()=>{if(d.open&&!document.hidden)updateTimer();},1000);
   });
   document.body.append(d);
  }
  if(document.pointerLockElement)document.exitPointerLock();
  window.dispatchEvent(new Event("room:modal-open"));
  dialog.dispatchEvent(new Event("reception:refresh"));
  dialog.showModal();
  dialog.querySelector<HTMLInputElement>("input")?.focus();
 }
 return {open,close,visible:()=>!!dialog?.open};
}
