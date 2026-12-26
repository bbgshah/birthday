// Small tabletop virtual exhibits only: no machine control, calibration,
// instructions, or connected physical electronics.
export type LogicMode="AND"|"OR"|"XOR";
export type WorkshopState={running:boolean;speed:number;a:boolean;b:boolean;mode:LogicMode};
export const WORKSHOP_DEFAULT:WorkshopState={running:false,speed:1,a:false,b:false,mode:"AND"};
export function validWorkshopState(v:unknown):v is WorkshopState{
 if(!v||typeof v!=="object")return false;
 const s=v as WorkshopState;
 return typeof s.running==="boolean"&&Number.isInteger(s.speed)&&s.speed>=0&&s.speed<3&&typeof s.a==="boolean"&&typeof s.b==="boolean"&&(s.mode==="AND"||s.mode==="OR"||s.mode==="XOR");
}
export function logicOutput(a:boolean,b:boolean,mode:LogicMode){
 return mode==="AND"?a&&b:mode==="OR"?a||b:a!==b;
}
export function nextWorkshopState(s:WorkshopState,control:"run"|"speed"|"a"|"b"|"mode"):WorkshopState{
 return control==="run"?{...s,running:!s.running}:control==="speed"?{...s,speed:(s.speed+1)%3}:control==="a"?{...s,a:!s.a}:control==="b"?{...s,b:!s.b}:{...s,mode:s.mode==="AND"?"OR":s.mode==="OR"?"XOR":"AND"};
}
export const exhibitSpeed=[.35,.65,1] as const;
export function gearAngleStep(previous:number,dt:number,state:WorkshopState,powered:boolean){
 if(!Number.isFinite(previous))previous=0;
 if(!powered||!state.running||!Number.isFinite(dt)||dt<=0)return previous;
 return (previous+Math.min(dt,.10)*exhibitSpeed[state.speed])%(4*Math.PI);
}
// The visual 12/24 tooth gears counterrotate; phase is modulo two
// driver revolutions to avoid a discontinuity in the larger gear.
export function gearPair(driver:number):[number,number]{return [driver,-driver*.5+Math.PI/24];}
