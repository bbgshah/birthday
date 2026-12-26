import {Color} from "three";
import {createDaylight} from "../rooms/mansion/daylight.ts";
import {rainyDayStrength} from "../rooms/mansion/rain-model.ts";
export type WeatherProfile={condition:"clear"|"cloudy"|"rain";time:"local"|"day"|"night";
  hour?:number;cloudCover?:number;cycleMinutes?:number;afterRain?:boolean};
export function matches(a:WeatherProfile,b:WeatherProfile){
  return a.condition===b.condition&&a.time===b.time&&a.hour===b.hour&&a.cloudCover===b.cloudCover
    &&a.cycleMinutes===b.cycleMinutes&&a.afterRain===b.afterRain;
}
const KEY="manhattan-weather-profile-v1";
const DEFAULT:WeatherProfile={condition:"clear",time:"local"};
export function readWeather():WeatherProfile{
  try{
    const x=JSON.parse(sessionStorage.getItem(KEY)??"null");
    if(x&&["clear","cloudy","rain"].includes(x.condition)&&["local","day","night"].includes(x.time)){
      const p:WeatherProfile={condition:x.condition,time:x.time};
      if(Number.isFinite(x.hour)&&x.hour>=0&&x.hour<24)p.hour=x.hour;
      if(Number.isFinite(x.cloudCover)&&x.cloudCover>=0&&x.cloudCover<=1)p.cloudCover=x.cloudCover;
      if(Number.isFinite(x.cycleMinutes)&&x.cycleMinutes>=1)p.cycleMinutes=x.cycleMinutes;
      if(x.afterRain===true)p.afterRain=true;
      return p;
    }
  }catch{/* offline fixtures / blocked storage */}
  return {...DEFAULT};
}
export function writeWeather(profile:WeatherProfile){
  try{sessionStorage.setItem(KEY,JSON.stringify(profile))}catch{/* session controls still work */}
}
export const weatherPresets=[
  ["Local sky",{condition:"clear",time:"local"}],
  ["Clear",{condition:"clear",time:"day"}],
  ["Overcast",{condition:"cloudy",time:"day"}],
  ["Rain",{condition:"rain",time:"day"}],
  ["Night",{condition:"clear",time:"night"}],
  ["Night rain",{condition:"rain",time:"night"}],
  ["Partly cloudy",{condition:"clear",time:"day",cloudCover:.51}],
  ["After rain",{condition:"clear",time:"day",afterRain:true}],
  ["Sunrise",{condition:"clear",time:"day",hour:5.7}],
  ["Sunset",{condition:"clear",time:"day",hour:19.65}],
  ["24 min cycle",{condition:"clear",time:"day",hour:15,cycleMinutes:24,cloudCover:.37}],
] as const;
export type WeatherDay=ReturnType<ReturnType<typeof createDaylight>>;
export function createWeatherDaylight(){
  const fixedDay=createDaylight(),fixedNight=createDaylight(),overcast=new Color(0x8399ad),cloudSun=new Color(0xdce3ec);
  let adjusted:(WeatherDay&{rain?:number})|undefined;
  return (base:WeatherDay,profile:WeatherProfile,rainAmount:number,now=performance.now()):(WeatherDay&{rain?:number})=>{
    let day=base;
    if(profile.time!=="local"){
      const date=new Date();date.setHours(0,Math.round((profile.hour??(profile.time==="day"?12.5:22.5))*60),0,0);
      day=(profile.time==="day"?fixedDay:fixedNight)(now,date);
    }
    const cloud=profile.condition==="cloudy"?.55:Math.max(profile.cloudCover??0,Math.min(1,rainAmount));
    if(cloud===0)return day;
    adjusted??={...day,sky:day.sky.clone(),sun:day.sun.clone(),rain:0};
    adjusted.sky.copy(day.sky).lerp(overcast,cloud*.62*Math.min(1,day.strength*1.3));
    adjusted.sun.copy(day.sun).lerp(cloudSun,cloud*.42);
    adjusted.strength=rainyDayStrength(day.strength,cloud);adjusted.angle=day.angle;adjusted.celestial=day.celestial;adjusted.rain=cloud;
    return adjusted;
  };
}
export function skyKey(profile:WeatherProfile,day:WeatherDay):"clear"|"cloudy"|"rain"|"night"{
  if(profile.time==="night"||(profile.time==="local"&&day.celestial.sunVisible<.12))return "night";
  return profile.condition;
}
