// Approximate apparent solar time at Charles Street. City axes: +X east, +Z south.
// The UTC path does not depend on the visitor's time zone. Art presets use June 21 EDT.
import type { WeatherProfile } from "./weather-state.ts";

const rad=Math.PI/180, lat=40.735*rad, longitude=-74.008;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export function ramp(a:number,b:number,x:number){
  const t=Math.min(1,Math.max(0,(x-a)/(b-a)));
  return t*t*(3-2*t);
}
export function sunVector(hour:number,declination:number){
  const h=(hour-12)*15*rad, c=Math.cos(declination),s=Math.sin(declination);
  const meridian=c*Math.cos(h);
  return {x:-c*Math.sin(h), y:Math.sin(lat)*s+Math.cos(lat)*meridian,
    z:Math.sin(lat)*meridian-Math.cos(lat)*s};
}
export function solarTime(utc:Date){
  const start=Date.UTC(utc.getUTCFullYear(),0,1), days=(utc.getTime()-start)/86400000;
  const g=2*Math.PI*(days-.5)/365.2422;
  const equation=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g));
  const declination=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)
    +.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
  return {hour:((days%1)*24+longitude/15+equation/60+24)%24,declination};
}
export function climateTarget(p:WeatherProfile,elapsed:number,utc:Date){
  const local=p.time==="local"&&p.hour===undefined&&!p.cycleMinutes;
  const at=(p.hour??(p.time==="night"?22.5:12.5))+(p.cycleMinutes?elapsed*24/(60*p.cycleMinutes):0);
  const clock=local?utc:new Date(Date.UTC(2026,5,21,4)+((at%24+24)%24)*3600000);
  const cloud=p.cloudCover??(p.condition==="rain"?.97:p.condition==="cloudy"?.89:p.afterRain?.43:.1);
  return {...solarTime(clock),clock,cloud,rain:Number(p.condition==="rain"),
    wet:p.condition==="rain"?1:p.afterRain?.84:0};
}
export type Climate=ReturnType<typeof climateTarget>;
// Interpolate the shortest arc through midnight. An interrupted transition starts
// at the last visible state. Drying lags cessation of rainfall.
export class ClimateTrack {
  private start:number;
  private from:Climate|null=null;
  private last:Climate;
  profile:WeatherProfile;
  constructor(profile:WeatherProfile,now:number,utc=new Date()){
    this.profile=profile;this.start=now;this.last=climateTarget(profile,0,utc);
  }
  select(p:WeatherProfile,now:number){
    this.from=this.last;this.start=now;this.profile=p;
  }
  sample(now:number,utc=new Date()){
    const seconds=Math.max(0,(now-this.start)/1000);
    const b=climateTarget(this.profile,seconds,utc),a=this.from;
    if(!a)return this.last=b;
    const t=ramp(0,2.8,seconds),w=ramp(0,b.wet<a.wet&&!b.wet?24:3.8,seconds);
    const distance=((b.hour-a.hour+36)%24)-12;
    if(w===1&&t===1)this.from=null;
    return this.last={clock:new Date(mix(a.clock.getTime(),b.clock.getTime(),t)),hour:(a.hour+distance*t+24)%24,
      declination:mix(a.declination,b.declination,t),cloud:mix(a.cloud,b.cloud,t),
      rain:mix(a.rain,b.rain,t),wet:mix(a.wet,b.wet,w)};
  }
}

export function illumination(c:Climate){
  const sun=sunVector(c.hour,c.declination),altitude=Math.asin(sun.y)/rad;
  const day=ramp(-6,11,altitude),beam=ramp(-.7,2.2,altitude);
  const dusk=ramp(-9,.4,altitude)*(1-ramp(1,18,altitude))*(1-.72*c.cloud);
  const sunPower=beam*(.39+.61*Math.sqrt(Math.max(0,sun.y)))*(1-.985*ramp(.16,.96,c.cloud));
  return {sun,altitude,day,beam,dusk,sunPower,
    density:.00031+(.00014*(1-day))+.00025*c.cloud+.00135*c.rain+.00009*c.wet,
    exposure:1+.82*(1-day)+.08*c.cloud-.08*dusk,
    night:1-ramp(-5,6,altitude)};
}
