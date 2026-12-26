import "../src/prefs";
import {AU} from "../src/audio";
import {setGardenWeather} from "../src/rooms/mansion/outdoor-model.ts";
import {weatherAudio,thunderPhase} from "../src/weather-audio.ts";
import {RemoteFootsteps} from "../src/party-footsteps.ts";

export async function checkWeatherAudio(){
 function check(x:unknown,message:string):asserts x{if(!x)throw Error(message);}
 const update=AU.env as unknown as (outside:number,dt:number,underground:boolean,targets:unknown[],zone:string)=>void;
 const state=()=>{const s=AU.environmentState();check(s,"Missing ambience state");return s;};
 const context=AU.init();check(context,"Web Audio context missing");
 await context.resume();check(context.state==="running","Audio context hasn't started");
 check(window.AV.thunder===0,"Thunder must be opt-in");
 AU.amb(true);
 const listener={x:18,y:1.6,z:30};
 AU.listen(listener.x,listener.y,listener.z,0,0);
 setGardenWeather(0,0);update(1,.2,false,[],"grounds");
 let env=state();
 check(!env.sources.some((s:{id:string})=>s.id==="estate-rain"),"Dry weather started rain loop");
 setGardenWeather(.94,.94);update(1,.2,false,[],"grounds");
 env=state();
 const outer=env.sources.find((s:{id:string})=>s.id==="estate-rain");
 check(outer&&outer.gain>0&&outer.cutoff>3000,"Outdoor rain source did not start");
 check(env.sources.filter((s:{id:string})=>s.id==="estate-rain").length===1,"Multiple rain loop sources");
 update(.1,.2,false,[],"greenhouse");
 const inner=state().sources.find((s:{id:string})=>s.id==="estate-rain");
 check(inner&&inner.gain<outer.gain&&inner.cutoff<outer.cutoff,"Rain not damped through glazing");
 update(0,.2,true,[],"auditorium");
 env=state();
 check(env.gardenGain===0&&env.sources.find((s:{id:string})=>s.id==="estate-rain")?.gain===0,"Rain/wind leak underground");
 // Verify real browser voice construction when opted in, and never when
 // disabled or when SFX are off while ambience is enabled.
 let voiceStarts=0;
 const original=context.createBufferSource.bind(context);
 context.createBufferSource=function(){const source=original(),start=source.start.bind(source);source.start=(...args:any[])=>{voiceStarts++;return start(...args);};return source;};
 const now=Date.now,cycle=Math.floor(now()/51000);
 let onset=cycle*51;while(thunderPhase(onset).age<0)onset++;
 try{
   Date.now=()=>onset*1000+20;
   window.AV.thunder=0;update(1,.2,false,[],"grounds");const without=voiceStarts;
   update(1,.2,false,[],"grounds");check(voiceStarts===without,"Opt-out produced thunder");
   window.AV.thunder=1;window.AV.sfx=0;update(1,.2,false,[],"grounds");
   check(voiceStarts===without+1,"Opt-in thunder failed to use ambience independently of SFX");
   update(1,.2,false,[],"grounds");check(voiceStarts===without+1,"Replayed same storm cycle");
 }finally{Date.now=now;}
 const tracker=new RemoteFootsteps();let contacts=0;
 window.AV.sfx=1;
 for(let i=0;i<120;i++){const p={x:18+i*.025,y:0,z:30};const step=tracker.sample(p,0,listener,1/60,true);if(step){contacts++;AU.step(step.material,step.position,step.gain);}}
 check(contacts>=3&&contacts<=5,"Remote cadence unexpected");
 check(voiceStarts>contacts*2,"Real remote step did not create procedural WebAudio voices");
 AU.amb(false);
 check(state().on===false,"Ambience disable failed");
 setGardenWeather(0,0);
 const rain=weatherAudio(onset,.94,1,false).rain;
 const result={running:context.state,contacts,voiceStarts,outerRain:outer.gain,innerRain:inner.gain,expectedRain:rain};
 await context.close();
 return result;
}
