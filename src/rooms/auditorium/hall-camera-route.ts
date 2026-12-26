import {AUDITORIUM,DECK_Y,LISTENER,PIANO,SCREEN,STAIR_X,TIER_Y,type Point} from "./layout.ts";

/** Repeatable developer cameras in cinema-local metres. These are visual
 * QA poses, not new player teleport routes or changes to collision. */
export const HALL_DETAIL_ROUTE:{id:string;eye:Point;aim:Point;fov:number;dim?:boolean}[]=[
 {id:"wide",eye:{x:-16.2,y:DECK_Y+1.6,z:AUDITORIUM.z+3.1},aim:{x:-27.8,y:6.6,z:AUDITORIUM.z-1.1},fov:69},
 {id:"upholstery",eye:{x:LISTENER.x+.9,y:DECK_Y+1.19,z:AUDITORIUM.z+.9},aim:{x:LISTENER.x,y:DECK_Y+.55,z:AUDITORIUM.z+.55},fov:54},
 {id:"stair",eye:{x:STAIR_X-.45,y:DECK_Y+1.45,z:AUDITORIUM.z-8},aim:{x:STAIR_X+3.1,y:TIER_Y-.45,z:AUDITORIUM.z-8.55},fov:65},
 {id:"screen-curtain",eye:{x:SCREEN.apex+5.9,y:DECK_Y+2,z:AUDITORIUM.z},aim:{x:SCREEN.apex,y:7.9,z:AUDITORIUM.z-2.6},fov:68},
 {id:"piano",eye:{x:PIANO.x+.75,y:1.55,z:PIANO.z-1.65},aim:{x:PIANO.x,y:.9,z:PIANO.z},fov:63},
 {id:"dim-wayfinding",eye:{x:STAIR_X-.4,y:DECK_Y+1.45,z:AUDITORIUM.z-7.6},aim:{x:STAIR_X+.19,y:DECK_Y+1.3,z:AUDITORIUM.z-9.3},fov:56,dim:true},
];
