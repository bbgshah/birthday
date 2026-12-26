import {CAMPUS_PLOTS,campusPlotEntrance} from "./campus-layout.ts";
export const WORKSHOP_ROOM="workshop" as const;
const plot=CAMPUS_PLOTS.workshop;
export const WORKSHOP={...plot,x:(plot.x1+plot.x2)/2,z:(plot.z1+plot.z2)/2,height:4.35} as const;
export const WORKSHOP_ENTRY=campusPlotEntrance("workshop");
export const WORKSHOP_PATH=WORKSHOP_ENTRY.path;
export const WORKSHOP_LIGHTS=[24.7,29,33.3].flatMap(x=>[65.3,71.7].map(z=>({x,y:3.84,z})));
export const WORKSHOP_CAPTURE=[29,1.65,67] as const;
export const WORKSHOP_STATIONS=[
 {x:25.35,z:70.95,name:"Mechanical motion model"},
 {x:32.65,z:70.95,name:"Logic exhibit"},
] as const;
export function workshopWalls(){
 const b=WORKSHOP,e=WORKSHOP_ENTRY;
 return [{axis:"x",at:b.z2,from:b.x1,to:b.x2,solid:true},{axis:"z",at:b.x1,from:b.z1,to:b.z2,solid:false},
 {axis:"z",at:b.x2,from:b.z1,to:b.z2,solid:false},{axis:"x",at:b.z1,from:b.x1,to:e.x-e.width/2,solid:false},
 {axis:"x",at:b.z1,from:e.x+e.width/2,to:b.x2,solid:false}] as const;
}
