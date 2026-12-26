import test from "node:test";
import assert from "node:assert/strict";
import {audioVolume,equalPowerMix,octaveMix,doorwayAperture,speakerOutputChannels,roomAcousticProfile,footstepProfile,groundFootstep} from "../src/audio-model.ts";
import {hallListeningProfile} from "../src/rooms/auditorium/studio/listening-zone.ts";
import {AUDITORIUM,CONTROL_ROOMS,TIER_Y,controlDoorZ} from "../src/rooms/auditorium/layout.ts";
import {access} from "../src/rooms/auditorium/service-route.ts";
import {audioLatencyReport,audiblePlanes,safeSignal,fallbackProgress,nativeSignalHold,calibrationGain,mediaDecodeMessage} from "../src/rooms/auditorium/studio/audio-reliability.ts";
import {roomImpulse,shortRoomImpulse,ROOM_RT60,ROOM_SHORT_RT60} from "../src/rooms/auditorium/studio/hall-room.ts";
import {DiscreteMixer,safeSample} from "../src/rooms/auditorium/studio/discrete.ts";
import {BANKS,BANK_WIDTH,CHANNEL_COUNT} from "../src/rooms/auditorium/studio/channels.ts";
test("equal-power portal blending preserves calibration, rolls distance off and opens cutoff in octaves",()=>{
 assert.equal(equalPowerMix(0,1,.5),Math.sqrt(.5));assert.equal(equalPowerMix(.4,.4,.5),.4);
 assert.equal(octaveMix(1000,4000,.5),2000);assert.equal(doorwayAperture(1,0),1);
 assert.equal(doorwayAperture(1,7),0);assert.equal(doorwayAperture(.5,0),.5);
 const hall=hallListeningProfile("hall",{x:AUDITORIUM.x,y:1.6,z:AUDITORIUM.z},0);assert.equal(hall.gain,1);assert.equal(hall.sub,1);
 const near=hallListeningProfile("hall",{x:AUDITORIUM.x,y:1.6,z:AUDITORIUM.z1+.3},0);
 assert.ok(near.shortMix>hall.shortMix&&near.wetCutoff<hall.wetCutoff);
 const door={x:access,y:1.6,z:AUDITORIUM.z1};
 const closed=hallListeningProfile("gallery",door,0),open=hallListeningProfile("gallery",door,1);
 assert.equal(closed.gain,.5);assert.ok(open.gain>closed.gain&&open.cutoff>closed.cutoff);
 assert.equal(hallListeningProfile("gallery",{...door,x:door.x+10},1).gain,closed.gain);
 const r=CONTROL_ROOMS[0],studio={x:r.doorX,y:TIER_Y+1.6,z:controlDoorZ(r)};
 assert.equal(hallListeningProfile("studio",studio,0).gain,.4);
 assert.ok(hallListeningProfile("studio",studio,1).gain>.6);
 assert.ok(hallListeningProfile("lift",door,1).cutoff>hallListeningProfile("lift",door,0).cutoff);
 assert.ok(roomAcousticProfile("elevator",0,true).wet>roomAcousticProfile("auditorium",0,true).wet);
 assert.ok(roomAcousticProfile("grounds",1,false).wet<roomAcousticProfile("foyer",0,false).wet);
});
test("route negotiation follows hardware and headphone preference without changing 42 virtual channels",()=>{
 assert.equal(CHANNEL_COUNT,42);
 for(const max of [2,4])assert.equal(speakerOutputChannels(max,"7.1","atmos",false),2);
 assert.equal(speakerOutputChannels(6,"7.1","atmos",false),6);
 assert.equal(speakerOutputChannels(8,"auto","atmos",false),8);
 assert.equal(speakerOutputChannels(8,"auto","dd",false),6);
 assert.equal(speakerOutputChannels(8,"auto","stereo",false),2);
 assert.equal(speakerOutputChannels(8,"7.1","atmos",true),2);
 assert.equal(audioVolume("45"),.45);assert.equal(audioVolume("bad"),1);assert.equal(audioVolume(1000),1);assert.equal(audioVolume(-1),0);
});
test("footsteps differentiate actual outdoor turf, gravel and stone with bounded subtle variation",()=>{
 assert.equal(groundFootstep(18,21),"tile");assert.equal(groundFootstep(18,41),"gravel");assert.equal(groundFootstep(2,32),"grass");
 for(const kind of ["rug","wood","tile","gravel","grass","steel"]){
  const a=footstepProfile(kind,0),b=footstepProfile(kind,.5),c=footstepProfile(kind,1);
  assert.ok(a.gain<b.gain&&b.gain<c.gain);
  assert.ok(c.gain/b.gain<1.1&&a.gain/b.gain>.9);
 }
 assert.ok(footstepProfile("steel",.5).ring>footstepProfile("wood",.5).ring);
});
test("diagnostics, decode errors, test levels, native hold and quiet sample protection stay bounded",()=>{
 assert.deepEqual(audioLatencyReport(48000,.008,.020),{rate:48000,baseMs:8,outputMs:20,quantumMs:128000/48000});
 assert.equal(audioLatencyReport(48000).outputMs,undefined);
 assert.equal(safeSignal(1e-30),0);assert.equal(safeSignal(NaN),0);assert.equal(safeSignal(-.2),-.2);
 assert.equal(audiblePlanes([Float32Array.of(0,NaN,1e-30)]),false);
 assert.equal(audiblePlanes([Float32Array.of(.2),Float32Array.of(.1),Float32Array.of(0)],2),false);
 assert.equal(audiblePlanes([Float32Array.of(0),Float32Array.of(0),Float32Array.of(.1)],2),true);
 assert.equal(nativeSignalHold(0,128,48000,true),96000);
 assert.equal(nativeSignalHold(96000,128,48000,false),95872);
 assert.equal(nativeSignalHold(128,128,48000,false),0);
 assert.equal(calibrationGain(.015),.015);assert.equal(calibrationGain(10),.08);
 assert.equal(fallbackProgress(0),0);assert.equal(fallbackProgress(750),1);
 assert.match(mediaDecodeMessage(4,"audio"),/not supported/);
 assert.match(mediaDecodeMessage(2,"video",true),/network/);
});
test("sample-exact independent polarity and click-free gain steps across all 42 channels",()=>{
 const mixer=new DiscreteMixer(48000);
 const make=()=>Array.from({length:BANKS},()=>Array.from({length:BANK_WIDTH},()=>new Float32Array(128)));
 const input=make(),out=make();
 for(let i=0;i<CHANNEL_COUNT;i++){
  const plane=input[Math.floor(i/BANK_WIDTH)][i%BANK_WIDTH];plane[i]=.25;plane[i+CHANNEL_COUNT]=-.25;
 }
 mixer.render(input,out);assert.deepEqual(out,input);
 const bank=input[0][0];bank.fill(.2);mixer.render(input,out);
 mixer.setGain(0,0);mixer.render(input,out);
 assert.ok(out[0][0][0]>.19&&out[0][0][127]<.14);
 for(let block=0;block<40;block++)mixer.render(input,out);
 assert.ok(out[0][0].every(x=>x===0));
 mixer.setGain(0,1);mixer.render(input,out);assert.ok(out[0][0][0]<.003&&out[0][0][127]>.05);
 assert.equal(safeSample(1e-30),0);
});

test("short absorptive tail uses a distinct deterministic RT60 and naturally quieter late energy",()=>{
 const rate=48000,long=roomImpulse(rate),short=shortRoomImpulse(rate);
 assert.ok(ROOM_SHORT_RT60<ROOM_RT60&&short[0].length<long[0].length);
 assert.deepEqual(short,shortRoomImpulse(rate));
 assert.notDeepEqual(short[0],long[0].subarray(0,short[0].length));
 const energy=(d,from,to)=>d.subarray(from,to).reduce((sum,v)=>sum+v*v,0);
 const early=2400,late=9600;
 for(let ch=0;ch<2;ch++)assert.ok(energy(short[ch],late,late+1000)/energy(short[ch],early,early+1000)<energy(long[ch],late,late+1000)/energy(long[ch],early,early+1000));
});
