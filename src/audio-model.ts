import {CAMPUS_GROUNDS,campusPathAt} from "./rooms/mansion/campus-layout.ts";
import {SCREENING_PATH} from "./rooms/mansion/screening-layout.ts";
import {CHESS_PATHS} from "./rooms/mansion/chess-layout.ts";
import {GREENHOUSE_PATH,greenhousePathX} from "./rooms/mansion/greenhouse-layout.ts";
import {MUSIC_PATHS} from "./rooms/mansion/music-layout.ts";
// Pure policy shared by the positional ambience engine and auditorium.
export const audioVolume=(value:unknown,fallback=1)=>{
  const n=typeof value==="number"?value:Number(value);
  return value==null||value===""||!Number.isFinite(n)?fallback:Math.max(0,Math.min(1,n/100));
};
export const clamp01=(x:number)=>Number.isFinite(x)?Math.max(0,Math.min(1,x)):0;
export function equalPowerMix(a:number,b:number,t:number){
  const w=clamp01(t);
  return Math.sqrt((1-w)*a*a+w*b*b);
}
export function octaveMix(a:number,b:number,t:number){
  return a*Math.pow(b/a,clamp01(t));
}
export function doorwayAperture(open:number,distance:number,reach=5){
  const d=clamp01(1-distance/reach);
  return clamp01(open)*d*d*(3-2*d);
}
// Hardware layout is distinct from the 42 virtual auditorium speakers. A
// headphone request always selects stereo output instead of a fake 7.1 bus.
export function speakerOutputChannels(max:number,layout:string,format:string,headphones:boolean){
  if(headphones||layout==="stereo"||!Number.isFinite(max)||max<6)return 2;
  if(layout==="5.1")return 6;
  if(layout==="7.1")return max>=8?8:6;
  return format==="dd"?6:format==="atmos"?max>=8?8:6:2;
}
export function roomAcousticProfile(zone:string|null,outdoor:number,underground:boolean){
  if(zone==="elevator")return {wet:1.20,cutoff:3200};
  if(zone==="speaker-gallery")return {wet:1.03,cutoff:4600};
  if(zone==="auditorium")return {wet:.70,cutoff:5100};
  if(zone==="archive"||zone==="L1")return {wet:.65,cutoff:4200};
  if(zone==="gallery"||zone==="foyer")return {wet:1.08,cutoff:5700};
  if(underground)return {wet:.70,cutoff:3600};
  const air=clamp01(outdoor);
  return {wet:equalPowerMix(.90,.13,air),cutoff:octaveMix(5600,12000,air)};
}
// Short sample/level variation, measured against an unchanged nominal
// footfall gain. Each physical contact independently chooses its own detail.
export type FootstepMaterial="rug"|"wood"|"tile"|"gravel"|"grass"|"steel";
export function footstepProfile(material:string,random:number){
  const profiles:Record<FootstepMaterial,{body:number;detail:number;ring:number;gain:number;duration:number}>={
    rug:{body:145,detail:360,ring:54,gain:.65,duration:.11},
    wood:{body:245,detail:2350,ring:78,gain:1,duration:.10},
    tile:{body:820,detail:3250,ring:130,gain:.78,duration:.075},
    gravel:{body:290,detail:1400,ring:0,gain:.68,duration:.12},
    grass:{body:210,detail:1850,ring:0,gain:.46,duration:.15},
    steel:{body:430,detail:2800,ring:385,gain:.72,duration:.13},
  };
  const p=profiles[material as FootstepMaterial]??profiles.wood;
  const variation=2*(clamp01(random)-.5);
  return {...p,body:p.body*(1+.10*variation),detail:p.detail*(1+.14*variation),ring:p.ring*(1+.055*variation),gain:p.gain*(1+.075*variation),duration:p.duration*(1+.09*variation)};
}
// Geometry dimensions match the existing circular arrival drive and paved
// garden walks. Everywhere else in the grounds uses the turf footfall.
export function groundFootstep(x:number,z:number):FootstepMaterial {
  if(z>=CAMPUS_GROUNDS.z1)return campusPathAt(x,z)?"gravel":"grass";
  const inRect=(cx:number,cz:number,w:number,d:number)=>Math.abs(x-cx)<=w/2&&Math.abs(z-cz)<=d/2;
  if(inRect(18,21,6.5,3.6)||inRect(14,-10.99,3.2,2.1)||inRect(14,-15.7,2.5,9.6)||inRect(16,-20.55,4,2.5)||inRect(18,-24.95,2.85,8.9))return "tile";
  if([...MUSIC_PATHS,...CHESS_PATHS,SCREENING_PATH].some(p=>inRect(p.x,p.z,p.width,p.depth)))return "tile";
  if(z>=GREENHOUSE_PATH.z1&&z<=GREENHOUSE_PATH.z2&&Math.abs(x-greenhousePathX(z))<=GREENHOUSE_PATH.walkWidth/2)return "tile";
  const radial=Math.hypot(x-18,z-30);
  return radial>=8.8&&radial<=13.1||inRect(33.4,5.5,5,3.7)?"gravel":"grass";
}
