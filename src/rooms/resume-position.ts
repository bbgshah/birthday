// Validate a saved standing pose before moving the camera. Preserve old
// coordinate migrations and existing world collision; never treat a finite
// value alone as a safe place to restore.
import {AUDITORIUM,TIER_Y} from "./auditorium/layout.ts";
import {BASEMENT_Y,LIFT,cinemaLocal,convertOldCinemaSave} from "./mansion/basement.ts";
import {withinEstateCampus} from "./mansion/campus-layout.ts";
import {GROUNDS,UPPER,estateFloor,estateZone,within} from "./mansion/layout.ts";
import {archiveSurface,inLegacyRoom,ORIGINAL_LANDING} from "./mansion/legacy-room/layout.ts";
import type {Block} from "./mansion/kit.ts";
import {findStandingExit} from "./navigation-model.ts";
export type ResumePose={x:number;z:number;floor:number;yaw:number;wing:boolean};
export type ResumeZone="estate"|"cinema"|"lift"|"legacy";
export type ResumeTarget=ResumePose&{zone:ResumeZone;recovered:boolean};
export type ResumeGeometry={
 estate:(pose:ResumePose)=>number|null;
 cinema:(pose:ResumePose)=>number|null;
 lift:(pose:ResumePose)=>number|null;
 legacy:(pose:ResumePose,interior:boolean)=>boolean|Promise<boolean>;
};
export const RESUME_MARGIN=.28;
export const RESUME_FLOOR_TOLERANCE=.52; // same native ledge tolerance as mansion walking
// Shared exact estate walking predicate, now usable before a saved camera
// exists. Candidate retrieval remains lazy after boundary/floor rejection.
export function estateStandingClear(x:number,z:number,floor:number,margin:number,candidates:()=>readonly Block[]){
 if(![x,z,floor,margin].every(Number.isFinite)||margin<0||!withinEstateCampus(GROUNDS,x,z,margin))return false;
 if(Math.abs(estateFloor(x,z,floor)-floor)>RESUME_FLOOR_TOLERANCE)return false;
 return !candidates().some(b=>floor+.34>=b.bottom&&floor+.06<b.top&&within(b,x,z,-margin)&&!b.open?.());
}
export const FOYER_RESUME={x:18,z:18.25,floor:0,yaw:0,wing:false} as const;
export const LEGACY_LANDING_RESUME={x:(ORIGINAL_LANDING.x1+ORIGINAL_LANDING.x2)/2,z:(ORIGINAL_LANDING.z1+ORIGINAL_LANDING.z2)/2,floor:0,yaw:0,wing:true} as const;
const finite=(v:unknown):number|null=>{
 if(typeof v!=="number"&&(typeof v!=="string"||v.trim()===""))return null;
 const n=Number(v);return Number.isFinite(n)?n:null;
};
const yawValue=(v:unknown)=>{const y=finite(v);return y===null?0:Math.atan2(Math.sin(y),Math.cos(y));};

export function decodeResume(saved:unknown):ResumePose|null{
 if(!saved||typeof saved!=="object")return null;
 const r=saved as Record<string,unknown>,version=finite(r.version);
 if(version===null||!Number.isInteger(version)||version<1||version>5)return null;
 let x=finite(r.x),z=finite(r.z);
 const floor=r.floor==null&&version===1?0:finite(r.floor);
 if(x===null||z===null||floor===null||floor<BASEMENT_Y-.52||floor>UPPER+.5)return null;
 let yaw=yawValue(r.yaw);
 if(version<3&&floor<-.05&&z>-33)return null; // obsolete lower-level origin
 if(version===2&&floor<-.05&&z<=-33){
  const relocated=convertOldCinemaSave(x,floor,z);x=relocated.x;z=relocated.z;yaw=yawValue(yaw+Math.PI);
 }
 if(version===3&&floor<-.05){x-=4.8;z-=3.5;}
 return {x,z,floor,yaw,wing:version===4||r.wing===true};
}
function surfaceMatches(expected:number,actual:number|null){
 return actual!==null&&Number.isFinite(actual)&&Math.abs(actual-expected)<=RESUME_FLOOR_TOLERANCE;
}
export async function resolveSavedPosition(saved:unknown,geometry:ResumeGeometry):Promise<ResumeTarget|null>{
 const pose=decodeResume(saved);
 if(pose){
  if(within(LIFT,pose.x,pose.z)){
   // The saved cab is never reinstated mid-shaft. Startup has a real lift
   // at G, so retain only its legal x/z standing location on that floor.
   const actual=geometry.lift(pose);
   if(actual!==null&&Number.isFinite(actual)&&actual>=BASEMENT_Y-.05&&actual<=UPPER+.05)
    return {...pose,floor:actual,wing:false,zone:"lift",recovered:Math.abs(actual-pose.floor)>.05};
  }else if(pose.wing&&Math.abs(pose.floor)<.45&&archiveSurface(pose.x,pose.z)){
   // The L1 asset is lazy. Validate its real colliders only after loading
   // the existing interior, unless the native landing itself is requested.
   if(await geometry.legacy(pose,inLegacyRoom(pose.x,pose.z)))
    return {...pose,floor:0,zone:"legacy",recovered:false};
   const landing={...LEGACY_LANDING_RESUME,yaw:pose.yaw};
   if(await geometry.legacy(landing,false))return {...landing,zone:"legacy",recovered:true};
  }else if(pose.floor<-.05){
   const q=cinemaLocal({x:pose.x,y:pose.floor,z:pose.z});
   // Service-gallery positions are intentionally not saved by the native
   // game. Do not load a stale pose behind its closed service entrance.
   if(pose.floor<=BASEMENT_Y+TIER_Y+.3&&within(AUDITORIUM,q.x,q.z,RESUME_MARGIN)){
    const actual=geometry.cinema(pose);
    if(actual!==null&&surfaceMatches(pose.floor,actual))
      return {...pose,floor:actual,wing:false,zone:"cinema",recovered:false};
   }
  }else if(withinEstateCampus(GROUNDS,pose.x,pose.z,RESUME_MARGIN)){
   const actual=geometry.estate(pose);
   if(actual!==null&&surfaceMatches(pose.floor,actual))
    return {...pose,floor:actual,wing:false,zone:"estate",recovered:false};
  }
 }
 // Only use the established native foyer recovery. If a future furnishing
 // blocks that anchor, try the existing bounded standing-exit search,
 // restricted to the same foyer and ground floor. Never place a camera at
 // an unvalidated point or auto-cross a room/locked door.
 const fallback=findStandingExit(FOYER_RESUME,FOYER_RESUME,p=>{
  if(estateZone(p.x,p.z,0)!=="foyer")return false;
  const actual=geometry.estate({...FOYER_RESUME,...p});
  return actual!==null&&Number.isFinite(actual)&&Math.abs(actual)<.05;
 });
 return fallback?{...FOYER_RESUME,...fallback,zone:"estate",recovered:true}:null;
}
