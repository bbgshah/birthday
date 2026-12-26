import {CAMPUS_PLOTS,campusPlotEntrance} from "./campus-layout.ts";
export const ART_ROOM="art" as const;
const b=CAMPUS_PLOTS.art;
export const ART={...b,x:(b.x1+b.x2)/2,z:(b.z1+b.z2)/2,height:4.3} as const;
export const ART_ENTRY={...campusPlotEntrance("art"),height:2.8,travel:2.68} as const;
export const ART_CAPTURE=[6.9,1.65,65.7] as const;
export const ART_INSTALLATIONS=[
 {id:"orbital",x:3.35,z:68.6,radius:1.30,size:2.80,name:"Orbital"},
 {id:"interval",x:10.45,z:68.6,radius:1.34,size:2.88,name:"Interval"},
] as const;
export const ART_BENCHES=[{x:.94,z:71.6,yaw:Math.PI/2},{x:12.86,z:71.6,yaw:-Math.PI/2}] as const;
export const ART_LIGHTS=[...ART_INSTALLATIONS.flatMap(p=>[-1,1].map(s=>({x:p.x+s*.8,y:3.91,z:p.z-1.62,tx:p.x,ty:1.82,tz:p.z}))),
 {x:4.25,y:3.91,z:72.75,tx:4.25,ty:1.96,tz:74.28},
 {x:9.55,y:3.91,z:72.75,tx:9.55,ty:1.96,tz:74.28},
 {x:6.9,y:3.91,z:64.25,tx:6.9,ty:.35,tz:64.7},
] as const;
export function artWalls(){
 const T=.24,H=ART.height,E=ART_ENTRY;
 return [
  {x:ART.x1+T/2,z:ART.z,w:T,d:ART.z2-ART.z1,bottom:0,top:H},
  {x:ART.x2-T/2,z:ART.z,w:T,d:ART.z2-ART.z1,bottom:0,top:H},
  {x:ART.x,z:ART.z2-T/2,w:ART.x2-ART.x1-2*T,d:T,bottom:0,top:H},
  ...[[ART.x1+T,E.x-E.width/2],[E.x+E.width/2,ART.x2-T]].map(([a,b])=>({x:(a+b)/2,z:ART.z1+T/2,w:b-a,d:T,bottom:0,top:H})),
  {x:E.x,z:ART.z1+T/2,w:E.width,d:T,bottom:E.height,top:H},
 ];
}
export const artDoorX=(progress:number)=>ART_ENTRY.x+ART_ENTRY.travel*progress;
export const artDoorClear=(progress:number)=>progress>.98;
export function artInside(p:{x:number;y:number;z:number}){return Math.abs(p.y-1.6)<.75&&p.x>=ART.x1&&p.x<=ART.x2&&p.z>=ART.z1&&p.z<=ART.z2;}
export function artIsWithinObject(x:number,z:number,margin=.28){return ART_INSTALLATIONS.some(p=>Math.abs(x-p.x)<=p.size/2+margin&&Math.abs(z-p.z)<=p.size/2+margin)
 ||ART_BENCHES.some(p=>Math.abs(x-p.x)<=.47+margin&&Math.abs(z-p.z)<=1.3+margin);}
// Thick swept bronze elliptical loop. A circular section is swept along a
// closed ellipse whose local planes stay continuous across the seam.
export function artLoop(segments:number,sides:number,rx=1.02,ry=1.19,r=.057){
 const positions:number[]=[],uv:number[]=[],indices:number[]=[];
 for(let i=0;i<=segments;i++){
  const t=2*Math.PI*(i%segments)/segments,c=Math.cos(t),s=Math.sin(t),nx=c/rx,ny=s/ry,l=Math.hypot(nx,ny);
  for(let j=0;j<=sides;j++){
   const a=2*Math.PI*(j%sides)/sides,w=r*Math.cos(a);
   positions.push(rx*c+w*nx/l,ry*s+w*ny/l,r*Math.sin(a));
   uv.push(i/segments,j/sides);
  }
 }
 for(let i=0;i<segments;i++)for(let j=0;j<sides;j++){
   const a=i*(sides+1)+j,b=a+sides+1;
   indices.push(a,b,a+1,b,b+1,a+1);
 }
 return {positions,uv,indices};
}
export const artBudget=(compact:boolean)=>({loopSegments:compact?40:80,loopSides:compact?8:12,fins:compact?13:21,relief:compact?36:72});
