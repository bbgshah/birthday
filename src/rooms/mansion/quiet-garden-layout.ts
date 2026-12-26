import {CAMPUS_PLOTS,campusPlotEntrance} from "./campus-layout.ts";
export const QUIET_ROOM="quiet" as const;
const plot=CAMPUS_PLOTS.reserve;
export const QUIET={...plot,x:(plot.x1+plot.x2)/2,z:(plot.z1+plot.z2)/2,height:2.85} as const;
export const QUIET_ENTRY=campusPlotEntrance("reserve");
export const QUIET_CAPTURE=[47,1.65,67.8] as const;
export const QUIET_POOLS=[{x:42.75,z:68.35,w:2.25,d:5.65},{x:51.25,z:68.35,w:2.25,d:5.65}] as const;
export const QUIET_SOURCE={x:42.75,y:.53,z:66.4} as const;
export const QUIET_SEATS=[66.65,70.05].flatMap(z=>[{x:45.20,z,yaw:Math.PI/2,exitX:46.28},{x:48.80,z,yaw:-Math.PI/2,exitX:47.72}]);
export const QUIET_PLANTS=[{x:41,z:73.10,w:1.25,d:1.85},{x:53,z:73.10,w:1.25,d:1.85},{x:41,z:63.8,w:1.25,d:1.85},{x:53,z:63.8,w:1.25,d:1.85},{x:47,z:73.72,w:4.4,d:.88}];
export const QUIET_CONTROL={x:44.2,z:63.55,w:.56,d:.52};
export const QUIET_LIGHTS=[41.05,52.95].flatMap(x=>[65.0,68.35,71.7].map(z=>({x,y:1.16,z})));
export function quietBlocks(){
 return [...QUIET_POOLS.map(b=>({...b,top:.38})),...QUIET_SEATS.map(p=>({x:p.x,z:p.z,w:.82,d:1.48,top:1.1})),...QUIET_PLANTS.map(p=>({...p,top:.72})),{...QUIET_CONTROL,top:1.1},
  ...[40.25,53.75].map(x=>({x,z:QUIET.z,w:.30,d:11.65,top:2.2})),
 ];
}
export function quietInside(p:{x:number;y:number;z:number}){const b=QUIET;return p.x>=b.x1&&p.x<=b.x2&&p.z>=b.z1&&p.z<=b.z2&&p.y>.4&&p.y<3.15;}
export function quietRouteClear(x:number,z:number,margin=.28){return !quietBlocks().some(b=>Math.abs(x-b.x)<=b.w/2+margin&&Math.abs(z-b.z)<=b.d/2+margin);}
export function quietDeckSurface(x:number,z:number){return quietInside({x,y:1.6,z})&&Math.abs(x-47)<=2.92&&z>=63.0&&z<=72.84?"wood":"tile";}
