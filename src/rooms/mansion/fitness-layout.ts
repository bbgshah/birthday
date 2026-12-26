import {CAMPUS_PLOTS,campusPlotEntrance} from "./campus-layout.ts";
export const FITNESS_ROOM="fitness" as const;
const plot=CAMPUS_PLOTS.fitness;
export const FITNESS={...plot,x:(plot.x1+plot.x2)/2,z:(plot.z1+plot.z2)/2,height:4.15} as const;
export const FITNESS_ENTRY=campusPlotEntrance("fitness");
export const FITNESS_CAPTURE=[-11,1.65,66.8] as const;
export const FITNESS_LIGHTS=[-15.7,-11,-6.3].flatMap(x=>[65.4,71.7].map(z=>({x,y:3.73,z})));
export const FITNESS_BIKES=[{x:-15.3,z:65.8},{x:-15.3,z:69.0}] as const;
export const FITNESS_TREADMILLS=[{x:-7.2,z:66.0},{x:-7.2,z:69.8}] as const;
export function fitnessWalls(){
 const b=FITNESS,e=FITNESS_ENTRY;
 return [{axis:"x",at:b.z2,from:b.x1,to:b.x2,solid:true},
 {axis:"z",at:b.x1,from:b.z1,to:b.z2,solid:false},{axis:"z",at:b.x2,from:b.z1,to:b.z2,solid:false},
 {axis:"x",at:b.z1,from:b.x1,to:e.x-e.width/2,solid:false},{axis:"x",at:b.z1,from:e.x+e.width/2,to:b.x2,solid:false}] as const;
}
