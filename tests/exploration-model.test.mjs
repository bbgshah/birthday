import test from "node:test";
import assert from "node:assert/strict";
import {DEFAULT_EXPLORATION,normalizeExploration,normalizeView,insertView,viewKey,viewMatch,canonicalYaw,AV_DEMO,photoBookmarkRoom} from "../src/exploration-model.ts";
const view={kind:"photo",room:"foyer",x:18,y:1.6,z:10,floor:0,yaw:.2,pitch:-.14,fov:67};
test("Exploration defaults are clean and only valid native IDs and finite game coordinates are persisted",()=>{
 assert.deepEqual(normalizeExploration(null),DEFAULT_EXPLORATION);
 const state=normalizeExploration({favoriteRooms:["foyer","foyer","elevator","/private/user"],discovered:["greenhouse","<script>"],target:"unknown",demo:90,views:[{id:"bad",...view,x:NaN},{id:"badseat",...view,kind:"seat",seat:"private/name"}]});
 assert.deepEqual(state,{...DEFAULT_EXPLORATION,favoriteRooms:["foyer"],discovered:["greenhouse"]});
 assert.equal(normalizeView({id:"bad",...view,y:Infinity}),null);
});
test("Local composition references deduplicate and cap storage",()=>{
 let p=insertView(DEFAULT_EXPLORATION,view);assert.equal(p.views.length,1);
 p=insertView(p,view);assert.equal(p.views.length,1);
 for(let i=0;i<35;i++)p=insertView(p,{...view,x:i});assert.equal(p.views.length,24);
 assert.equal(normalizeExploration({...p,target:"missing"}).target,"");
 assert.match(viewKey(view),/^photo-foyer-/);
});
test("Native seat requires actual seat key and completion never teleports or confuses adjacent seats",()=>{
 assert.equal(insertView(DEFAULT_EXPLORATION,{...view,kind:"seat"}).views.length,0);
 const v=insertView(DEFAULT_EXPLORATION,{...view,kind:"seat",seat:"1800:160:1000"}).views[0];
 assert.equal(viewMatch(v,{...view,seat:"1801:160:1000"}).arrived,false);
 assert.equal(viewMatch(v,{...view,seat:v.seat}).arrived,true);assert.equal(viewMatch(v,{...view,floor:4.2,seat:v.seat}).arrived,false);
});
test("Photo pose matching respects location, height, orientation and lens; yaw wraps",()=>{
 const v=insertView(DEFAULT_EXPLORATION,view).views[0];
 assert.equal(viewMatch(v,view).arrived,true);assert.equal(viewMatch(v,{...view,x:23}).arrived,false);assert.equal(viewMatch(v,{...view,pitch:.3}).arrived,false);assert.equal(viewMatch(v,{...view,yaw:.2+Math.PI*2}).arrived,true);assert(Math.abs(canonicalYaw(Math.PI*2))<1e-8);
 assert.equal(viewMatch(v,{...view,fov:90}).arrived,false);
 assert.equal(AV_DEMO.length,4);assert(AV_DEMO.every(s=>s.id&&s.detail));
});
test("Narrow telephoto compositions can be saved without a teleport",()=>{
 const narrow={...view,fov:12.4};
 const state=insertView(DEFAULT_EXPLORATION,narrow);
 assert.equal(state.views[0].fov,12.4);
 assert.equal(viewMatch(state.views[0],narrow).arrived,true);
 assert.equal(viewMatch(state.views[0],{...narrow,fov:67}).arrived,false);
});

test("Photo bookmark uses the composition’s actual fine room rather than the unchanged player room",()=>{
 const rooms=[
  {id:"foyer",floor:"G",kind:"hub",bounds:{x1:4,x2:32,z1:-10,z2:20}},
  {id:"westGames",floor:"G",kind:"indoor",bounds:{x1:4,x2:10.8,z1:-3,z2:11.7}},
  {id:"kitchen",floor:"G",kind:"indoor",bounds:{x1:4,x2:10.8,z1:-10,z2:-3}},
  {id:"campus",floor:"G",kind:"hub",bounds:{x1:-21,x2:57,z1:42,z2:78}},
  {id:"art",floor:"G",kind:"outdoor",bounds:{x1:0,x2:13.8,z1:62.5,z2:74.5}}
 ];
 // Door between kitchen and games room; both are broad raw foyer zone.
 assert.equal(photoBookmarkRoom(rooms,"foyer",0,{x:7.4,z:-3.6},"westGames"),"kitchen");
 assert.equal(photoBookmarkRoom(rooms,"foyer",0,{x:7.4,z:-2.4},"kitchen"),"westGames");
 assert.equal(photoBookmarkRoom(rooms,"art",0,{x:7,z:64},"art"),"art");
 assert.equal(photoBookmarkRoom(rooms,"campus",0,{x:18,z:61},"campus"),"campus");
 assert.equal(photoBookmarkRoom(rooms,null,0,{x:18,z:61},"campus"),"campus");
});
