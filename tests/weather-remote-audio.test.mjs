import test from "node:test";
import assert from "node:assert/strict";
import {RemoteFootsteps,remoteSurface,remotePoseJump,pickRemoteSteps} from "../src/party-footsteps.ts";
import {weatherAudio,thunderPhase,thunderDue} from "../src/weather-audio.ts";
import {cinemaWorld,LIFT} from "../src/rooms/mansion/basement.ts";
import {AUDITORIUM} from "../src/rooms/auditorium/layout.ts";
test("walking cadence follows distance and has bounded contact rate",()=>{
 const tracker=new RemoteFootsteps(),listener={x:18,y:1.6,z:21};
 let contacts=[];
 for(let i=0;i<120;i++){const t=i/60;const step=tracker.sample({x:18+t*1.8,y:0,z:21},0,listener,1/60,true);if(step)contacts.push({t,...step});}
 assert.ok(contacts.length>=4&&contacts.length<=6);
 for(let i=1;i<contacts.length;i++)assert.ok(contacts[i].t-contacts[i-1].t>=.22-1e-6);
 assert.equal(contacts[0].material,"tile");
 assert.ok(contacts.every(x=>x.gain<=.76));
 assert.equal(pickRemoteSteps(contacts).length,2);
 assert.equal(pickRemoteSteps(contacts,1).length,1);
});
test("teleport, stale, seating, distant and cross-floor movements are silent",()=>{
 const tracker=new RemoteFootsteps(),listener={x:18,y:1.6,z:21},p={x:18,y:0,z:21};
 assert.equal(tracker.sample(p,0,listener,.016,true),null);
 assert.equal(tracker.sample({...p,x:23},0,listener,.016,true),null);
 assert.ok(remotePoseJump(p,{...p,x:23}));
 for(let i=0;i<30;i++)assert.equal(tracker.sample({...p,x:23+i*.04},0,listener,.016,true),null);
 for(let i=0;i<60;i++)assert.equal(tracker.sample({...p,x:18+i*.04},0,listener,.016,false),null);
 for(let i=0;i<60;i++)assert.equal(tracker.sample({...p,y:6,x:18+i*.04},0,listener,.016,true),null);
 for(let i=0;i<60;i++)assert.equal(tracker.sample({...p,x:48+i*.04},0,listener,.016,true),null);
});
test("remote surfaces follow world position rather than local player's room",()=>{
 assert.equal(remoteSurface({x:LIFT.center,y:0,z:-4}),"steel");
 assert.equal(remoteSurface(cinemaWorld({x:AUDITORIUM.x,y:0,z:AUDITORIUM.z})),"rug");
 assert.equal(remoteSurface({x:18,y:0,z:21}),"tile");
 assert.equal(remoteSurface({x:50,y:0,z:34}),"grass");
 assert.equal(remoteSurface({x:18,y:0,z:60.5}),"gravel");
 for(const [x,z] of [[-11,52],[-11,68],[29,52],[6.9,52],[6.9,68],[29,68],[47,53]])assert.equal(remoteSurface({x,y:0,z}),"tile");
});
test("rain and wind are bounded, interior damped, underground silent",()=>{
 const wet=weatherAudio(1234,1,1,false),inside=weatherAudio(1234,1,0,false),dry=weatherAudio(1234,0,1,false);
 assert.equal(dry.rain,0);assert.ok(wet.rain>inside.rain&&wet.rainCutoff>inside.rainCutoff&&wet.thunderGain>inside.thunderGain);
 assert.deepEqual(weatherAudio(1234,1,1,true),{wind:0,rain:0,rainCutoff:390,thunderGain:0});
 assert.notEqual(weatherAudio(1234,0,1,false).wind,weatherAudio(1235,0,1,false).wind);
});
test("thunder optional, heavy-rain only, shared phase, no missed-event replay",()=>{
 const cycle=24,start=cycle*51;
 let onset=start;
 while(thunderPhase(onset).age<0)onset++;
 assert.equal(thunderDue(onset,-1,.95,false),null);
 assert.equal(thunderDue(onset,-1,.5,true),null);
 assert.equal(thunderDue(onset,-1,.95,true),cycle);
 assert.equal(thunderDue(onset+.1,cycle,.95,true),null);
 assert.equal(thunderDue(onset+1,-1,.95,true),null);
});
test("invalid or resumed frame intervals cannot accrue phantom steps",()=>{
 const tracker=new RemoteFootsteps(),listener={x:18,y:1.6,z:21};
 const p={x:18,y:0,z:21};
 tracker.sample(p,0,listener,1/60,true);
 for(const dt of [NaN,Infinity,-1,0,.5])assert.equal(tracker.sample({...p,x:p.x+3},0,listener,dt,true),null);
 for(let i=0;i<32;i++)assert.equal(tracker.sample({...p,x:p.x+i*.03},0,listener,1/60,true),null);
 assert.equal(tracker.sample({...p,x:Infinity},0,listener,1/60,true),null);
});
