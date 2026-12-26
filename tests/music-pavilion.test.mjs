import test from "node:test";
import assert from "node:assert/strict";
import {MUSIC,MUSIC_ENTRY,MUSIC_PATHS,MUSIC_BOOTH_Z,MUSIC_REHEARSAL_Z,MUSIC_INNER_DOOR,MUSIC_LIGHTS,musicOuterWalls,musicRoomAt,musicBakeOccluders} from "../src/rooms/mansion/music-layout.ts";
import {KOI,KOI_PATH} from "../src/rooms/mansion/koi-layout.ts";
import {OBSERVATORY} from "../src/rooms/mansion/observatory-layout.ts";
import {CONSERVATORY} from "../src/rooms/mansion/conservatory-layout.ts";
import {CORE_BOUNDS} from "../src/rooms/mansion/core-bounds.ts";
import {NoteRecorder,encodeMusicWav,frequency,SESSION_SECONDS,SESSION_NOTES} from "../src/rooms/mansion/music-instrument.ts";
const overlaps=(a,b)=>a.x1<b.x2&&a.x2>b.x1&&a.z1<b.z2&&a.z2>b.z1;
const bounds=p=>({x1:p.x-p.width/2,x2:p.x+p.width/2,z1:p.z-p.depth/2,z2:p.z+p.depth/2});
test("detached music pavilion stays clear of existing and reserved plots, tree avenues and garden approaches",()=>{
 const reserved=[{x1:36.8,x2:48.8,z1:13.3,z2:19.15},{x1:3.6,x2:13.8,z1:-31.2,z2:-22.8},{x1:-3.55,x2:3.05,z1:14.05,z2:19.10}];
 assert.ok([KOI,OBSERVATORY,CONSERVATORY,CORE_BOUNDS,...reserved].every(r=>!overlaps(MUSIC,r)));
 assert.ok(MUSIC.x1>-21&&MUSIC.z1>=-29.5);
 // The authored rear tree row is z<=-33.7, and eastern avenue is x>=38.
 assert.ok(MUSIC.z1-(-33.7)>4.1&&MUSIC.x2<38);
 for(const p of MUSIC_PATHS){const b=bounds(p);assert.ok(!overlaps(b,KOI)&&!overlaps(b,OBSERVATORY));assert.ok(Math.min(p.width,p.depth)>1.6);}
 assert.ok(overlaps(bounds(MUSIC_PATHS[0]),bounds(MUSIC_PATHS[1])));
 assert.ok(overlaps(bounds(MUSIC_PATHS[1]),bounds(KOI_PATH)));
});
test("the physical entrance, booth and rehearsal partition openings stay usable and baked spot positions are interior",()=>{
 const east=musicOuterWalls().filter(w=>w.axis==="z"&&w.at===MUSIC_ENTRY.x);
 assert.equal(east.length,2);assert.equal(east[1].from-east[0].to,MUSIC_ENTRY.width);
 assert.ok(MUSIC_INNER_DOOR.width>2*.28+.7);
 assert.equal(musicRoomAt(MUSIC.x,MUSIC_BOOTH_Z-.5),"booth");
 assert.equal(musicRoomAt(MUSIC.x,MUSIC_REHEARSAL_Z-.5),"control");
 assert.equal(musicRoomAt(MUSIC.x,MUSIC_REHEARSAL_Z+.5),"rehearsal");
 assert.equal(musicRoomAt(MUSIC.x2+1,MUSIC.z),null);
 assert.equal(MUSIC_LIGHTS.length,6);
 for(const p of MUSIC_LIGHTS){assert.ok(musicRoomAt(p.x,p.z));assert.ok(p.y<MUSIC.height);}
 const occluders=musicBakeOccluders();assert.ok(occluders.length>=15);
 for(const b of occluders)assert.ok(b.max.every((n,i)=>n>b.min[i]));
});
test("original note recorder captures only performed notes, tracks release, and bounds a local session",()=>{
 const r=new NoteRecorder();assert.equal(r.count,0);r.start(10);
 r.press("first",60,.7,"felt",10.1);r.press("first",61,.8,"mallet",10.11); // repeat ignored
 r.press("second",64,.5,"synth",10.2);
 r.release("first",10.6);r.stop(11);
 const notes=r.take();assert.equal(notes.length,2);assert.equal(notes[0].note,60);assert.equal(notes[1].note,64);
 assert.ok(Math.abs(notes[0].at-.1)<1e-6);assert.ok(Math.abs(notes[0].duration-.5)<1e-6);
 assert.ok(Math.abs(notes[1].duration-.8)<1e-6);
 r.start(0);for(let i=0;i<SESSION_NOTES+5;i++){r.press("k"+i,60,.5,"felt",.1);r.release("k"+i,.2);}
 assert.equal(r.count,SESSION_NOTES);r.press("late",60,1,"felt",SESSION_SECONDS+1);r.stop(SESSION_SECONDS+2);assert.equal(r.count,SESSION_NOTES);
 r.clear();assert.equal(r.count,0);assert.equal(frequency(69),440);
});
test("WAV export is bounded stereo PCM16 with preserved polarity and safe finite samples",()=>{
 const data=encodeMusicWav([Float32Array.of(.5,-.5,NaN),Float32Array.of(-.5,.5,5)],44100);
 const v=new DataView(data),t=(offset,n)=>String.fromCharCode(...new Uint8Array(data,offset,n));
 assert.equal(t(0,4),"RIFF");assert.equal(t(8,4),"WAVE");assert.equal(t(36,4),"data");assert.equal(v.getUint16(20,true),1);
 assert.equal(v.getUint16(22,true),2);assert.equal(v.getUint32(24,true),44100);assert.equal(v.getUint32(40,true),12);
 assert.ok(v.getInt16(44,true)>16000&&v.getInt16(46,true)<-16000);assert.equal(v.getInt16(52,true),0);
 assert.ok(v.getInt16(54,true)>30000&&v.getInt16(54,true)<32767);
});
