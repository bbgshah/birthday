import {sharedPanel} from "./party-state.ts";
import {DEFAULT_SCHEDULE,normalizeReceptionSchedule,type ReceptionSchedule,type ScheduleSlot} from "./reception-planning-model.ts";
export const RECEPTION_SCHEDULE_KEY="tap:reception-schedule";
let schedule=normalizeReceptionSchedule(DEFAULT_SCHEDULE);
const listeners=new Set<()=>void>();
export function getReceptionSchedule(){return normalizeReceptionSchedule(schedule);}
function applySchedule(value:unknown){
 const next=normalizeReceptionSchedule(value);
 if(JSON.stringify(next)===JSON.stringify(schedule))return;
 schedule=next;
 for(const listener of listeners)listener();
}
export function subscribeReceptionSchedule(listener:()=>void){listeners.add(listener);return ()=>listeners.delete(listener);}
export function setReceptionSlot(key:keyof ReceptionSchedule,patch:Partial<ScheduleSlot>){applySchedule({...schedule,[key]:{...schedule[key],...patch}});}
export function installReceptionSchedule(){
 sharedPanel(RECEPTION_SCHEDULE_KEY,getReceptionSchedule,applySchedule);
}
