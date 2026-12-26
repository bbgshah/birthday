// An open-air night garden on the previously empty north-west lawn.
export const OBSERVATORY_ROOM="observatory" as const;
export const OBSERVATORY={x1:-8.5,x2:1.5,z1:-29,z2:-14.5,x:-3.5,z:-21.75,height:3.25} as const;
export const OBSERVATORY_ENTRY={x:OBSERVATORY.x2,z:-20.55,width:2.6} as const;
export const OBSERVATORY_PATH={x:7.75,z:OBSERVATORY_ENTRY.z,width:12.5,depth:2.5} as const;
export const OBSERVATORY_TELESCOPE={x:-.35,z:-26.1,y:1.46} as const;
export const OBSERVATORY_SEATS=[-26.65,-23.4,-20.15,-16.9].map(z=>({x:-6.05,z}));
export const OBSERVATORY_SKY_SEAT={x:-.7,z:-24.05} as const;
export const OBSERVATORY_LAMPS=[-26.6,-22.3,-18.1,-15.5].map(z=>({x:-7.65,z,y:2.8}));
export type Rail={axis:"x"|"z";at:number;from:number;to:number};
export function observatoryRails():Rail[]{
  const b=OBSERVATORY,d=OBSERVATORY_ENTRY;
  return [
    {axis:"x",at:b.z1,from:b.x1,to:b.x2},
    {axis:"x",at:b.z2,from:b.x1,to:b.x2},
    {axis:"z",at:b.x1,from:b.z1,to:b.z2},
    {axis:"z",at:b.x2,from:b.z1,to:d.z-d.width/2},
    {axis:"z",at:b.x2,from:d.z+d.width/2,to:b.z2},
  ];
}
