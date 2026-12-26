// Metric placement of the custom fictional estate, on a real mapped West Village block.
export const MANSION_LOT={x1:0,x2:36,z1:-14,z2:28} as const;
export const MANSION_ENTRY={x:18,y:1.6,z:25} as const;
export const CITY_SITE={x:3778,z:2241,y:4.9,theta:Math.atan2(24,112)} as const;
export const CITY_STREET_ENTRY={x:18,z:33} as const;
export type GroundPoint={x:number;z:number};
export function estateToCity(x:number,z:number):GroundPoint{
  const c=Math.cos(CITY_SITE.theta),s=Math.sin(CITY_SITE.theta);
  return {x:CITY_SITE.x+(x-18)*c+(z-5)*s,z:CITY_SITE.z-(x-18)*s+(z-5)*c};
}
export function cityToEstate(x:number,z:number):GroundPoint{
  const c=Math.cos(CITY_SITE.theta),s=Math.sin(CITY_SITE.theta),dx=x-CITY_SITE.x,dz=z-CITY_SITE.z;
  return {x:18+dx*c-dz*s,z:5+dx*s+dz*c};
}
export const cityStart=estateToCity(CITY_STREET_ENTRY.x,CITY_STREET_ENTRY.z);
export function withinProperty(x:number,z:number,margin=0){
  const p=cityToEstate(x,z);
  return p.x>=MANSION_LOT.x1-margin&&p.x<=MANSION_LOT.x2+margin&&p.z>=MANSION_LOT.z1-margin&&p.z<=MANSION_LOT.z2+margin;
}
export function onApproach(x:number,z:number){
  const p=cityToEstate(x,z);
  return Math.abs(p.x-18)<2.3&&p.z>=27.8&&p.z<=33.3;
}

export function estateGateExit(x:number,y:number,z:number){return z>=27.65&&z<=29&&Math.abs(x-MANSION_ENTRY.x)<1.75&&Math.abs(y-MANSION_ENTRY.y)<.65}
export function cityGateReturn(before:GroundPoint,after:GroundPoint){const a=cityToEstate(before.x,before.z),b=cityToEstate(after.x,after.z);return a.z>=28.2&&b.z<28.2&&Math.abs(b.x-MANSION_ENTRY.x)<1.75}
