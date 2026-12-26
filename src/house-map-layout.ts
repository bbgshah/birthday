import {MANSION_ENTRY} from "./nyc/site.ts";
// Import the same layout constants used for player collision and geometry.
import {CORE,GROUNDS,UPPER,FRONT,BALCONY,SUITES} from "./rooms/mansion/layout";
import {LIFT,BASEMENT_Y,cinemaWorld} from "./rooms/mansion/basement";
import {AUDITORIUM,AUDITORIUM_DOOR,CONTROL_ROOMS,TIER_Y,controlDoorZ} from "./rooms/auditorium/layout";
import {ORIGINAL_DOOR,ORIGINAL_ROOM,ORIGINAL_BALCONY,ORIGINAL_LANDING,BALCONY_PASSAGE} from "./rooms/mansion/legacy-room/layout";
import type {MapRoom,MapPortals,Bounds,Floor,RoomInspection} from "./house-map-model.ts";

const door=(id:string,name:string,bounds:Bounds,x:number,z:number):MapRoom=>({id,name,kind:"indoor",floor:"G",bounds,entrance:{x,z}});
const worldBounds=(b:Bounds):Bounds=>{
 const a=cinemaWorld({x:b.x1,z:b.z1,y:0}),d=cinemaWorld({x:b.x2,z:b.z2,y:0});
 return {x1:Math.min(a.x,d.x),x2:Math.max(a.x,d.x),z1:Math.min(a.z,d.z),z2:Math.max(a.z,d.z)};
};
export function mapPortals(service?:RoomInspection):MapPortals{
 return {lift:{x:LIFT.center,z:LIFT.z2+.55},
 front:{x:FRONT.x,z:FRONT.z},veranda:{x:14,z:CORE.z1},
 west:{x:CORE.x1,z:5.5},east:{x:CORE.x2,z:5.5},
 legacyDoor:{x:ORIGINAL_DOOR.x,z:ORIGINAL_DOOR.z},legacyLift:{x:LIFT.center,z:LIFT.z1},
 service:service?.entrance};
}
export const mapBaseRooms:MapRoom[]=[
 {id:"grounds",name:"Manhattan parcel",floor:"G",bounds:GROUNDS,kind:"hub",entrance:MANSION_ENTRY},
 {id:"city-exit",name:"Manhattan street access",floor:"G",kind:"outdoor",bounds:{x1:MANSION_ENTRY.x-1.2,x2:MANSION_ENTRY.x+1.2,z1:MANSION_ENTRY.z-1,z2:MANSION_ENTRY.z+2.5},entrance:MANSION_ENTRY},
 {id:"foyer",name:"Main foyer",floor:"G",bounds:CORE,kind:"hub",entrance:{x:FRONT.x,z:FRONT.z}},
 // Same partitioning and doorway positions as the native mansion builder.
 door("kitchen","Kitchen & dining",{x1:CORE.x1,x2:10.8,z1:CORE.z1,z2:-3},7.4,-3),
 door("bath","Bathroom",{x1:25.2,x2:CORE.x2,z1:CORE.z1,z2:-3},28.6,-3),
 door("westGames","Billiards",{x1:CORE.x1,x2:10.8,z1:-3,z2:11.7},10.8,1.2),
 door("eastGames","Table tennis",{x1:25.2,x2:CORE.x2,z1:-3,z2:11.7},25.2,1.2),
 door("westLounge","West lounge",{x1:CORE.x1,x2:10.8,z1:11.7,z2:CORE.z2},10.8,16.6),
 door("eastLounge","East lounge",{x1:25.2,x2:CORE.x2,z1:11.7,z2:CORE.z2},25.2,16.6),
 {id:"gallery",name:"Upper gallery",floor:"1",bounds:CORE,kind:"hub"},
 {id:"balcony",name:"Upper balcony",floor:"1",bounds:BALCONY,kind:"indoor",entrance:{x:FRONT.x,z:CORE.z2}},
 {id:"auditorium",name:"Auditorium",floor:"B",bounds:worldBounds(AUDITORIUM),kind:"hub",entrance:cinemaWorld({x:AUDITORIUM_DOOR.x,y:0,z:AUDITORIUM_DOOR.z})},
 ...CONTROL_ROOMS.map((r,i):MapRoom=>({id:r.id,name:i===0?"AV control room":"Electrical control room",floor:"B",level:BASEMENT_Y+TIER_Y,bounds:worldBounds(r),kind:"service",entrance:cinemaWorld({x:r.doorX,y:TIER_Y,z:controlDoorZ(r)})})),
 {id:"archive",name:"L1 rear landing",floor:"L1",bounds:ORIGINAL_LANDING,kind:"hub"},
 {id:"L1",name:"Original bedroom",floor:"L1",bounds:ORIGINAL_ROOM,kind:"indoor",entrance:{x:ORIGINAL_DOOR.x,z:ORIGINAL_DOOR.z}},
 {id:"L1-balcony",name:"Birthday balcony",floor:"L1",bounds:ORIGINAL_BALCONY,kind:"indoor",entrance:{x:ORIGINAL_ROOM.x2,z:BALCONY_PASSAGE.z}}
];
export const mapLiftBounds=LIFT;
export const mapFloorLevels:Record<Floor,number>={G:0,"1":UPPER,B:BASEMENT_Y,L1:0};
export const mapFallbackBounds:Record<Floor,Bounds>={G:GROUNDS,"1":{...CORE,z2:BALCONY.z2},B:worldBounds({x1:AUDITORIUM.x1-6,x2:AUDITORIUM.x2+10,z1:AUDITORIUM.z1-8,z2:AUDITORIUM.z2+8}),L1:{x1:ORIGINAL_ROOM.x1,x2:ORIGINAL_BALCONY.x2,z1:ORIGINAL_ROOM.z1,z2:LIFT.z2}};
// Ensure the map always knows suite entrance metadata even before the
// authoritative registry has initialized; future registered annexes are
// still supplied at runtime by Room.rooms.inspect.
export const mapKnownSuites=SUITES;
