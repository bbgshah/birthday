import test from "node:test";
import assert from "node:assert/strict";
import {directory,floorKey,localRoom,nextRoute,compassDirection,mapQuery} from "../src/house-map-model.ts";
import {normalizeMapPrefs,DEFAULT_MAP_PREF,TOUR_STOPS} from "../src/house-map-state.ts";
const base=[
 {id:"foyer",name:"Foyer",floor:"G",kind:"hub",bounds:{x1:4,x2:32,z1:-10,z2:20}},
 {id:"grounds",name:"Grounds",floor:"G",kind:"hub",bounds:{x1:-20,x2:57,z1:-38,z2:42}},
 {id:"westGames",name:"Billiards",floor:"G",kind:"indoor",bounds:{x1:4,x2:10.8,z1:-3,z2:11.7},entrance:{x:10.8,z:1.2}},
 {id:"kitchen",name:"Kitchen",floor:"G",kind:"indoor",bounds:{x1:4,x2:10.8,z1:-10,z2:-3},entrance:{x:7.4,z:-3}},
 {id:"auditorium",name:"Auditorium",floor:"B",kind:"hub",bounds:{x1:8,x2:28,z1:-2,z2:24}},
 {id:"L1",name:"Original bedroom",floor:"L1",kind:"indoor",entrance:{x:18,z:-10.28}},
];
const inspections={
 L2:{name:"Garden suite",floor:4.2,x1:4,x2:11.5,z1:-10,z2:-1,doorAxis:"x",door:8.6,doorAt:-1},
 greenhouse:{name:"Botanical greenhouse",floor:0,x1:45,x2:54,z1:-7,z2:3,entrance:{x:45,y:0,z:-2}},
 "speaker-gallery":{entrance:{x:8,y:-14,z:12}}
};
const rooms=directory(["L1","L2","greenhouse","future-extension","speaker-gallery"],id=>inspections[id],base,id=>id);
const p={lift:{x:18,z:-1.95},front:{x:18,z:20},veranda:{x:14,z:-10},west:{x:4,z:5.5},east:{x:32,z:5.5},legacyDoor:{x:18,z:-10.28},legacyLift:{x:18,z:-6.15},service:{x:8,z:12}};
const from=(zone,floor,x,z)=>({zone,floor,x,z});
const target=id=>rooms.find(r=>r.id===id);
test("directory uses native inspection, deduplicates and exposes future extensions without invented coordinates",()=>{
 assert.equal(rooms.filter(r=>r.id==="L1").length,1);
 assert.deepEqual(target("L2").entrance,{x:8.6,z:-1});
 assert.equal(target("L2").floor,"1");
 assert.equal(target("greenhouse").kind,"outdoor");assert.deepEqual(target("greenhouse").entrance,{x:45,z:-2});
 assert.equal(target("future-extension").bounds,undefined);assert.equal(target("future-extension").entrance,undefined);
 assert.equal(target("speaker-gallery").floor,"B");
});
test("map distinguishes legacy, lift/basement and upper levels; exact subroom within foyer",()=>{
 assert.equal(floorKey("L1",0),"L1");assert.equal(floorKey("auditorium",-.5),"B");assert.equal(floorKey("gallery",4.2),"1");
 assert.equal(localRoom(rooms,from("foyer",0,8,4)).id,"westGames");
 assert.equal(localRoom(rooms,from("foyer",0,18,8)).id,"foyer");
 assert.equal(localRoom(rooms,from("elevator",-7,18,-4)),undefined);
});
test("route uses interior exit, mansion portal, lift and gallery door instead of fictitious through-wall path",()=>{
 assert.equal(nextRoute(from("foyer",0,18,4),target("kitchen"),rooms,p).waypoint.id,"connector-room");
 assert.equal(nextRoute(from("foyer",0,8,4),target("kitchen"),rooms,p).waypoint.id,"inner-room-entry");
 assert.equal(nextRoute(from("foyer",0,8,4),target("greenhouse"),rooms,p).waypoint.id,"inner-door");
 assert.equal(nextRoute(from("foyer",0,18,4),target("greenhouse"),rooms,p).waypoint.id,"veranda");
 assert.equal(nextRoute(from("grounds",0,40,0),target("greenhouse"),rooms,p).waypoint.id,"entry");
 assert.equal(nextRoute(from("greenhouse",0,50,0),target("L2"),rooms,p).waypoint.id,"room-exit");
 assert.equal(nextRoute(from("grounds",0,40,0),target("L2"),rooms,p).waypoint.id,"front");
 assert.equal(nextRoute(from("foyer",0,18,4),target("L2"),rooms,p).waypoint.id,"lift");
 assert.equal(nextRoute(from("foyer",0,18,4),target("L1"),rooms,p).waypoint.id,"legacy-lift");
 assert.equal(nextRoute(from("auditorium",-14,18,4),target("speaker-gallery"),rooms,p).waypoint.id,"speaker-gallery-door");
 assert.equal(nextRoute(from("speaker-gallery",-14,8,12),target("L2"),rooms,p).waypoint.id,"gallery-exit");
 assert.equal(nextRoute(from("greenhouse",0,50,0),target("greenhouse"),rooms,p).arrived,true);
});
test("map compass, searchable floor and bounded tour preferences are local and robust",()=>{
 assert.equal(compassDirection({x:0,z:0},{x:0,z:-2}),"N");assert.equal(compassDirection({x:0,z:0},{x:2,z:2}),"SE");
 assert.equal(mapQuery("BOTANICAL G",target("greenhouse")),true);
 assert.deepEqual(normalizeMapPrefs({guidance:1,tour:"unknown"}),DEFAULT_MAP_PREF);
 assert.deepEqual(normalizeMapPrefs({target:"greenhouse",tour:"discovery",completed:["L2","L2","bad id",null]}).completed,["L2"]);
 assert.equal(new Set(TOUR_STOPS.map(s=>s.id)).size,TOUR_STOPS.length);
});
