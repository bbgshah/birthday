import {CHEF,CHEF_CAPTURE} from "./chef-layout.ts";
import {QUIET_CAPTURE} from "./quiet-garden-layout.ts";
import {LIFT_CABIN_CAPTURE,LIFT_CABIN_PROXY} from "./lift-reflection-model.ts";
import {ART,ART_CAPTURE} from "./art-layout.ts";
import {WORKSHOP,WORKSHOP_CAPTURE} from "./workshop-layout.ts";
import {RECEPTION,RECEPTION_CAPTURE} from "./reception-layout.ts";
import {SPA,SPA_CAPTURE} from "./spa-layout.ts";
import {CAMPUS_CAPTURE} from "./campus-layout.ts";
import {FITNESS,FITNESS_CAPTURE} from "./fitness-layout.ts";
import {TERRACE_CAPTURE} from "./terrace-layout.ts";
import {ARCADE,ARCADE_CAPTURE} from "./arcade-layout.ts";
import {SCREENING} from "./screening-layout.ts";
import {MUSIC} from "./music-layout.ts";
import {GREENHOUSE,GREENHOUSE_CAPTURE} from "./greenhouse-layout.ts";
import {KOI} from "./koi-layout.ts";
import {AUDITORIUM,CONTROL_HEIGHT,CONTROL_ROOMS,DECK_Y,TIER_Y} from "../auditorium/layout.ts";
import {cinemaWorld} from "./basement.ts";
import {SUITES,UPPER} from "./layout.ts";
import {CONSERVATORY} from "./conservatory-layout.ts";
import {WELLNESS} from "./wellness-layout.ts";
import {ATELIER} from "./atelier-layout.ts";
import {OBSERVATORY} from "./observatory-layout.ts";
import {CHESS} from "./chess-layout.ts";
import {LIBRARY} from "./library-layout.ts";
import type {ReflectionRoom} from "./reflection-probes.ts";
import {transformedReflectionBounds} from "./box-reflection-model.ts";
type V3=[number,number,number];
// One source for the bake camera and the runtime parallax proxy. The
// capture point need not be the centre of the room's proxy box.
const hall=cinemaWorld({x:AUDITORIUM.x+2,y:DECK_Y+1.6,z:AUDITORIUM.z});
const studioRoom=CONTROL_ROOMS[0],studio=cinemaWorld({x:(studioRoom.x1+studioRoom.x2)/2,y:TIER_Y+1.55,z:(studioRoom.z1+studioRoom.z2)/2});
const electricalRoom=CONTROL_ROOMS[1],electrical=cinemaWorld({x:(electricalRoom.x1+electricalRoom.x2)/2,y:TIER_Y+1.55,z:(electricalRoom.z1+electricalRoom.z2)/2});
const suite=(i:number):V3=>[(SUITES[i].x1+SUITES[i].x2)/2,UPPER+1.65,(SUITES[i].z1+SUITES[i].z2)/2];
export const REFLECTION_CAPTURE_POINTS:Record<ReflectionRoom,V3>={
 chef:[...CHEF_CAPTURE],
 quiet:[...QUIET_CAPTURE],
 "lift-cabin":LIFT_CABIN_CAPTURE,
 art:[...ART_CAPTURE],
 workshop:[...WORKSHOP_CAPTURE],
 reception:[...RECEPTION_CAPTURE],
 fitness:[...FITNESS_CAPTURE],
 terrace:[...TERRACE_CAPTURE],
 arcade:[...ARCADE_CAPTURE],
 screening:[-.92,1.62,SCREENING.z],
 estate:[18,1.65,2.1],upper:[18,5.85,2.1],cinema:[hall.x,hall.y,hall.z],studio:[studio.x,studio.y,studio.z],electrical:[electrical.x,electrical.y,electrical.z],
 garden:[18,1.65,35],conservatory:[CONSERVATORY.x,1.65,CONSERVATORY.z],wellness:[WELLNESS.x,1.65,WELLNESS.z],atelier:[ATELIER.x,1.65,ATELIER.z],library:[LIBRARY.x-2,1.65,LIBRARY.z],spa:[...SPA_CAPTURE],campus:[...CAMPUS_CAPTURE],greenhouse:[...GREENHOUSE_CAPTURE],chess:[CHESS.x-2.6,1.65,CHESS.z],music:[-15.8,1.65,-22.4],
 "suite-l2":suite(0),"suite-l3":suite(1),"suite-l4":suite(2),"suite-l5":suite(3),
 "west-ground":[8.2,1.65,9],"east-ground":[27.8,1.65,9],observatory:[OBSERVATORY.x,1.65,OBSERVATORY.z],koi:[KOI.x,1.65,KOI.z],
};
export type ReflectionProxy={min:V3;max:V3;capture:V3;strength:number};
function enclosed(room:ReflectionRoom,b:{x1:number;x2:number;z1:number;z2:number},y1:number,y2:number,strength=1):ReflectionProxy{
 return {min:[b.x1-.16,y1-.24,b.z1-.16],max:[b.x2+.16,y2+.12,b.z2+.16],capture:REFLECTION_CAPTURE_POINTS[room],strength};
}
function cinemaProxy(room:"cinema"|"studio"|"electrical",b:{x1:number;x2:number;z1:number;z2:number},y1:number,y2:number,strength:number):ReflectionProxy{
 const bounds=transformedReflectionBounds([b.x1-.12,y1-.12,b.z1-.12],[b.x2+.12,y2+.12,b.z2+.12],([x,y,z])=>{
  const world=cinemaWorld({x,y,z});return [world.x,world.y,world.z];
 });
 return {...bounds,capture:REFLECTION_CAPTURE_POINTS[room],strength};
}
const suiteKeys=["suite-l2","suite-l3","suite-l4","suite-l5"] as const;
const proxies:Partial<Record<ReflectionRoom,ReflectionProxy>>={
 chef:enclosed("chef",CHEF,0,CHEF.height,.94),
 "lift-cabin":LIFT_CABIN_PROXY,
 art:enclosed("art",ART,0,ART.height,.94),
 workshop:enclosed("workshop",WORKSHOP,0,WORKSHOP.height,.94),
 reception:enclosed("reception",RECEPTION,0,RECEPTION.height,.84),
 fitness:enclosed("fitness",FITNESS,0,FITNESS.height,.94),
 arcade:enclosed("arcade",ARCADE,0,ARCADE.height,.94),
 screening:enclosed("screening",SCREENING,0,SCREENING.height,.92),
 conservatory:enclosed("conservatory",CONSERVATORY,0,CONSERVATORY.ridge,.72),
 wellness:enclosed("wellness",WELLNESS,0,WELLNESS.height),
 atelier:enclosed("atelier",ATELIER,0,ATELIER.height),
 library:enclosed("library",LIBRARY,0,LIBRARY.height),
 spa:enclosed("spa",SPA,0,SPA.height,.90),
 greenhouse:enclosed("greenhouse",GREENHOUSE,0,GREENHOUSE.ridge,.74),
 chess:enclosed("chess",CHESS,0,CHESS.height),
 music:enclosed("music",MUSIC,0,MUSIC.height,.92),
 // The hall is wide and irregular, so correct its glossy reflection less
 // aggressively than the tightly enclosed studio observation room.
 cinema:cinemaProxy("cinema",AUDITORIUM,0,AUDITORIUM.height,.65),
 studio:cinemaProxy("studio",studioRoom,TIER_Y,TIER_Y+CONTROL_HEIGHT,.94),
 electrical:cinemaProxy("electrical",electricalRoom,TIER_Y,TIER_Y+CONTROL_HEIGHT,.94),
 ...Object.fromEntries(suiteKeys.map((key,i)=>[key,enclosed(key,SUITES[i],UPPER,8.69,.82)])),
};
// Open grounds, the central atrium, and broad wing captures have no
// reliable enclosure. Leave their directional cubemaps unchanged.
export function reflectionProxy(room:ReflectionRoom|undefined){return room?proxies[room]:undefined;}
