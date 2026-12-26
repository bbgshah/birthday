import { CONSERVATORY } from "./conservatory-layout.ts";
import { WELLNESS } from "./wellness-layout.ts";

export const REFLECTION_ROOMS = ["estate","upper","cinema","studio","garden","conservatory","wellness"] as const;
export type ReflectionRoom = typeof REFLECTION_ROOMS[number];
export type EstateProbe = "estate" | "upper" | "garden" | "conservatory" | "wellness";

export function chooseEstateProbe(
  previous: EstateProbe, eyeY: number, x: number, z: number, zone: string | null,
  core: {x1:number;x2:number;z1:number;z2:number}, upper: number,
): EstateProbe {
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
