// Only fixed house-session checklist labels are stored, never guest names,
// messages, contact details, notes or external calendar data.
export const PLANNER_KEY="birthday-reception-checklist-v1";
export const PLANNER_TASKS=[
 {id:"route",label:"Choose a room to visit"},
 {id:"seating",label:"Arrange seats for the watch party"},
 {id:"media",label:"Check auditorium playback controls"},
 {id:"birthday",label:"Visit the birthday balcony"},
] as const;
export function normalizeReceptionChecklist(raw:unknown):string[]{
 return Array.isArray(raw)?PLANNER_TASKS.filter(p=>raw.includes(p.id)).map(p=>p.id):[];
}
export function receptionChecklist(){
 try{return normalizeReceptionChecklist(JSON.parse(localStorage.getItem(PLANNER_KEY)||"[]"));}catch{return [];}
}
export function saveReceptionChecklist(v:unknown){
 const items=normalizeReceptionChecklist(v);try{localStorage.setItem(PLANNER_KEY,JSON.stringify(items));}catch{}return items;
}
export const SCHEDULE_ACTIVITIES=["Arrival","Mansion tour","Birthday balcony","Cinema screening","Games lounge","Garden walk","Music pavilion"] as const;
export const SCHEDULE_OFFSETS=[0,5,10,15,20,30,45,60,90,120] as const;
export type ScheduleSlot={activity:number;offset:number};
export type ReceptionSchedule={first:ScheduleSlot;second:ScheduleSlot;third:ScheduleSlot};
export const DEFAULT_SCHEDULE:ReceptionSchedule={first:{activity:0,offset:0},second:{activity:1,offset:15},third:{activity:2,offset:30}};
const slot=(value:unknown,fallback:ScheduleSlot):ScheduleSlot=>{
 const v=value&&typeof value==="object"?value as Partial<ScheduleSlot>:{};
 return {activity:typeof v.activity==="number"&&Number.isInteger(v.activity)&&v.activity>=0&&v.activity<SCHEDULE_ACTIVITIES.length?v.activity:fallback.activity,
 offset:SCHEDULE_OFFSETS.includes(v.offset as typeof SCHEDULE_OFFSETS[number])?v.offset!:fallback.offset};
};
export function normalizeReceptionSchedule(v:unknown):ReceptionSchedule{
 const p=v&&typeof v==="object"?v as Partial<ReceptionSchedule>:{};
 return {first:slot(p.first,DEFAULT_SCHEDULE.first),second:slot(p.second,DEFAULT_SCHEDULE.second),third:slot(p.third,DEFAULT_SCHEDULE.third)};
}
