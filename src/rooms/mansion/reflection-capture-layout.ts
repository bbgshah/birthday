import {KOI} from "./koi-layout.ts";
import {AUDITORIUM,CONTROL_ROOMS,DECK_Y,TIER_Y} from "../auditorium/layout";
import {cinemaWorld} from "./basement";
import {SUITES,UPPER} from "./layout";
import {CONSERVATORY} from "./conservatory-layout.ts";
import {WELLNESS} from "./wellness-layout.ts";
import {ATELIER} from "./atelier-layout.ts";
import {OBSERVATORY} from "./observatory-layout.ts";
import {LIBRARY} from "./library-layout.ts";
import type {ReflectionRoom} from "./reflection-probes.ts";
type V3=[number,number,number];
// One source for the bake camera and the runtime parallax proxy. The
// capture point need not be the centre of the room's proxy box.
const hall=cinemaWorld({x:AUDITORIUM.x+2,y:DECK_Y+1.6,z:AUDITORIUM.z});
const studioRoom=CONTROL_ROOMS[0],studio=cinemaWorld({x:(studioRoom.x1+studioRoom.x2)/2,y:TIER_Y+1.55,z:(studioRoom.z1+studioRoom.z2)/2});
const suite=(i:number):V3=>[(SUITES[i].x1+SUITES[i].x2)/2,UPPER+1.65,(SUITES[i].z1+SUITES[i].z2)/2];
export const REFLECTION_CAPTURE_POINTS:Record<ReflectionRoom,V3>={
 estate:[18,1.65,2.1],upper:[18,5.85,2.1],cinema:[hall.x,hall.y,hall.z],studio:[studio.x,studio.y,studio.z],
 garden:[18,1.65,35],conservatory:[CONSERVATORY.x,1.65,CONSERVATORY.z],wellness:[WELLNESS.x,1.65,WELLNESS.z],atelier:[ATELIER.x,1.65,ATELIER.z],library:[LIBRARY.x-2,1.65,LIBRARY.z],
 "suite-l2":suite(0),"suite-l3":suite(1),"suite-l4":suite(2),"suite-l5":suite(3),
 "west-ground":[8.2,1.65,9],"east-ground":[27.8,1.65,9],observatory:[OBSERVATORY.x,1.65,OBSERVATORY.z],koi:[KOI.x,1.65,KOI.z],
};
export type ReflectionProxy={min:V3;max:V3;capture:V3;strength:number};
function enclosed(room:ReflectionRoom,b:{x1:number;x2:number;z1:number;z2:number},y1:number,y2:number,strength=1):ReflectionProxy{
 return {min:[b.x1-.16,y1-.24,b.z1-.16],max:[b.x2+.16,y2+.12,b.z2+.16],capture:REFLECTION_CAPTURE_POINTS[room],strength};
}
const suiteKeys=["suite-l2","suite-l3","suite-l4","suite-l5"] as const;
const proxies:Partial<Record<ReflectionRoom,ReflectionProxy>>={
 conservatory:enclosed("conservatory",CONSERVATORY,0,CONSERVATORY.ridge,.72),
 wellness:enclosed("wellness",WELLNESS,0,WELLNESS.height),
 atelier:enclosed("atelier",ATELIER,0,ATELIER.height),
 library:enclosed("library",LIBRARY,0,LIBRARY.height),
 ...Object.fromEntries(suiteKeys.map((key,i)=>[key,enclosed(key,SUITES[i],UPPER,8.69,.82)])),
};
// Open grounds, the central atrium, and broad wing captures have no
// reliable enclosure. Leave their directional cubemaps unchanged.
export function reflectionProxy(room:ReflectionRoom|undefined){return room?proxies[room]:undefined;}
