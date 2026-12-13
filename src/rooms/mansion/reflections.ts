import * as THREE from "three";
import { CubeRenderTarget, type WebGPURenderer } from "three/webgpu";
import { SUITES, UPPER } from "./layout";
import type { Reflections } from "../../graphics-settings";

const finishes = {
  // Roughness and reflection strength for Live and High.
  floor: [[.21, .82], [.13, 1.28]],
  wall: [[.56, .23], [.39, .44]],
  glass: [[.12, .95], [.075, 1.48]],
  finish: [[.27, .72], [.19, 1.17]],
} as const;

export function createRoomReflections(estate: THREE.Group, cinema: THREE.Group, renderer: WebGPURenderer, scene: THREE.Scene) {
  type Reflective = { material: THREE.MeshStandardMaterial; kind: keyof typeof finishes; cinema: boolean;
    map: THREE.Texture | null; intensity: number; roughness: number };
  const materials = new Map<THREE.MeshStandardMaterial, Reflective>();
  for (const root of [estate, cinema]) root.traverse(object => {
    if (!(object as THREE.Mesh).isMesh) return;
    const source = (object as THREE.Mesh).material;
    for (const candidate of Array.isArray(source) ? source : [source]) {
      const material = candidate as THREE.MeshStandardMaterial;
      if (!material.isMeshStandardMaterial || materials.has(material)) continue;
      const inCinema = root === cinema;
      const kind = (inCinema
        ? material.transparent ? "glass" : material.roughness < .66 ? "finish" : ""
        : material.userData.estateReflection) as keyof typeof finishes;
      if (!Object.hasOwn(finishes, kind)) continue;
      materials.set(material, { material, kind, cinema: inCinema, map: material.envMap,
        intensity: material.envMapIntensity, roughness: material.roughness });
    }
  });

  let targets: CubeRenderTarget[] = [];
  const cube = new THREE.CubeCamera(.12, 90, new CubeRenderTarget(1));
  cube.renderTarget.dispose();
  const sample = new THREE.Vector3();
  const eyeAtCapture = new THREE.Vector3();
  let selected = "", captured = "", face = -1, write = 0, mode = -1, resolution = 0;
  let refresh = 0, settle = 0;
  function reset() {
    for (const { material, map, intensity, roughness } of materials.values()) {
      if (material.envMap !== map) { material.envMap = map; material.needsUpdate = true; }
      material.envMapIntensity = intensity;
      material.roughness = roughness;
    }
    face = -1;
    selected = captured = "";
  }
  return {
    setMode(quality: Reflections) {
      const next = quality === "off" ? -1 : quality === "high" ? 1 : 0;
      if (next === mode) return;
      mode = next;
      if (mode >= 0) { refresh = 0; return; }
      reset();
      targets.forEach(t => t.dispose());
      targets = [];
      resolution = 0;
    },
    update(camera: THREE.Camera, zone: string | null, now: number, mobile: boolean, moving: boolean) {
      if (mode < 0 || zone === "elevator" || !zone) return;
      const inCinema = zone === "auditorium";
      const room = SUITES.find(r => r.id === zone);
      const outside = zone === "grounds";
      const key = inCinema ? zone : room?.id ?? (outside ? "grounds" : camera.position.y > UPPER + .5 ? "gallery" : "foyer");
      const size = mobile ? mode ? 128 : 64 : mode ? 256 : 128;
      if (resolution !== size) {
        reset();
        targets.forEach(t => t.dispose());
        targets = [0, 1].map(() => new CubeRenderTarget(size, { minFilter: THREE.LinearFilter }));
        resolution = size;
        write = 0;
      }
      if (key !== selected) {
        if (captured && captured !== key) reset();
        selected = key;
        settle = now + 230;
        face = -1;
      }
      if (now < settle || mobile && moving && face < 0) return;
      if (face < 0) {
        if (captured === key && now < refresh) return;
        const movement = camera.position.distanceToSquared(eyeAtCapture);
        if (captured === key && movement < .75 && now < refresh + 4700) return;
        eyeAtCapture.copy(camera.position);
        sample.copy(camera.position);
        if (room) sample.set((room.x1 + room.x2) / 2, UPPER + 1.55, (room.z1 + room.z2) / 2);
        cube.position.copy(sample);
        if (cube.coordinateSystem !== renderer.coordinateSystem) {
          cube.coordinateSystem = renderer.coordinateSystem;
          cube.updateCoordinateSystem();
        }
        cube.updateMatrixWorld(true);
        face = 0;
      }

      const target = targets[write];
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
      for (const { material, kind, cinema: isCinema, roughness } of materials.values()) {
        if (isCinema !== inCinema) continue;
        const [sharpness, intensity] = finishes[kind][mode];
        material.roughness = Math.min(roughness, sharpness);
        if (material.envMap !== target.texture) { material.envMap = target.texture; material.needsUpdate = true; }
        material.envMapIntensity = intensity;
      }
      write = 1 - write;
      captured = key;
      refresh = now + (mobile ? 3200 : 1500);
      face = -1;
    },
  };
}
