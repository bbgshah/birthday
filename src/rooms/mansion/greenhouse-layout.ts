// Detached north lawn greenhouse. Keep the existing rear tree row,
// observatory path, library, plant beds and every mansion wall in place.
export const GREENHOUSE_ROOM="greenhouse" as const;
export const GREENHOUSE={x1:4.2,x2:13.8,z1:-31.2,z2:-23.7,x:9.0,z:-27.45,height:3.16,ridge:4.62} as const;
export const GREENHOUSE_ENTRY={x:GREENHOUSE.x,z:GREENHOUSE.z2,width:2.5} as const;
// Join the north edge of the existing observatory path at z=-21.8.
export const GREENHOUSE_PATH={x:9.55,z:-22.745,width:3.54,depth:1.93,
  fromX:GREENHOUSE_ENTRY.x,toX:10.10,z1:GREENHOUSE_ENTRY.z-.01,z2:-21.78,walkWidth:2.4} as const;
export function greenhousePathX(z:number){
  const p=GREENHOUSE_PATH,t=Math.max(0,Math.min(1,(z-p.z1)/(p.z2-p.z1)));
  return p.fromX+(p.toX-p.fromX)*t;
}
export const GREENHOUSE_BEDS=[
  {x:6.25,z:-29.0,width:2.58,depth:2.22,species:"monstera"},
  {x:11.75,z:-29.0,width:2.58,depth:2.22,species:"fern"},
  {x:6.25,z:-25.75,width:2.58,depth:2.22,species:"orchid"},
  {x:11.75,z:-25.75,width:2.58,depth:2.22,species:"succulent"},
] as const;
export type GreenhouseSpecies=typeof GREENHOUSE_BEDS[number]["species"];
export const GREENHOUSE_SEATS=[{x:8.55,z:-30.52},{x:9.45,z:-30.52}] as const;
export const GREENHOUSE_BENCH={x:GREENHOUSE.x,z:-30.57,width:1.98,depth:.74} as const;
export const GREENHOUSE_PANEL={x:11.3,z:-24.06,y:1.18} as const;
export const GREENHOUSE_TANK={x:4.65,z:-30.62,radius:.38} as const;
export const GREENHOUSE_LIGHTS=GREENHOUSE_BEDS.map(b=>({x:b.x,z:b.z,y:2.86,power:7.5,range:3.6}));
export const GREENHOUSE_CAPTURE=[GREENHOUSE.x,1.62,GREENHOUSE.z] as const;
export type GreenhouseWall={axis:"x"|"z";at:number;from:number;to:number};
export function greenhouseWalls():GreenhouseWall[]{
  const b=GREENHOUSE,e=GREENHOUSE_ENTRY;
  return [
    {axis:"x",at:b.z1,from:b.x1,to:b.x2},
    {axis:"x",at:b.z2,from:b.x1,to:e.x-e.width/2},
    {axis:"x",at:b.z2,from:e.x+e.width/2,to:b.x2},
    {axis:"z",at:b.x1,from:b.z1,to:b.z2},
    {axis:"z",at:b.x2,from:b.z1,to:b.z2},
  ];
}
export function greenhousePlantBudget(mobile:boolean){
  return mobile?{bladeSegments:7,fernPairs:6,fernFronds:5,broadLeaves:7,orchidFlowers:3,succulentLeaves:9,drops:24}:{
    bladeSegments:12,fernPairs:9,fernFronds:8,broadLeaves:11,orchidFlowers:5,succulentLeaves:15,drops:52};
}
