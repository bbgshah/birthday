// A new freestanding gallery on the empty south-east arrival lawn.
// It leaves the original house, circular drive, trees and fences intact.
export const ATELIER_ROOM="atelier" as const;
export const ATELIER={x1:36.5,x2:48.5,z1:22.5,z2:34.5,x:42.5,z:28.5,height:4.05} as const;
export const ATELIER_ENTRY={x:ATELIER.x1,z:ATELIER.z,width:2.6} as const;
export const ATELIER_PATH={x:33.75,z:ATELIER.z,width:5.5,depth:2.65} as const;
export const ATELIER_SCULPTURE={x:44.1,z:28.5,radius:1.12} as const;
export const ATELIER_LIGHTS=[25.1,28.5,31.9].flatMap(z=>[39.35,45.85].map(x=>({x,z,y:3.55})));
export const ATELIER_SEATS=[{x:40.1,z:24.1,yaw:Math.PI},{x:43.7,z:24.1,yaw:Math.PI},{x:40.1,z:32.9,yaw:0},{x:43.7,z:32.9,yaw:0}] as const;
type Wall={axis:"x"|"z";at:number;from:number;to:number;solid?:boolean};
export function atelierWalls():Wall[]{
  const b=ATELIER,d=ATELIER_ENTRY;
  return [
    {axis:"x",at:b.z1,from:b.x1,to:b.x2},
    {axis:"x",at:b.z2,from:b.x1,to:b.x2},
    {axis:"z",at:b.x2,from:b.z1,to:b.z2,solid:true},
    {axis:"z",at:b.x1,from:b.z1,to:d.z-d.width/2},
    {axis:"z",at:b.x1,from:d.z+d.width/2,to:b.z2},
  ];
}
