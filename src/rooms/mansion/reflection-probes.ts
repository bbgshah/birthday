import {CHEF} from "./chef-layout.ts";
import {QUIET} from "./quiet-garden-layout.ts";
import {CONTROL_ROOMS,TIER_Y,CONTROL_HEIGHT,type Point} from "../auditorium/layout.ts";
import {ART} from "./art-layout.ts";
import {WORKSHOP} from "./workshop-layout.ts";
import {RECEPTION} from "./reception-layout.ts";
import {SPA} from "./spa-layout.ts";
import {FITNESS} from "./fitness-layout.ts";
import {TERRACE} from "./terrace-layout.ts";
import {ARCADE} from "./arcade-layout.ts";
import {SCREENING} from "./screening-layout.ts";
import {MUSIC} from "./music-layout.ts";
import {GREENHOUSE} from "./greenhouse-layout.ts";
import {CHESS} from "./chess-layout.ts";
import { CONSERVATORY } from "./conservatory-layout.ts";
import { WELLNESS } from "./wellness-layout.ts";
import { ATELIER } from "./atelier-layout.ts";
import {LIBRARY} from "./library-layout.ts";

export const REFLECTION_ROOMS = ["estate","upper","cinema","studio","garden","conservatory","wellness","atelier","library","spa","campus","greenhouse","chess","music","screening","arcade","fitness","reception","art","workshop","terrace","quiet","electrical","lift-cabin","chef"] as const;
export type CompactReflectionRoom = typeof REFLECTION_ROOMS[number];
export const DETAILED_REFLECTION_ROOMS = ["suite-l2","suite-l3","suite-l4","suite-l5","west-ground","east-ground","observatory","koi"] as const;
export type DetailedReflectionRoom = typeof DETAILED_REFLECTION_ROOMS[number];
export type ReflectionRoom = CompactReflectionRoom | DetailedReflectionRoom;
// Match actual per-room bake fixture tags, never another pavilion's sources.
export function reflectionFixtureForRow(room:ReflectionRoom,userData:Record<string,unknown>){return Object.hasOwn(userData,room)&&userData[room]===true;}
export type BasementReflection="cinema"|"studio"|"electrical";
/** Control rooms own their actual capture independently of the viewer.
 * This selection only drives the bounded HD request; a small threshold
 * hold prevents open doorway movement from cancelling a useful decode. */
export function chooseBasementProbe(previous:BasementReflection,p:Point):BasementReflection{
 if(![p.x,p.y,p.z].every(Number.isFinite)||p.y<TIER_Y-.10||p.y>TIER_Y+CONTROL_HEIGHT+.10)return "cinema";
 const has=(i:number,padding=0)=>{
  const r=CONTROL_ROOMS[i];return p.x>=r.x1-padding&&p.x<=r.x2+padding&&p.z>=r.z1-padding&&p.z<=r.z2+padding;
 };
 if(has(0))return "studio";
 if(has(1))return "electrical";
 if(previous==="studio"&&has(0,.35))return "studio";
 if(previous==="electrical"&&has(1,.35))return "electrical";
 return "cinema";
}
/** Three protected HD rows maximum; other fixed local owners retain their
 * stable compact cubemap when the LRU evicts their desktop HD copy. */
export function basementReflectionProtection(displayed:ReflectionRoom,current:BasementReflection):ReflectionRoom[]{
 return [...new Set<ReflectionRoom>([displayed,"cinema",current])];
}
const SUITE_PROBES = {L2:"suite-l2",L3:"suite-l3",L4:"suite-l4",L5:"suite-l5"} as const;
export function detailParent(probe: DetailedReflectionRoom): "upper" | "estate" | "garden" {
  return probe==="observatory"||probe==="koi"?"garden":probe.startsWith("suite-") ? "upper" : "estate";
}
export function isDetailedProbe(probe: ReflectionRoom): probe is DetailedReflectionRoom {
  return (DETAILED_REFLECTION_ROOMS as readonly ReflectionRoom[]).includes(probe);
}
export type EstateProbe = "estate" | "upper" | "garden" | "conservatory" | "wellness" | "atelier" | "library" | "spa" | "campus" | "greenhouse" | "chess" | "music" | "screening" | "arcade" | "fitness" | "reception" | "art" | "workshop" | "terrace" | "quiet" | "chef";

