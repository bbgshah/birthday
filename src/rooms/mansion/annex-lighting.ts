import {CHEF} from "./chef-layout.ts";
import {QUIET} from "./quiet-garden-layout.ts";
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
import {KOI} from "./koi-layout.ts";
// The detached pavilions share the fixed directional volume with the
// mansion. Keep their fixture spill and breaker regions in agreement,
// including the very last trilinear probe sample outside the walls.
import { CONSERVATORY } from "./conservatory-layout.ts";
import { OBSERVATORY } from "./observatory-layout.ts";
import { WELLNESS } from "./wellness-layout.ts";
import { ATELIER } from "./atelier-layout.ts";
import { COURT } from "./court-layout.ts";
import { LIBRARY } from "./library-layout.ts";
export const ANNEX_LIGHTS={
  chef:{bounds:CHEF,roof:CHEF.height,spill:.34,falloff:2},
  quiet:{bounds:QUIET,roof:QUIET.height,spill:.26,falloff:2},
  art:{bounds:ART,roof:ART.height,spill:.15,falloff:2},
  workshop:{bounds:WORKSHOP,roof:WORKSHOP.height,spill:.40,falloff:2},
  reception:{bounds:RECEPTION,roof:RECEPTION.height,spill:.32,falloff:2},
  fitness:{bounds:FITNESS,roof:FITNESS.height,spill:.40,falloff:2},
  terrace:{bounds:TERRACE,roof:TERRACE.height,spill:.30,falloff:2},
  arcade:{bounds:ARCADE,roof:ARCADE.height,spill:.4,falloff:2},
  screening:{bounds:SCREENING,roof:SCREENING.height,spill:.12,falloff:2},
  music:{bounds:MUSIC,roof:MUSIC.height,spill:.48,falloff:2},
  conservatory:{bounds:CONSERVATORY,roof:CONSERVATORY.ridge,spill:.6,falloff:1},
  wellness:{bounds:WELLNESS,roof:WELLNESS.height,spill:1.4,falloff:2},
  observatory:{bounds:OBSERVATORY,roof:OBSERVATORY.height,spill:.55,falloff:1},
  atelier:{bounds:ATELIER,roof:ATELIER.height,spill:1.2,falloff:2},
  court:{bounds:COURT,roof:COURT.height,spill:.58,falloff:1},
  library:{bounds:LIBRARY,roof:LIBRARY.height,spill:.5,falloff:2},
  chess:{bounds:CHESS,roof:CHESS.height,spill:.45,falloff:2},
  koi:{bounds:KOI,roof:KOI.height,spill:.45,falloff:1},
  spa:{bounds:SPA,roof:SPA.height,spill:.45,falloff:2},
  greenhouse:{bounds:GREENHOUSE,roof:GREENHOUSE.ridge,spill:.50,falloff:1.4},
} as const;
export type AnnexLightRoom=keyof typeof ANNEX_LIGHTS;
export const ESTATE_PROBE_SPACING=.8;
export function annexAtPoint(x:number,y:number,z:number):AnnexLightRoom|null{
  for(const key of Object.keys(ANNEX_LIGHTS) as AnnexLightRoom[]){
    const {bounds:b,roof}=ANNEX_LIGHTS[key];
    if(x>=b.x1&&x<=b.x2&&z>=b.z1&&z<=b.z2&&y>=-.4&&y<=roof)return key;
  }
  return null;
}
export function annexLightFade(key:AnnexLightRoom,x:number,y:number,z:number){
  const {bounds:b,roof,spill,falloff}=ANNEX_LIGHTS[key];
  const distance=Math.max(0,b.x1-x,x-b.x2,b.z1-z,z-b.z2,y-roof);
  const t=Math.min(1,distance/spill);
  return (1-t*t*(3-2*t))**falloff;
}
export function annexSupplyBounds(key:AnnexLightRoom) {
  const {bounds:b,roof,spill}=ANNEX_LIGHTS[key],padding=spill+ESTATE_PROBE_SPACING;
  return {x1:b.x1-padding,x2:b.x2+padding,z1:b.z1-padding,z2:b.z2+padding,y1:-.5,y2:roof+padding};
}
