import { CONSERVATORY } from "./conservatory-layout.ts";
import { WELLNESS } from "./wellness-layout.ts";
import { ATELIER } from "./atelier-layout.ts";
import {LIBRARY} from "./library-layout.ts";

export const REFLECTION_ROOMS = ["estate","upper","cinema","studio","garden","conservatory","wellness","atelier","library"] as const;
export type CompactReflectionRoom = typeof REFLECTION_ROOMS[number];
export const DETAILED_REFLECTION_ROOMS = ["suite-l2","suite-l3","suite-l4","suite-l5","west-ground","east-ground","observatory","koi"] as const;
export type DetailedReflectionRoom = typeof DETAILED_REFLECTION_ROOMS[number];
export type ReflectionRoom = CompactReflectionRoom | DetailedReflectionRoom;
const SUITE_PROBES = {L2:"suite-l2",L3:"suite-l3",L4:"suite-l4",L5:"suite-l5"} as const;
export function detailParent(probe: DetailedReflectionRoom): "upper" | "estate" | "garden" {
  return probe==="observatory"||probe==="koi"?"garden":probe.startsWith("suite-") ? "upper" : "estate";
}
export function isDetailedProbe(probe: ReflectionRoom): probe is DetailedReflectionRoom {
  return (DETAILED_REFLECTION_ROOMS as readonly ReflectionRoom[]).includes(probe);
}
export type EstateProbe = "estate" | "upper" | "garden" | "conservatory" | "wellness" | "atelier" | "library";

export function chooseEstateProbe(
  previous: EstateProbe, eyeY: number, x: number, z: number, zone: string | null,
  core: {x1:number;x2:number;z1:number;z2:number}, upper: number,
): EstateProbe {
  if(zone==="observatory"||zone==="court"||zone==="koi")return "garden";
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
