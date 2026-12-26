import {CHEF,chefGround,chefSeam,chefPath} from "./chef-layout.ts";
// A separate southern leisure campus. Original estate bounds, lawn UV
// phase, buildings, trees and path geometry remain authored as before.
export const CAMPUS_ROOM="campus" as const;
export const CAMPUS_GROUNDS={x1:-21,x2:57,z1:42,z2:78,x:18,z:60} as const;
export const CAMPUS_GATE={x:18,z:42,width:4.8} as const;
export const CAMPUS_PROMENADE={x:18,x1:15.6,x2:20.4,z1:43.1,z2:77.3,width:4.8} as const;
export const CAMPUS_CAPTURE=[18,1.65,60.5] as const;
export const CAMPUS_CROSS_PATHS=[
 {x1:-20.6,x2:56.6,z1:43.7,z2:45.9,z:44.8},
 {x1:-20.6,x2:56.6,z1:59,z2:62,z:60.5},
 {x1:-20.6,x2:56.6,z1:75.1,z2:77.3,z:76.2},
] as const;
export const CAMPUS_SIDE_PATHS=[-19.5,55.5].flatMap(x=>[[45.9,59],[62,75.1]].map(([z1,z2])=>({x1:x-1.1,x2:x+1.1,z1,z2})));
export const CAMPUS_PLOTS={
 spa:{x1:-18,x2:-4,z1:46.5,z2:58.5},
 fitness:{x1:-18,x2:-4,z1:62.5,z2:74.5},
 reception:{x1:0,x2:13.8,z1:46.5,z2:58.5},
 art:{x1:0,x2:13.8,z1:62.5,z2:74.5},
 arcade:{x1:22.2,x2:35.8,z1:46.5,z2:58.5},
 workshop:{x1:22.2,x2:35.8,z1:62.5,z2:74.5},
 terrace:{x1:40,x2:54,z1:46.5,z2:58.5},
 reserve:{x1:40,x2:54,z1:62.5,z2:74.5},
} as const;
type Bounds={x1:number;x2:number;z1:number;z2:number};
export type CampusPlot=keyof typeof CAMPUS_PLOTS;
export function campusPlotEntrance(id:CampusPlot,width=2.6){
 const b=CAMPUS_PLOTS[id],north=b.z2<60,doorZ=north?b.z2:b.z1,edge=north?59.0:62.0;
 const x=(b.x1+b.x2)/2;
 return {x,z:doorZ,width,path:{x,z:(doorZ+edge)/2,width,depth:Math.abs(doorZ-edge)+.02},axis:"x" as const,sign:north?1:-1};
}
export function campusWithin(x:number,z:number,margin=0){
 const b=CAMPUS_GROUNDS;return (x>=b.x1+margin&&x<=b.x2-margin&&z>=b.z1+margin&&z<=b.z2-margin)||chefGround(x,z,margin)||chefSeam(x,z,margin);
}
// Treat the seam between two contiguous grounds rectangles as traversable;
// keep the player margin solely at the new outer boundary. The original
// boundary geometry remains a collision wall everywhere except the gate.
export function withinEstateCampus(original:Bounds,x:number,z:number,margin=0){
 return (x>=original.x1+margin&&x<=original.x2-margin&&z>=original.z1+margin&&z<=CAMPUS_GROUNDS.z2-margin)||chefGround(x,z,margin)||chefSeam(x,z,margin);
}
export function campusGateAllowed(x:number,margin=.28){
 return Math.abs(x-CAMPUS_GATE.x)<=CAMPUS_GATE.width/2-margin;
}
export function campusGateWallBlocks(){
 const b=CAMPUS_GROUNDS,g=CAMPUS_GATE;
 return [{x1:b.x1,x2:g.x-g.width/2,z1:g.z-.175,z2:g.z+.175},
   {x1:g.x+g.width/2,x2:b.x2,z1:g.z-.175,z2:g.z+.175}];
}
// Match the actual 72-sided original RingGeometry radius 13.1. A new
// trapezoid can butt up to its polygonal edge without overlap or loose turf.
export function campusDriveEdgeZ(x:number) {
 const r=13.1,local=Math.min(r,Math.max(-r,x-18));
 for(let i=36;i<72;i++){
  const a=i*Math.PI*2/72,b=(i+1)*Math.PI*2/72,x0=r*Math.cos(a),x1=r*Math.cos(b);
  if(local>=x0-1e-7&&local<=x1+1e-7){
   const z0=30-r*Math.sin(a),z1=30-r*Math.sin(b),f=(local-x0)/(x1-x0);
   return z0+(z1-z0)*Math.max(0,Math.min(1,f));
  }
 }
 return 30;
}
const contains=(b:Bounds,x:number,z:number,m=0)=>x>=b.x1-m&&x<=b.x2+m&&z>=b.z1-m&&z<=b.z2+m;
export function campusPathAt(x:number,z:number,margin=0){
 const main=Math.abs(x-18)<=CAMPUS_GATE.width/2+margin&&z>=CAMPUS_GATE.z-margin&&z<=CAMPUS_PROMENADE.z2+margin;
 return chefPath(x,z,margin)||main||CAMPUS_CROSS_PATHS.some(b=>contains(b,x,z,margin))||CAMPUS_SIDE_PATHS.some(b=>contains(b,x,z,margin))
   ||Object.keys(CAMPUS_PLOTS).some(id=>{
     const p=campusPlotEntrance(id as CampusPlot).path;
     return Math.abs(x-p.x)<=p.width/2+margin&&Math.abs(z-p.z)<=p.depth/2+margin;
   });
}
export function campusLawnDetailAllowed(x:number,z:number){
 return campusWithin(x,z,.3)&&!contains(CHEF,x,z,.35)&&!campusPathAt(x,z,.13)&&!Object.values(CAMPUS_PLOTS).some(b=>contains(b,x,z,.35));
}
// Preserve the original turf texture phase / physical scale across z44.
export function campusLawnUV(x:number,z:number,original:Bounds){
 return [(x-original.x1)/(original.x2-original.x1),(original.z2-z)/(original.z2-original.z1)] as const;
}
// Match the original granite RingGeometry's world-aligned texture.
export function campusPavingUV(x:number,z:number){return [(x-18+13.1)/1.2,(30-z+13.1)/1.2] as const;}
export const CAMPUS_CANOPY_POSTS=[47,52,57,64,69,74].flatMap(z=>[-1,1].map(side=>({x:18+side*2.9,z})));
export const CAMPUS_CANOPY_LIGHTS=[47.8,52.8,57.8,64.8,69.8,73.8].flatMap(z=>[-1,1].map(side=>({x:18+side*.80,z,y:2.92,range:4.2,power:7.2})));

export const CAMPUS_CANOPY_SHELTERS=[{x1:15.02,x2:20.98,z1:46.40,z2:58.55,roof:3.83},{x1:15.02,x2:20.98,z1:63.35,z2:74.95,roof:3.83}] as const;
