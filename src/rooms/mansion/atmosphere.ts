import type { Color,Fog } from "three";
import { easeFogExposure,estateFogRange,outdoorFogZone } from "./atmosphere-model.ts";

// Changing the existing fog uniforms costs no new full-screen pass or
// geometry. Ease across the doorway to avoid a visible cut in the view.
export function estateAtmosphere(fog:Fog){
  let exposure:number|undefined;
  let near=fog.near,far=fog.far;
  return {
    step(zone:string|null,rain:number,dt:number){
      const outside=outdoorFogZone(zone);
      exposure=exposure===undefined?Number(outside):easeFogExposure(exposure,outside,dt);
      const range=estateFogRange(rain,exposure);
      near=range.near;far=range.far;
    },
    draw(sky:Color){
      fog.color.copy(sky);
      fog.near=near;fog.far=far;
    },
  };
}
