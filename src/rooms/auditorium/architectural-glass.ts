import {DoubleSide,MeshPhysicalMaterial} from "three";
import {GLAZING} from "../mansion/glazing-profile.ts";

/** Warm-tinted cinema balustrades and studio vision panes. The authored
 * standard-material capture inputs stay unchanged; fixture conversion opts
 * into shared thin-sheet optics only at runtime. */
export function auditoriumGlass(){
  const {ior,grazing,clearcoat,clearcoatRoughness}=GLAZING.vision;
  return new MeshPhysicalMaterial({
    color:0xd9c8b0,transparent:true,opacity:.17,roughness:.13,metalness:0,
    depthWrite:false,side:DoubleSide,forceSinglePass:true,
    ior,clearcoat,clearcoatRoughness,
    userData:{glazing:"vision",glazingGrazing:grazing,architecturalGlazing:true},
  });
}
