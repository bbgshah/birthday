// New wing annexed to the west garden path, without changing the mansion.
export const CONSERVATORY_ROOM = "conservatory" as const;
export const CONSERVATORY = {
  x1:-8.5,x2:1.5,z1:-1.5,z2:12.5,
  x:-3.5,z:5.5,height:3.35,ridge:4.85,
} as const;
export const CONSERVATORY_ENTRY={x:CONSERVATORY.x2,z:CONSERVATORY.z,width:2.2} as const;
export const CONSERVATORY_LIGHT_Z=[1.85,5.5,9.15] as const;

export type ConservatoryWall={axis:"x"|"z";at:number;from:number;to:number};
export function conservatoryWalls():ConservatoryWall[]{
  const b=CONSERVATORY,d=CONSERVATORY_ENTRY;
  return [
    {axis:"x",at:b.z1,from:b.x1,to:b.x2},
    {axis:"x",at:b.z2,from:b.x1,to:b.x2},
    {axis:"z",at:b.x1,from:b.z1,to:b.z2},
    {axis:"z",at:b.x2,from:b.z1,to:d.z-d.width/2},
    {axis:"z",at:b.x2,from:d.z+d.width/2,to:b.z2},
  ];
}
