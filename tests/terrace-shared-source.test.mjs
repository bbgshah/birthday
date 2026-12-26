import test from "node:test";
import assert from "node:assert/strict";
import {terracePartySource,terraceAuthorityEpoch} from "../src/terrace-party-source.ts";
function fixture(){
 const video={error:null,seeking:false,readyState:3,videoWidth:640,videoHeight:360,currentTime:12.5,paused:false,
   play(){throw Error("transport invoked");},pause(){throw Error("transport invoked");},load(){throw Error("decoder opened");}};
 let state={video,stream:{},connection:{},generation:1,connected:true,active:true,transmitting:true,authoritative:true,picture:true};
 const source=terracePartySource(()=>state);
 return {video,source,set(p){state={...state,...p};}};
}
test("Opt-in provider denies non-authoritative, stopped, disconnected, audio-only or private sources",()=>{
 for(const key of ["connected","active","transmitting","authoritative","picture"]){
  const f=fixture();f.set({[key]:false});assert.equal(f.source(),undefined,key);
 }
 for(const key of ["stream","video","connection"]){const f=fixture();f.set({[key]:undefined});assert.equal(f.source(),undefined,key);}
});
test("Picture capability exposes no video source or transport, stable only for same authority",()=>{
 const f=fixture(),p=f.source();
 assert.ok(p);assert.deepEqual(Object.keys(p).sort(),["copy","read","token"]);
 assert.deepEqual(p.read(),{width:640,height:360,time:12.5,paused:false});
 assert.equal(f.source().token,p.token);
 const draws=[];assert.equal(p.copy({drawImage:(...v)=>draws.push(v)},0,0,320,180),true);
 assert.deepEqual(draws,[[f.video,0,0,320,180]]);
 f.video.currentTime=13;f.video.paused=true;assert.equal(p.read().paused,true);
 f.set({generation:2});assert.notEqual(f.source().token,p.token);assert.equal(p.read(),undefined);
 assert.equal(p.copy({drawImage(){throw Error("old frame copied");}},0,0,320,180),false);
});
test("Session/source replacement and revocation invalidate old capabilities; buffering never copies frames",()=>{
 const f=fixture(),p=f.source();f.set({stream:{}});const q=f.source();assert.notEqual(q.token,p.token);assert.equal(p.read(),undefined);
 f.video.seeking=true;assert.equal(q.read(),undefined);assert.equal(q.copy({drawImage(){throw Error("bad frame");}},0,0,1,1),false);
 f.video.seeking=false;f.video.error={code:2};assert.equal(q.read(),undefined);
 f.video.error=null;f.set({authoritative:false});assert.equal(q.read(),undefined);assert.equal(f.source(),undefined);
 f.set({authoritative:true});assert.notEqual(f.source().token,q.token);
});

test("Authority epoch invalidates same-title stop/restart between render ticks, not ordinary pauses/seeks",()=>{
 const e=terraceAuthorityEpoch();e.observe("movie");const first=e.epoch;e.observe("movie");assert.equal(e.epoch,first);
 e.observe(undefined);e.observe("movie");assert.equal(e.epoch,first+2);e.invalidate();assert.equal(e.epoch,first+3);
});
