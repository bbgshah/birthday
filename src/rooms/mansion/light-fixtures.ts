import type { PointLight, SpotLight } from "three";

export const LIGHT_LAYERS = ["fixed", "bedroom", "studioCeiling", "studioStrip", "foyerCove", "screen", "hallPendant"] as const;
export type LightLayer = typeof LIGHT_LAYERS[number];
export type Fixture = (PointLight | SpotLight) & { userData: { bakeLayer?: LightLayer } };

export function bakeFixture<T extends Fixture>(light: T, layer: LightLayer) {
  light.userData.bakeLayer = layer;
  return light;
}
