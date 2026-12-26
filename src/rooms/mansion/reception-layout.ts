import {CAMPUS_PLOTS,campusPlotEntrance} from "./campus-layout.ts";
export const RECEPTION_ROOM="reception" as const;
const p=CAMPUS_PLOTS.reception;
export const RECEPTION={...p,x:(p.x1+p.x2)/2,z:(p.z1+p.z2)/2,height:3.8,name:"Guest reception & party planning"} as const;
export const RECEPTION_ENTRY=campusPlotEntrance("reception",2.6);
export const RECEPTION_CAPTURE=[6.9,1.65,54.45] as const;
export const RECEPTION_DESK={x:6.9,z:50.1,width:4.8,depth:1.12} as const;
export const RECEPTION_SEATS=[{x:2.05,z:53.8,yaw:-Math.PI/2,outX:3.2,outZ:53.8},{x:2.05,z:55.7,yaw:-Math.PI/2,outX:3.2,outZ:55.7},{x:11.75,z:51.7,yaw:Math.PI/2,outX:10.6,outZ:51.7},{x:11.75,z:53.6,yaw:Math.PI/2,outX:10.6,outZ:53.6}] as const;
export const RECEPTION_TABLE={x:10.1,z:55.9,width:2,depth:.9} as const;
export const RECEPTION_LIGHTS=[2.4,6.9,11.4].flatMap(x=>[49,53.0,57].map(z=>({x,z,y:3.41})));
type Wall={axis:"x"|"z";at:number;from:number;to:number;solid?:boolean};
export function receptionWalls():Wall[]{
 const b=RECEPTION,e=RECEPTION_ENTRY;
 return [{axis:"x",at:b.z1,from:b.x1,to:b.x2,solid:true},{axis:"z",at:b.x1,from:b.z1,to:b.z2},{axis:"z",at:b.x2,from:b.z1,to:b.z2},{axis:"x",at:b.z2,from:b.x1,to:e.x-e.width/2},{axis:"x",at:b.z2,from:e.x+e.width/2,to:b.x2}];
}
export function receptionDetailBudget(mobile:boolean){return {slats:mobile?24:42,segments:mobile?12:24,signSize:mobile?512:1024};}
