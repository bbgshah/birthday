import {CAMPUS_PLOTS,campusPlotEntrance} from "./campus-layout.ts";
export const SPA_ROOM="spa" as const;
export const SPA={...CAMPUS_PLOTS.spa,x:-11,z:52.5,height:3.75} as const;
export const SPA_ENTRY=campusPlotEntrance("spa",2.6);
export const SPA_SAUNA={x1:-17.76,x2:-11.18,z1:46.74,z2:52.05,x:-14.47,z:49.395,doorX:-12.55} as const;
export const SPA_STEAM={x1:-10.82,x2:-4.24,z1:46.74,z2:52.05,x:-7.53,z:49.395,doorX:-9.45} as const;
export const SPA_CAPTURE=[-11,1.65,55.1] as const;
export const SPA_SEATS=[
 {x:-16.50,z:47.82,y:1.48,outZ:49.65,room:"sauna"},
 {x:-15.05,z:47.82,y:1.48,outZ:49.65,room:"sauna"},
 {x:-13.60,z:47.82,y:1.48,outZ:49.65,room:"sauna"},
 {x:-8.70,z:47.58,y:1.18,outZ:48.92,room:"steam"},
 {x:-7.25,z:47.58,y:1.18,outZ:48.92,room:"steam"},
 {x:-5.80,z:47.58,y:1.18,outZ:48.92,room:"steam"},
 {x:-16.60,z:55.55,y:1.16,outZ:54.20,room:"lounge"},
 {x:-15.25,z:55.55,y:1.16,outZ:54.20,room:"lounge"},
 {x:-8.10,z:55.55,y:1.16,outZ:54.20,room:"lounge"},
 {x:-6.75,z:55.55,y:1.16,outZ:54.20,room:"lounge"},
] as const;
export const SPA_LIGHTS=[
 {x:-15.1,y:2.86,z:47.16,length:4.7,kelvin:0xffbf7f,power:11,range:3.8},
 {x:-14.5,y:3.20,z:50.6,length:4.6,kelvin:0xffd3a0,power:13,range:4.0},
 {x:-7.5,y:3.24,z:47.23,length:5.2,kelvin:0xbad9d6,power:13,range:4.3},
 {x:-7.5,y:3.24,z:50.6,length:4.6,kelvin:0xf4ead2,power:13,range:4.0},
 {x:-15.15,y:3.36,z:54.5,length:3.9,kelvin:0xffd8a2,power:14,range:4.4},
 {x:-6.85,y:3.36,z:54.5,length:3.9,kelvin:0xffd8a2,power:14,range:4.4},
 {x:-11,y:3.36,z:57.0,length:4.2,kelvin:0xffefce,power:15,range:4.6},
] as const;
export type SpaBounds={x1:number;x2:number;z1:number;z2:number};
export function inSpa(b:SpaBounds,x:number,z:number,margin=0){return x>b.x1+margin&&x<b.x2-margin&&z>b.z1+margin&&z<b.z2-margin;}
export function spaWallSpans(x1:number,x2:number,doorX:number,width:number){
 return [{from:x1,to:doorX-width/2},{from:doorX+width/2,to:x2}];
}
export function spaSteamBudget(mobile:boolean){return mobile?{count:5,hz:13,texture:64}:{count:11,hz:22,texture:128};}
export function spaSteamPuff(i:number,t:number){
 const phase=((t*.19+i*.317)%1+1)%1;
 const x=SPA_STEAM.x+.95*Math.sin(i*4.2)+.34*Math.sin(t*.29+i*8.1);
 const z=SPA_STEAM.z+.73*Math.cos(i*3.04)+.18*Math.sin(t*.2+i);
 return {x,z,y:.62+phase*1.53,size:.54+phase*.79,opacity:Math.sin(Math.PI*phase)*.09};
}
