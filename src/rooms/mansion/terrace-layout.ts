import {CAMPUS_PLOTS,campusPlotEntrance} from "./campus-layout.ts";
export const TERRACE_ROOM="terrace" as const;
const plot=CAMPUS_PLOTS.terrace;
export const TERRACE={...plot,x:(plot.x1+plot.x2)/2,z:(plot.z1+plot.z2)/2,height:6.12} as const;
export const TERRACE_ENTRY=campusPlotEntrance("terrace",3.20);
export const TERRACE_CAPTURE=[47,1.65,53.1] as const;
export const TERRACE_SCREEN={x:47,z:47.16,width:8.80,height:4.95,bottom:.85} as const;
export const TERRACE_SEATS=[51.1,54.1].flatMap(z=>[42.9,44.65,49.35,51.1].map(x=>({x,z})));
export const TERRACE_CONSOLE={x:51.8,z:57.25,w:1.45,d:.68};
export const TERRACE_PLANTERS=[41,53].flatMap(x=>[49.2,52.75,56.0].map(z=>({x,z,w:.84,d:2.13})));
export const TERRACE_LIGHTS=[41.03,52.97].flatMap(x=>[49.1,52.75,56.2].map(z=>({x,z,y:2.22})));
export type TerraceBlock={x:number;z:number;w:number;d:number;bottom:number;top:number};
export function terraceBlocks():TerraceBlock[]{
 const s=TERRACE_SCREEN;
 return [
  {x:s.x,z:s.z-.13,w:s.width+.44,d:.53,bottom:0,top:TERRACE.height},
  ...TERRACE_SEATS.map(p=>({...p,w:1.05,d:1.50,bottom:0,top:1.25})),
  {...TERRACE_CONSOLE,bottom:0,top:1.10},
  ...TERRACE_PLANTERS.map(p=>({...p,bottom:0,top:.76})),
 ];
}
export function terraceInside(p:{x:number;y:number;z:number}){
 const b=TERRACE;
 return p.x>=b.x1&&p.x<=b.x2&&p.z>=b.z1&&p.z<=b.z2&&p.y>=.4&&p.y<3.0;
}
export function terraceRouteClear(x:number,z:number,margin=.28){
 return !terraceBlocks().some(b=>Math.abs(x-b.x)<=b.w/2+margin&&Math.abs(z-b.z)<=b.d/2+margin);
}
export function terraceBakeOccluders(){
 const s=TERRACE_SCREEN;return [{min:[s.x-s.width/2-.22,0,s.z-.395],max:[s.x+s.width/2+.22,TERRACE.height,s.z+.135]}] as const;
}
