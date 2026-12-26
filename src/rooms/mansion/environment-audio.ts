import {QUIET_SOURCE} from "./quiet-garden-layout.ts";
import {SPA_STEAM} from "./spa-layout.ts";
import {KOI} from "./koi-layout.ts";
import { WELLNESS_POOL } from "./wellness-layout.ts";

type Point={x:number;y:number;z:number};
type Channel={get():unknown};
type Channels=Record<string,Channel>|undefined;
export type EnvironmentalSource={
  id:string;position:Point|null;range:number;roll:number;lowHz:number;highHz:number;lowGain:number;highGain:number;
};
export type EnvironmentalTarget=EnvironmentalSource&{gain:number;cutoff:number};
export const ENVIRONMENTAL_SOURCES:readonly EnvironmentalSource[]=[
  {id:"garden-fountain",position:{x:18,y:.72,z:30},range:22,roll:.85,lowHz:650,highHz:2050,lowGain:.047,highGain:.027},
  {id:"wellness-jets",position:{x:WELLNESS_POOL.x,y:WELLNESS_POOL.height,z:WELLNESS_POOL.z},range:15,roll:1.05,lowHz:420,highHz:1850,lowGain:.043,highGain:.021},
  {id:"bath-tap",position:{x:30.675,y:1.05,z:-6.5},range:5,roll:1.4,lowHz:850,highHz:2400,lowGain:.018,highGain:.032},
  {id:"quiet-water",position:QUIET_SOURCE,range:10,roll:1.15,lowHz:520,highHz:2100,lowGain:.021,highGain:.012},
  {id:"koi-circulation",position:{x:KOI.x,y:.72,z:KOI.z},range:12,roll:1.05,lowHz:510,highHz:1800,lowGain:.037,highGain:.019},
];
const smooth=(a:number,b:number,v:number)=>{
  const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);
};
function state(channels:Channels,key:string){
  try{
    const v=channels?.[key]?.get();
    return v&&typeof v==="object"?v as Record<string,unknown>:{};
  }catch{return {};}
}

export function sampleRoomEnvironment(zone:string|null,listener:Point,channels:Channels){
  const underground=zone==="auditorium"||zone==="speaker-gallery"||listener.y< -1;
  const open=zone==="grounds"||zone==="campus"||zone==="terrace"||zone==="quiet"||zone==="observatory"||zone==="court"||zone==="koi";
  // An open terrace is outdoors, glazing attenuates garden wind, and
  // the isolated basement must not inherit exterior noise.
  const outdoor=underground?0:open?1:zone==="conservatory"||zone==="greenhouse" ? .32 : zone==="wellness" ? .12 : zone==="atelier" ? .19 : zone==="library" ? .15 : zone==="fitness" ? .12 : zone==="arcade" ? .12 : zone==="chess" ? .14 : zone==="music" ? .06 : zone==="reception" ? .14 : zone==="art" ? .06 : zone==="workshop" ? .13 : zone==="screening" ? .04 : 0;
  const power=state(channels,"housePower");
  const powered=(branch:string)=>power.master!==false&&power[branch]!==false;
  const enabled=[
    powered("grounds")&&state(channels,"tap:garden-fountain").open===true,
    powered("wellness")&&state(channels,"tap:wellness-jets").open===true,
    // The basin tap is mechanical, not an electric pump.
    state(channels,"tap:bath").open===true,
    powered("quiet")&&state(channels,"tap:quiet-water").open===true,
    powered("koi")&&state(channels,"tap:koi-pump").open===true,
  ];
  const water=ENVIRONMENTAL_SOURCES.map((source,i):EnvironmentalTarget=>{
    const distance=source.position?Math.hypot(listener.x-source.position.x,listener.y-source.position.y,listener.z-source.position.z):0;
    const nearRoom=i===0?open:i===1?zone==="wellness":i===3?zone==="quiet":i===4?zone==="koi":
      zone==="foyer"&&listener.x>25.2&&listener.z< -3;
    const transmission=nearRoom ? 1 : i===0 ? .22 : (i===3||i===4) ? (open?.22:.10) : i===1 ? (open ? .30 : .13) : .16;
    const distanceFade=Number.isFinite(distance)?1-smooth(source.range*.68,source.range,distance):0;
    const gain=enabled[i]&&!underground?transmission*distanceFade*.78:0;
    return {...source,gain,cutoff:nearRoom?4200:i===0||i===3||i===4?820:i===1?1150:700};
  });
  if(zone==="spa"&&powered("spa")&&state(channels,"tap:spa-steam").open===true){
    const position={x:SPA_STEAM.x2-.40,y:.55,z:SPA_STEAM.z};
    const distance=Math.hypot(listener.x-position.x,listener.y-position.y,listener.z-position.z);
    water.push({id:"spa-steam",position,range:8,roll:1.25,lowHz:520,highHz:1800,lowGain:.024,highGain:.018,
      gain:.48*(1-smooth(4.5,8,distance)),cutoff:2600});
  }
  if(!underground&&state(channels,"tap:weather-rain").open===true){
    water.push({id:"estate-rain",position:null,range:Infinity,roll:0,lowHz:610,highHz:2700,lowGain:.026,highGain:.027,
      gain:.11+.48*outdoor,cutoff:650+3500*outdoor});
  }
  // Quiet independent ventilation/electrical layers are tied to the
  // existing branch supply; never leak outdoor wind into floor B.
  const tone:EnvironmentalTarget[]=[];
  const diffuse=(id:string,branch:string,lowHz:number,highHz:number,lowGain:number,highGain:number,cutoff:number)=>{
    if(powered(branch))tone.push({id,position:null,range:Infinity,roll:0,lowHz,highHz,lowGain,highGain,gain:.36,cutoff});
  };
  if(zone==="speaker-gallery")diffuse("gallery-ventilation","powerRoom",115,740,.037,.011,1900);
  else if(zone==="elevator")diffuse("lift-ventilation","lift",150,940,.024,.008,1800);
  else if(zone==="auditorium")diffuse("hall-ventilation","cinemaAV",125,680,.020,.008,1600);
  else if(zone==="spa"&&state(channels,"tap:spa-sauna").open!==false)diffuse("spa-thermal-air","spa",170,680,.015,.006,1800);
  else if(zone==="wellness")diffuse("wellness-air","wellness",190,790,.016,.008,2200);
  return {outdoor,underground,water,tone};
}
