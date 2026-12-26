import {CHEF} from "./chef-layout.ts";
import {ART} from "./art-layout.ts";
import {WORKSHOP} from "./workshop-layout.ts";
import {RECEPTION} from "./reception-layout.ts";
import {SPA} from "./spa-layout.ts";
import {FITNESS} from "./fitness-layout.ts";
import {ARCADE} from "./arcade-layout.ts";
import {SCREENING} from "./screening-layout.ts";
import {MUSIC} from "./music-layout.ts";
import {GREENHOUSE} from "./greenhouse-layout.ts";
import {CHESS} from "./chess-layout.ts";
import {KOI} from "./koi-layout.ts";
import { CONSERVATORY } from "./conservatory-layout.ts";
import { WELLNESS } from "./wellness-layout.ts";
import { OBSERVATORY } from "./observatory-layout.ts";
import { ATELIER } from "./atelier-layout.ts";
import { COURT } from "./court-layout.ts";
import { LIBRARY } from "./library-layout.ts";
import { CORE_BOUNDS as CORE } from "./core-bounds.ts";

export type ShadowFocus={group:string;x:number;z:number;radius:number};
export const DEFAULT_SHADOW_FOCUS:ShadowFocus={group:"wide",x:18,z:2,radius:56};
const GRID=8;
const annexes={chef:CHEF,conservatory:CONSERVATORY,wellness:WELLNESS,observatory:OBSERVATORY,atelier:ATELIER,court:COURT,library:LIBRARY,koi:KOI,spa:SPA,greenhouse:GREENHOUSE,chess:CHESS,music:MUSIC,screening:SCREENING,arcade:ARCADE,fitness:FITNESS,reception:RECEPTION,art:ART,workshop:WORKSHOP} as const;
type Bounds={x1:number;x2:number;z1:number;z2:number};
const inside=(b:Bounds,x:number,z:number,margin:number)=>x>=b.x1-margin&&x<=b.x2+margin&&z>=b.z1-margin&&z<=b.z2+margin;
function region(group:string):Bounds|undefined{
  return group==="mansion"?CORE:Object.hasOwn(annexes,group)?annexes[group as keyof typeof annexes]:undefined;
}

// At noon the existing 2048² map can spend most texels around the
// occupied room. Low sun needs a wider caster reach for long shadows.
// Ground views use a hysteretic grid, not a moving shadow on every step.
export function estateShadowFocus(zone:string|null,x:number,z:number,angle:number,previous?:ShadowFocus):ShadowFocus {
  if(zone==="campus"||zone==="terrace"||zone==="quiet")zone="grounds";
  const elevation=Math.sin(Number.isFinite(angle)?angle:0);
  const extra=elevation>=.65?0:elevation>=.3?6:16;
  if(zone==="grounds"&&previous&&previous.group!=="grounds"){
    const bounds=region(previous.group);
    if(bounds&&inside(bounds,x,z,1.5))return {...previous,radius:(previous.group==="observatory"||previous.group==="court"||previous.group==="koi"?34:26)+extra};
  }
  if(zone!=="grounds"&&previous?.group==="grounds"){
    const group=zone&&Object.hasOwn(annexes,zone)?zone:"mansion",bounds=region(group);
    if(bounds&&inside(bounds,x,z,.1)&&!inside(bounds,x,z,-.8))
      return {...previous,radius:34+extra};
  }
  if(zone==="grounds"){
    const valid=Number.isFinite(x)&&Number.isFinite(z);
    const retain=valid&&previous?.group==="grounds"&&Math.abs(x-previous.x)<=GRID*.75&&Math.abs(z-previous.z)<=GRID*.75;
    return {group:"grounds",x:retain?previous!.x:valid?Math.round(x/GRID)*GRID:18,
      z:retain?previous!.z:valid?Math.round(z/GRID)*GRID:2,radius:34+extra};
  }
  if(zone&&Object.hasOwn(annexes,zone)){
    const annex=annexes[zone as keyof typeof annexes];
    return {group:zone,x:annex.x,z:annex.z,radius:(zone==="observatory"||zone==="court"||zone==="koi"?34:26)+extra};
  }
  return {group:"mansion",x:18,z:5,radius:26+extra};
}
export function sameShadowFocus(a:ShadowFocus|undefined,b:ShadowFocus){
  return !!a&&a.group===b.group&&a.x===b.x&&a.z===b.z&&a.radius===b.radius;
}
export function shadowFocusBias(radius:number){
  return {normal:Math.max(.035,.065*radius/56),filter:Math.min(3.6,2.4*56/radius*.78)};
}
