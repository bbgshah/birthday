import { setDisplayReflectionMode } from "./display-glass";
import { bakedReflection } from "./baked-reflections";
import * as THREE from "three";
import { UPPER } from "./layout";
import type { Reflections } from "../../graphics-settings";

const finishes = {
  // Roughness and reflection strength for Baked and High.
  floor: [[.21, .82], [.13, 1.28]],
  wall: [[.56, .23], [.39, .44]],
  glass: [[.15, 1.1], [.105, 1.48]],
  finish: [[.27, .72], [.19, 1.17]],
} as const;

// Renderer recovery reuses the scene materials, even if Off has cleared their maps.
const baseFinishes = new WeakMap<THREE.MeshStandardMaterial, {
  map: THREE.Texture | null;
  intensity: number;
  roughness: number;
}>();

export function createRoomReflections(estate: THREE.Group, cinema: THREE.Group, lift: THREE.Group) {
  type Reflective = { material: THREE.MeshStandardMaterial; kind: keyof typeof finishes; zone: "estate" | "cinema";
    map: THREE.Texture | null; intensity: number; roughness: number };
  const materials = new Map<THREE.MeshStandardMaterial, Reflective>();
  for (const [root, zone] of [[estate, "estate"], [lift, "estate"], [cinema, "cinema"]] as const) root.traverse(object => {
    if (!(object as THREE.Mesh).isMesh) return;
    const source = (object as THREE.Mesh).material;
    for (const candidate of Array.isArray(source) ? source : [source]) {
      const material = candidate as THREE.MeshStandardMaterial;
      if (!material.isMeshStandardMaterial || materials.has(material)) continue;
      const metal = material.metalness >= .3;
      const kind = (zone === "cinema"
        ? material.userData.cinemaReflection ?? (material.transparent ? "glass" : material.roughness < .66 ? "finish" : "")
        : material.userData.estateReflection ?? (metal ? "finish" : "")) as keyof typeof finishes;
      if (!Object.hasOwn(finishes, kind)) continue;
      let base = baseFinishes.get(material);
      if (!base) {
        base = { map: material.envMap ?? (metal || zone === "cinema" ? bakedReflection(zone) : null), intensity: material.envMapIntensity, roughness: material.roughness };
        baseFinishes.set(material, base);
      }
      materials.set(material, { material, kind, zone, ...base });
    }
  });

  const ground = bakedReflection("estate");
  const upper = bakedReflection("upper");
  const floorMaterials = Array.from(materials.values()).filter(entry =>
    entry.zone === "estate" && entry.map === ground);
  let upstairs = false;
  let mode: Reflections | undefined;
  return {
    setMode(quality: Reflections) {
      if (quality === mode) return;
      mode = quality;
      setDisplayReflectionMode(mode);
      for (const { material, map, intensity, roughness, kind, zone } of materials.values()) {
        const target = mode === "off" && material.metalness < .3 ? null :
          upstairs && zone === "estate" && map === ground ? upper : map;
        if (!!material.envMap !== !!target) material.needsUpdate = true;
        material.envMap = target;
        const [sharpness, gain] = finishes[kind][mode === "high" ? 1 : 0];
        material.roughness = mode === "off" || (kind === "glass" && roughness >= .4)
          ? roughness : Math.min(roughness, sharpness);
        material.envMapIntensity = mode === "off" ? intensity :
          Math.min(gain, intensity * (mode === "high" ? 1.18 : 1));
      }
    },
    update(eyeY: number) {
      // Shared finishes follow the occupied floor. Hysteresis avoids repeated
      // texture switches from head bob while walking on the staircase.
      const next = eyeY > UPPER + (upstairs ? -.25 : .25);
      if (next === upstairs) return;
      upstairs = next;
      for (const { material } of floorMaterials) {
        if (material.envMap) material.envMap = upstairs ? upper : ground;
      }
    },
  };
}
