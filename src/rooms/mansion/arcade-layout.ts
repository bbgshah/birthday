import {CAMPUS_PLOTS,campusPlotEntrance} from "./campus-layout.ts";
export const ARCADE_ROOM="arcade" as const;
const plot=CAMPUS_PLOTS.arcade;
export const ARCADE={...plot,x:(plot.x1+plot.x2)/2,z:(plot.z1+plot.z2)/2,height:4.1} as const;
export const ARCADE_ENTRY=campusPlotEntrance("arcade");
export const ARCADE_CABINETS=[
 {game:"pulse",x:25.3,z:48.45,name:"PULSE LINE",accent:0x62dce6},
 {game:"memory",x:29,z:48.45,name:"PATTERN VAULT",accent:0xeab568},
 {game:"reaction",x:32.7,z:48.45,name:"SIGNAL RUSH",accent:0xc69afd},
] as const;
export const ARCADE_LIGHTS=[24.8,29,33.2].flatMap(x=>[49.7,55.3].map(z=>({x,y:3.68,z})));
export const ARCADE_CAPTURE=[29,1.65,54.2] as const;
export function arcadeWalls(){
 const b=ARCADE,e=ARCADE_ENTRY;
 return [{axis:"x",at:b.z1,from:b.x1,to:b.x2,solid:true},{axis:"z",at:b.x1,from:b.z1,to:b.z2,solid:false},
 {axis:"z",at:b.x2,from:b.z1,to:b.z2,solid:false},{axis:"x",at:b.z2,from:b.x1,to:e.x-e.width/2,solid:false},
 {axis:"x",at:b.z2,from:e.x+e.width/2,to:b.x2,solid:false}] as const;
}
export const ARCADE_PATH=ARCADE_ENTRY.path;