export function chooseEstateProbe(
  previous: EstateProbe, eyeY: number, x: number, z: number, zone: string | null,
  core: {x1:number;x2:number;z1:number;z2:number}, upper: number,
): EstateProbe {
  if(zone==="chef")return "chef";
  if(previous==="chef"&&zone==="campus"&&x>=CHEF.x1-.45&&x<=CHEF.x2+.45&&z>=CHEF.z1-.45&&z<=CHEF.z2+.45)return "chef";
  if(zone==="fitness")return "fitness";
  if(previous==="fitness"&&(zone==="campus"||zone==="grounds")&&x>=FITNESS.x1-.45&&x<=FITNESS.x2+.45&&z>=FITNESS.z1-.45&&z<=FITNESS.z2+.45)return "fitness";
  if(zone==="arcade")return "arcade";
  if(previous==="arcade"&&(zone==="grounds"||zone==="campus")&&x>=ARCADE.x1-.45&&x<=ARCADE.x2+.45&&z>=ARCADE.z1-.45&&z<=ARCADE.z2+.45)return "arcade";
  if(zone==="reception")return "reception";
  if(previous==="reception"&&zone==="campus"&&x>=RECEPTION.x1-.4&&x<=RECEPTION.x2+.4&&z>=RECEPTION.z1-.4&&z<=RECEPTION.z2+.4)return "reception";
  if(zone==="art")return "art";
  if(previous==="art"&&zone==="campus"&&x>=ART.x1-.35&&x<=ART.x2+.35&&z>=ART.z1-.35&&z<=ART.z2+.35)return "art";
  if(zone==="workshop")return "workshop";
  if(previous==="workshop"&&(zone==="grounds"||zone==="campus")&&x>=WORKSHOP.x1-.45&&x<=WORKSHOP.x2+.45&&z>=WORKSHOP.z1-.45&&z<=WORKSHOP.z2+.45)return "workshop";
  if(zone==="screening")return "screening";
  if(previous==="screening"&&zone==="grounds"&&x>=SCREENING.x1-.35&&x<=SCREENING.x2+.35&&z>=SCREENING.z1-.35&&z<=SCREENING.z2+.35)return "screening";
  if(zone==="observatory"||zone==="court"||zone==="koi")return "garden";
  if(zone==="music")return "music";
  if(previous==="music"&&zone==="grounds"&&x>=MUSIC.x1-.55&&x<=MUSIC.x2+.55&&z>=MUSIC.z1-.55&&z<=MUSIC.z2+.55)return "music";
  if(zone==="chess")return "chess";
  if(previous==="chess"&&zone==="grounds"&&x>=CHESS.x1-.55&&x<=CHESS.x2+.55&&z>=CHESS.z1-.55&&z<=CHESS.z2+.55)return "chess";
  if(zone==="greenhouse")return "greenhouse";
  if(previous==="greenhouse"&&zone==="grounds"&&x>=GREENHOUSE.x1-.55&&x<=GREENHOUSE.x2+.55&&z>=GREENHOUSE.z1-.55&&z<=GREENHOUSE.z2+.55)return "greenhouse";
  if(zone==="spa")return "spa";
  if(previous==="spa"&&zone==="campus"&&x>=SPA.x1-.55&&x<=SPA.x2+.55&&z>=SPA.z1-.55&&z<=SPA.z2+.55)return "spa";
  if(zone==="quiet")return "quiet";
  if(previous==="quiet"&&zone==="campus"&&x>=QUIET.x1-.4&&x<=QUIET.x2+.4&&z>=QUIET.z1-.4&&z<=QUIET.z2+.4)return "quiet";
  if(zone==="terrace")return "terrace";
  if(previous==="terrace"&&(zone==="campus"||zone==="grounds")&&x>=TERRACE.x1-.45&&x<=TERRACE.x2+.45&&z>=TERRACE.z1-.45&&z<=TERRACE.z2+.45)return "terrace";
  if(zone==="campus")return "campus";
  if(zone==="library")return "library";
  if(previous==="library"&&zone==="grounds"&&x>=LIBRARY.x1-.55&&x<=LIBRARY.x2+.55&&z>=LIBRARY.z1-.55&&z<=LIBRARY.z2+.55)return "library";
  if(zone==="atelier")return "atelier";
  if(previous==="atelier"&&zone==="grounds"&&x>=ATELIER.x1-.55&&x<=ATELIER.x2+.55&&z>=ATELIER.z1-.55&&z<=ATELIER.z2+.55)return "atelier";
  if(zone==="wellness")return "wellness";
  if(previous==="wellness"&&zone==="grounds"&&x>=WELLNESS.x1-.55&&x<=WELLNESS.x2+.55&&z>=WELLNESS.z1-.55&&z<=WELLNESS.z2+.55)return "wellness";
  if(zone==="conservatory")return "conservatory";
  if(previous==="conservatory"&&zone==="grounds"&&x>=CONSERVATORY.x1-.55&&
    x<=CONSERVATORY.x2+.55&&z>=CONSERVATORY.z1-.55&&z<=CONSERVATORY.z2+.55)return "conservatory";
  // Hold the previous probe while the player crosses the glazed door.
  // This prevents the cube environment from flickering on the threshold.
  const outside = x < core.x1-.55 || x > core.x2+.55 || z < core.z1-.55 || z > core.z2+.55;
  const inside = x > core.x1+.35 && x < core.x2-.35 && z > core.z1+.35 && z < core.z2-.35;
  if (zone === "grounds" && (outside || previous==="garden")) return "garden";
  if (zone === "foyer" && previous==="garden" && !inside) return "garden";
  // Room/floor classification is authoritative for the stair landing,
  // seated occupants and upper balcony. Eye height alone jumps floors
  // too early on the stairs and can select the wrong probe while seated.
  if(zone==="gallery"||zone&&Object.hasOwn(SUITE_PROBES,zone))return "upper";
  if(zone==="foyer")return "estate";
  return eyeY > upper + (previous==="upper"?-.25:.25) ? "upper" : "estate";
}


