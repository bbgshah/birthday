import {gardenWind} from "./rooms/mansion/outdoor-model.ts";
const clamp=(n:number)=>Math.max(0,Math.min(1,Number.isFinite(n)?n:0));
export function weatherAudio(epochSeconds:number,rain:number,outdoor:number,underground:boolean){
 const air=underground?0:clamp(outdoor),r=clamp(rain),wind=gardenWind(epochSeconds,r);
 return {wind:underground?0:(.045+.755*air)*(.84+.25*wind.gust),rain:r*(.018+.26*air)*(underground?0:1),
   rainCutoff:390+3000*air,thunderGain:(.035+.12*air)*r*(underground?0:1)};
}
const interval=51;
export function thunderPhase(epochSeconds:number){
 const cycle=Math.floor(epochSeconds/interval);
 const onset=8+((cycle*17%23)+23)%23;
 return {cycle,age:epochSeconds-cycle*interval-onset};
}
// Only a narrow, shared civil-time window can sound; no replay after a tab
// resumes, no storm catch-up, and one roll maximum per interval.
export function thunderDue(epochSeconds:number,lastCycle:number,rain:number,enabled:boolean){
 const {cycle,age}=thunderPhase(epochSeconds);
 return enabled&&rain>.70&&age>=0&&age<.30&&cycle!==lastCycle?cycle:null;
}
