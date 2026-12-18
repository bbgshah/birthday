import { setDisplayReflectionMode } from "./display-glass";
import { bakedReflection } from "./baked-reflections";
import * as THREE from "three";
import { CubeRenderTarget, type WebGPURenderer } from "three/webgpu";
import type { Reflections } from "../../graphics-settings";

const finishes = {
  // Roughness and reflection strength for Live and High.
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

export function createRoomReflections(estate: THREE.Group, cinema: THREE.Group, lift: THREE.Group, renderer: WebGPURenderer, scene: THREE.Scene, mobile: boolean) {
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

  type Capture = { targets: CubeRenderTarget[]; write: number; refresh: number; position: THREE.Vector3 };
  const captures = new Map<"estate" | "cinema", Capture>();
  const cube = new THREE.CubeCamera(.12, 90, new CubeRenderTarget(1));
  cube.renderTarget.dispose();
  const sample = new THREE.Vector3();
  let selected: "estate" | "cinema" | undefined;
  let face = -1, mode: Reflections = "off", settle = 0;
  let initialized = false;
  function reset() {
    for (const { material, map, intensity, roughness } of materials.values()) {
      const target = mode === "off" && material.metalness < .3 ? null : map;
      if (material.envMap !== target) {
        material.envMap = target;
        material.needsUpdate = true;
      }
      material.envMapIntensity = intensity;
      material.roughness = roughness;
    }
    face = -1;
    selected = undefined;
  }
  return {
    setMode(quality: Reflections) {
      if (initialized && quality === mode) return;
      initialized = true;
      mode = quality;
      setDisplayReflectionMode(mode);
      reset();
      for (const capture of captures.values()) capture.targets.forEach(target => target.dispose());
      captures.clear();
      if (mode !== "off" && (mobile || mode === "baked")) {
        for (const { material, kind, roughness, intensity } of materials.values()) {
          const [sharpness, gain] = finishes[kind][mode === "high" ? 1 : 0];
          material.roughness = kind === "glass" && roughness >= .4 ? roughness : Math.min(roughness, sharpness);
          material.envMapIntensity = Math.min(gain, intensity * (mode === "high" ? 1.18 : 1));
        }
      }
    },
    update(camera: THREE.Camera, zone: string | null, now: number, moving: boolean) {
      if ((mode !== "live" && mode !== "high") || mobile) return;
      if (zone === "elevator" || zone === "archive" || zone === "L1" || !zone) {
        selected = undefined;
        face = -1;
        return;
      }
      const inCinema = zone === "auditorium";
      const key = inCinema ? "cinema" : "estate";
      if (key !== selected) {
        selected = key;
        settle = now + 2100;
        face = -1;
      }
      // Never publish a cube assembled across two camera positions.
      if (moving) { settle = now + 2100; face = -1; return; }
      if (face >= 0 && sample.distanceToSquared(camera.position) > .0025) face = -1;
      if (now < settle) return;
      let capture = captures.get(key);
      if (!capture) {
        const size = mode === "high" ? 128 : 64;
        capture = { targets: [0, 1].map(() => new CubeRenderTarget(size, { minFilter: THREE.LinearFilter })),
          write: 0, refresh: 0, position: new THREE.Vector3() };
        captures.set(key, capture);
      }
      if (face < 0) {
        if (now < capture.refresh && camera.position.distanceToSquared(capture.position) < 16) return;
        sample.copy(camera.position);
        cube.position.copy(sample);
        if (cube.coordinateSystem !== renderer.coordinateSystem) {
          cube.coordinateSystem = renderer.coordinateSystem;
          cube.updateCoordinateSystem();
        }
        cube.updateMatrixWorld(true);
        face = 0;
      }

      const target = capture.targets[capture.write];
      const previous = renderer.getRenderTarget(), oldFace = renderer.getActiveCubeFace(), oldMip = renderer.getActiveMipmapLevel();
      const oldXR = renderer.xr.enabled;
      renderer.xr.enabled = false;
      try {
        renderer.setRenderTarget(target, face);
        renderer.render(scene, cube.children[face] as THREE.Camera);
      } finally {
        renderer.setRenderTarget(previous, oldFace, oldMip);
        renderer.xr.enabled = oldXR;
      }
      if (++face < 6) return;

      target.texture.needsPMREMUpdate = true;
      for (const { material, kind, zone: materialZone, roughness } of materials.values()) {
        if (materialZone !== key) continue;
        const [sharpness, intensity] = finishes[kind][mode === "high" ? 1 : 0];
        material.roughness = kind === "glass" && roughness >= .4 ? roughness : Math.min(roughness, sharpness);
        if (material.envMap !== target.texture) {
          const needsVariant = !material.envMap;
          material.envMap = target.texture;
          if (needsVariant) material.needsUpdate = true;
        }
        material.envMapIntensity = intensity;
      }
      capture.write = 1 - capture.write;
      capture.position.copy(sample);
      capture.refresh = now + 15000;
      face = -1;
    },
  };
}
