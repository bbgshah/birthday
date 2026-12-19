import { setDisplayReflectionMode } from "./display-glass";
import { bakedReflection } from "./baked-reflections";
import * as THREE from "three";
import { UPPER } from "./layout";
import type { Reflections } from "../../graphics-settings";

const finishes = {
  // Roughness and reflection strength for Baked and High.
  floor: [[.16, 1.08], [.11, 1.36]],
  wall: [[.49, .32], [.36, .48]],
  glass: [[.13, 1.24], [.09, 1.5]],
  finish: [[.22, 1.02], [.16, 1.28]],
  satin: [[.34, .56], [.26, .76]],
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
  const studioMeshes = new WeakSet<THREE.Object3D>();
  cinema.traverse(group => {
    if (group.userData.studioCapture) group.traverse(child => studioMeshes.add(child));
  });
  const materials = new Map<THREE.MeshStandardMaterial, Reflective>();
  for (const [root, zone] of [[estate, "estate"], [lift, "estate"], [cinema, "cinema"]] as const) root.traverse(object => {
    if (!(object as THREE.Mesh).isMesh) return;
    const source = (object as THREE.Mesh).material;
    for (const candidate of Array.isArray(source) ? source : [source]) {
      const material = candidate as THREE.MeshStandardMaterial;
      if (!material.isMeshStandardMaterial || materials.has(material)) continue;
      const metal = material.metalness >= .3;
      const polished = metal || (!material.transparent && material.roughness <= .36);
      const capture = studioMeshes.has(object) ? "studio" : zone;
      const kind = (zone === "cinema"
        ? material.userData.cinemaReflection ?? (material.transparent ? "glass" : polished || material.roughness < .66 ? "finish" : "")
        : material.userData.estateReflection ?? (polished ? "finish" : "")) as keyof typeof finishes;
      if (!Object.hasOwn(finishes, kind)) continue;
      let base = baseFinishes.get(material);
      if (!base) {
        base = { map: material.envMap ?? bakedReflection(capture), intensity: material.envMapIntensity, roughness: material.roughness };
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
          gain * Math.min(1, intensity / .6);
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
