import {APPEARANCE_KEY,DEFAULT_APPEARANCE,FINISHES,normalizeAppearance,type Appearance} from "./appearance-model.ts";
let current:Appearance|undefined;
// Only the live game opts in. Offline reflection/light fixtures invoke the
// same room builders but must never read a prior user's local finish choices.
let worldSignal:AbortSignal|undefined;
export function activateAppearanceWorld(signal:AbortSignal){worldSignal=signal;}
export function worldAppearance(){return worldSignal&&!worldSignal.aborted?appearance():{...DEFAULT_APPEARANCE};}
export function appearance(){
 if(!current){
  try{const saved=localStorage.getItem(APPEARANCE_KEY);current=normalizeAppearance(saved?JSON.parse(saved):{phone:Number(localStorage.getItem("phos-wp"))});}
  catch{current={...DEFAULT_APPEARANCE};}
 }
 return {...current};
}
export function setAppearance(patch:Partial<Appearance>){
 current=normalizeAppearance({...appearance(),...patch});
 try{localStorage.setItem(APPEARANCE_KEY,JSON.stringify(current));}catch{}
 if(typeof window!=="undefined")window.dispatchEvent(new Event("appearance:changed"));
}
export function bindFinish(material:{color:{setHex(color:number):unknown}},kind:"cup"|"pot"|"frame"){
 const signal=worldSignal;if(!signal||signal.aborted)return;
 const apply=()=>{const p=worldAppearance(),finish=FINISHES.find(f=>f.id===(kind==="cup"?p.cup:p.garden))!;material.color.setHex(finish[kind]);};
 apply();window.addEventListener("appearance:changed",apply,{signal});
}
