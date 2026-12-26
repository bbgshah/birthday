import type { PointLight, SpotLight } from "three";

export const LIGHT_LAYERS = ["fixed", "bedroom", "studioCeiling", "studioStrip", "foyerCove", "screen", "hallPendant"] as const;
export type LightLayer = typeof LIGHT_LAYERS[number];
export type Fixture = (PointLight | SpotLight) & { userData: { bakeLayer?: LightLayer; bakeLineEmitter?: {length:number;axis:[number,number,number]} } };

export function bakeFixture<T extends Fixture>(light: T, layer: LightLayer) {
  light.userData.bakeLayer = layer;
  return light;
}

// Emitter axis is in the fixture parent's local coordinates and matches the
// visible diffuser. Used only by the offline directional probe compiler.
export function bakeLineEmitter<T extends Fixture>(light:T,length:number,axis:[number,number,number]){
  if(!Number.isFinite(length)||length<=0||!axis.every(Number.isFinite)||Math.hypot(...axis)<1e-6)throw Error("Invalid baked linear emitter");
  light.userData.bakeLineEmitter={length,axis};return light;
}