// Desktop High follows the rooms rather than lending every surface the
// central rotunda's reflection. Thresholds hold a probe across the open
// ground-floor wing transitions; the suite zone already follows its door.
export function chooseDetailedEstateProbe(
  previous: ReflectionRoom, base: EstateProbe, x: number, z: number, zone: string | null,
  core: {x1:number;x2:number;z1:number;z2:number}, enabled: boolean,
): ReflectionRoom {
  if (!enabled) return base;
  if(base==="garden"&&zone==="koi")return "koi";
  if(base==="garden"&&zone==="observatory")return "observatory";
  if (base === "upper" && zone && Object.hasOwn(SUITE_PROBES, zone)) {
    return SUITE_PROBES[zone as keyof typeof SUITE_PROBES];
  }
  if (base !== "estate" || zone !== "foyer" || x < core.x1 || x > core.x2 || z < core.z1 || z > core.z2) return base;
  const west = core.x1 + (core.x2-core.x1)*.3125;
  const east = core.x2 - (core.x2-core.x1)*.3125;
  if (x < west + (previous === "west-ground" ? .35 : -.35)) return "west-ground";
  if (x > east + (previous === "east-ground" ? -.35 : .35)) return "east-ground";
  return base;
}


// While a newly visited room's row is decoding, keep the last valid image
// rather than flashing a neutral cubemap at the doorway.
export function shouldSwitchReflection(currentResolution:number,targetResolution:number){
  return targetResolution>1||currentResolution<=1;
}

/** The destination may be known before the elevator reaches the dock. */
export function liftReflectionDestination(floor:number|undefined,upper:number):ReflectionRoom|undefined{
 if(!Number.isFinite(floor))return;
 return floor!< -1?"cinema":floor!>=upper-.25?"upper":"estate";
}
