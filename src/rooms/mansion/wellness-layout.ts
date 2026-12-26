// Detached east-garden pavilion, clear of the existing mansion, paths and
// the perimeter tree row. The room and pool retain the usual ground floor.
export const WELLNESS_ROOM="wellness" as const;
export const WELLNESS={
  x1:37.5,x2:49.5,z1:-25,z2:-10,x:43.5,z:-17.5,height:3.72,
} as const;
export const WELLNESS_ENTRY={x:WELLNESS.x,z:WELLNESS.z2,width:2.6} as const;
export const WELLNESS_POOL={x:WELLNESS.x,z:-20.1,width:6.1,depth:4.35,height:.67} as const;
export const WELLNESS_PATH={x:WELLNESS_ENTRY.x,z:-7.15,width:2.8,depth:5.7} as const;
export const WELLNESS_LIGHT_Z=[-21.5,-17.6,-13.2] as const;
type Wall={axis:"x"|"z";at:number;from:number;to:number;solid?:boolean};
export function wellnessWalls():Wall[]{
  const b=WELLNESS,d=WELLNESS_ENTRY;
  return [
    {axis:"x",at:b.z1,from:b.x1,to:b.x2,solid:true},
    {axis:"x",at:b.z2,from:b.x1,to:d.x-d.width/2},
    {axis:"x",at:b.z2,from:d.x+d.width/2,to:b.x2},
    {axis:"z",at:b.x1,from:b.z1,to:b.z2},
    {axis:"z",at:b.x2,from:b.z1,to:b.z2},
  ];
}
