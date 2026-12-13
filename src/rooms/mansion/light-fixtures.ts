import type { PointLight, SpotLight } from "three";

export const LIGHT_LAYERS = ["fixed", "bedroom", "studioCeiling", "studioStrip"] as const;
export type LightLayer = typeof LIGHT_LAYERS[number];
export type Fixture = (PointLight | SpotLight) & { userData: { bakeLayer?: LightLayer; panelSpan?: number } };

export function bakeFixture<T extends Fixture>(light: T, layer: LightLayer, panelSpan?: number) {
  light.userData.bakeLayer = layer;
  if (panelSpan) light.userData.panelSpan = panelSpan;
  return light;
}
