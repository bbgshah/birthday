export type RainShelter={x1:number;x2:number;z1:number;z2:number;roof:number};
export function rainBudget(mobile:boolean,quality:string){
  if(mobile)return quality==="low"?120:210;
  return quality==="ultra"?880:quality==="high"?680:quality==="med"?430:300;
}
export function easeRain(amount:number,raining:boolean,dt:number){
  const target=Number(raining);
  const result=amount+(target-amount)*(1-Math.exp(-Math.max(0,Math.min(.25,Number.isFinite(dt)?dt:0))*2.8));
  return Math.abs(target-result)<.003?target:result;
}
export function rainSheltered(x:number,y:number,z:number,shelters:readonly RainShelter[]){
  return shelters.some(b=>x>=b.x1&&x<=b.x2&&z>=b.z1&&z<=b.z2&&y<b.roof);
}
export function rainyDayStrength(strength:number,amount:number){
  return strength*(1-.53*Math.max(0,Math.min(1,amount)));
}
