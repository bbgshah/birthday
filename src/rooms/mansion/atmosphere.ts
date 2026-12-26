import {morningMist} from "./outdoor-model.ts";
import type { Color,Fog } from "three";
import { easeFogExposure,estateFogRange,outdoorFogZone } from "./atmosphere-model.ts";

// Changing the existing fog uniforms costs no new full-screen pass or
// geometry. Ease across the doorway to avoid a visible cut in the view.
export function estateAtmosphere(fog:Fog){
  let exposure:number|undefined;
  let near=fog.near,far=fog.far,nextClock=-Infinity,hour=12;
  return {
    step(zone:string|null,rain:number,dt:number){
      const outside=outdoorFogZone(zone);
      exposure=exposure===undefined?Number(outside):easeFogExposure(exposure,outside,dt);
      const now=Date.now();if(now>=nextClock){const d=new Date(now);hour=d.getHours()+d.getMinutes()/60+d.getSeconds()/3600;nextClock=now+1000;}
      const range=estateFogRange(rain,exposure,morningMist(hour,rain));
      const cityView=zone==="grounds"||zone==="foyer"||zone==="gallery"||/^L[2-5]$/.test(zone??"");
      near=cityView?range.near*6:range.near;far=cityView?range.far*12:range.far;
    },
    draw(sky:Color){
      fog.color.copy(sky);
      fog.near=near;fog.far=far;
    },
  };
}
