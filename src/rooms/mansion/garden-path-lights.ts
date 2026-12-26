import { ATELIER_PATH } from "./atelier-layout.ts";
import { OBSERVATORY_PATH } from "./observatory-layout.ts";

// One source of truth for physical fixtures, contact glow, and the fixed
// directional light bake. The first rear-walk segment is centred on x=14.
export type GardenBollard={x:number;z:number;range:number;power:number;path:"rear"|"observatory"|"atelier"};
const rear:GardenBollard[]=[-13.4,-17.6,-21.8,-26,-28.4].flatMap(z=>[-1,1].map(side=>({
  x:(z>-20?14:18)+side*1.57,z,range:2.6,power:3.3,path:"rear" as const,
})));
const observatory:GardenBollard[]=[4.75,8.5,11.7].flatMap((x,i)=>[-1,1].map(side=>({
  x,z:OBSERVATORY_PATH.z+side*(OBSERVATORY_PATH.depth/2+.32),
  range:i===0?1.8:2.8,power:i===0?3.3:4.7,path:"observatory" as const,
})));
const atelier:GardenBollard[]=[-1,1].map(side=>({x:32.2,z:ATELIER_PATH.z+side*(ATELIER_PATH.depth/2+.32),range:2.1,power:3.7,path:"atelier"}));
export const GARDEN_BOLLARDS=[...rear,...observatory,...atelier];

// A capped bollard primarily emits sideways and downward. Above the
// lens the shielding attenuates the direct beam rather than flooding trees.
export function bollardAngularFalloff(sourceDirectionY:number){
  const t=Math.max(0,Math.min(1,(-sourceDirectionY-.08)/.78));
  return 1-.78*t*t*(3-2*t);
}
