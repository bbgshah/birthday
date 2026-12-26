// Shared bounded weather/plant motion. Epoch seconds, not frame counts,
// give all party members the same civil-time wind field (no new packets).
const TAU=Math.PI*2;
const clamp=(x:number)=>Math.max(0,Math.min(1,Number.isFinite(x)?x:0));
const fract=(x:number)=>x-Math.floor(x);
const smooth=(x:number)=>{x=clamp(x);return x*x*(3-2*x);};
const hash=(x:number)=>(Math.sin(x*127.1+311.7)*43758.5453)%1;
export function gardenWind(epochSeconds:number,rain:number){
  const t=Number.isFinite(epochSeconds)?epochSeconds:0;
  const r=clamp(rain),gust=.60+.22*Math.sin(t*.61)+.14*Math.sin(t*1.37+1.3);
  const angle=.38+.18*Math.sin(t*.097)+.08*Math.sin(t*.41);
  const speed=(.52+1.12*r)*gust;
  return {x:Math.cos(angle)*speed,z:Math.sin(angle)*speed,gust};
}
let weather={rain:0,wet:0};
export function setGardenWeather(rain:number,wet:number){weather={rain:clamp(rain),wet:clamp(wet)};}
export function gardenWeather(){return weather;}

export function morningMist(hour:number,rain:number){
  if(!Number.isFinite(hour))return 0;
  const h=((hour%24)+24)%24;
  // Low transitional dawn haze, strongest just after the sky begins to
  // brighten; dries out by nine. Rain's existing stronger fog takes precedence.
  return .42*smooth((h-4.8)/1.25)*(1-smooth((h-6.9)/2.1))*(1-clamp(rain));
}

export function impactRingFrame(phase:number,seed:number,maxRadius=.28){
  const t=fract(phase+seed*.173),ease=1-(1-t)**1.65;
  return {t,radius:.035+(maxRadius-.035)*ease,
    width:.008+.008*(1-t),alpha:.29*smooth(t/.12)*(1-t)**1.55};
}
export function splashFrame(phase:number,seed:number){
  const t=fract(phase+seed*.381),angle=seed*2.399963;
  const radius=.018+t*(.07+.06*fract(hash(seed+13)));
  return {x:Math.cos(angle)*radius,z:Math.sin(angle)*radius,
    y:.015+Math.sin(Math.PI*t)*(.06+.052*fract(hash(seed+53))),scale:.72*(1-t)+.15};
}
export function shoreAlpha(inset:number,phase:number,along:number){
  const t=clamp(inset),ripple=.72+.28*Math.sin(TAU*(along*3-phase));
  return Math.max(0,Math.sin(Math.PI*t)**2*(1-.70*t)*ripple*.22);
}

export function plantVariant(x:number,z:number) {
  // Independently hashed stable variation; placement RNG is untouched.
  const seed=Math.floor(x*97)+Math.floor(z*71),r=fract(hash(seed));
  return r<.33?{kind:"spreading",x:1.14,y:.90,z:1.09}
    :r<.66?{kind:"upright",x:.89,y:1.13,z:.93}:{kind:"rounded",x:1.02,y:1.02,z:1.03};
}
export function seasonalFlowerTint(month:number):[number,number,number] {
  // Small warm/cool civil-season tint, not bare winter or a relocation.
  const t=Number.isFinite(month)?month:0,cycle=Math.cos((t-3)/12*TAU);
  return [.97+.03*cycle,.96+.02*cycle,.96-.03*cycle];
}
export function windBend(x:number,z:number,epochSeconds:number,rain:number){
  const {x:wx,z:wz,gust}=gardenWind(epochSeconds,rain);
  const local=.68+.32*Math.sin(epochSeconds*1.1+x*.31+z*.23);
  return {x:wz*.064*local,z:-wx*.064*local,tip:.012*gust*local};
}
export function lotusPose(x:number,z:number,seconds:number,wind:number,index:number){
  const t=seconds*.89+index*2.399963;
  return {x:x+.009*Math.sin(t),z:z+.007*Math.cos(t*.89),
    y:.005*Math.sin(t*.67),rx:.035*Math.sin(t)*wind,rz:.045*Math.cos(t*.91)*wind};
}
export function butterflyPose(x:number,z:number,seconds:number,seed:number) {
  const angle=seconds*.73+seed*2.399963,wing=Math.sin(seconds*24+seed*2.1)*.70;
  return {x:x+.56*Math.sin(angle),z:z+.43*Math.cos(angle*.83),
    y:.56+.14*Math.sin(angle*1.8),yaw:angle+Math.PI/2,wing};
}
export type RunoffSource={x:number;y:number;z:number;phase:number};
export function runoffSources(left:number,right:number,roof:number,backEdge:number,mobile:boolean):RunoffSource[]{
  const count=mobile?9:18;
  return Array.from({length:count},(_,i)=>{
    const t=(i+.5)/count;
    return {x:left+(right-left)*t,y:roof,z:backEdge-.14,phase:fract(i*.61803398875)};
  });
}
export function runoffPose(source:RunoffSource,elapsedSeconds:number,rain:number){
  // Rain intensity modulates visibility/size, not the civil-time phase;
  // toggling the pump/weather can never teleport a falling drip.
  const t=fract(elapsedSeconds*.78+source.phase);
  // Acceleration under gravity, with slight lateral drift while falling.
  const wind=gardenWind(elapsedSeconds,rain),fall=(source.y-.05)*t*t;
  return {x:source.x+wind.x*t*.12,y:source.y-fall,z:source.z+wind.z*t*.12,scale:(.40+.70*t)*(.75+.25*clamp(rain))};
}
