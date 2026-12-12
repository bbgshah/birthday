import * as THREE from "three";
import { CORE, SUITES, UPPER } from "./layout";
import { applyWorldDaylight } from "./sunlight";

const finishes = {
  // Roughness and reflection intensity for RT, then the stronger PT treatment.
  floor: [[.21, .82], [.13, 1.28]],
  wall: [[.56, .23], [.39, .44]],
  glass: [[.12, .95], [.075, 1.48]],
  finish: [[.27, .72], [.19, 1.17]],
} as const;

const envChunk = THREE.ShaderChunk.envmap_physical_pars_fragment;
const worldReflection = "reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );";
// A live probe affects specular radiance only. Diffuse bounce is fixed by the world-lighting shader.
const localizedEnv = envChunk
  .replace("return PI * envMapColor.rgb * envMapIntensity;", "return vec3(0.0);")
  .replace(worldReflection, worldReflection + `
  if (mansionProbeReady > .5) {
    vec3 p = vDaylightPosition;
    vec3 edge = min(p - mansionProbeMin, mansionProbeMax - p);
    if (min(edge.x, min(edge.y, edge.z)) > 0.0) {
      vec3 signDir = step(0.0, reflectVec);
      vec3 safeDir = mix(-1.0, 1.0, signDir) * max(abs(reflectVec), vec3(0.0001));
      vec3 plane = mix(mansionProbeMin, mansionProbeMax, signDir);
      vec3 t = (plane - p) / safeDir;
      vec3 direction = p + min(t.x, min(t.y, t.z)) * reflectVec - mansionProbePosition;
      reflectVec = normalize(direction);
    }
  }
`);

export function createEstateReflections(root: THREE.Group, renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
  const materials = new Map<THREE.MeshStandardMaterial, {
    kind: keyof typeof finishes;
    map: THREE.Texture | null;
    intensity: number;
    roughness: number;
  }>();
  const ready = { value: 0 };
  const glassFresnel = { value: 0 };
  const probe = { value: new THREE.Vector3() };
  const min = { value: new THREE.Vector3() };
  const max = { value: new THREE.Vector3() };
  root.traverse(object => {
    if (!(object as THREE.Mesh).isMesh) return;
    const material = (object as THREE.Mesh).material;
    for (const candidate of Array.isArray(material) ? material : [material]) {
      const m = candidate as THREE.MeshStandardMaterial;
      if (!m.isMeshStandardMaterial) continue;
      const kind = m.userData.estateReflection as keyof typeof finishes;
      if (!Object.hasOwn(finishes, kind) || materials.has(m)) continue;
      materials.set(m, { kind, map: m.envMap, intensity: m.envMapIntensity, roughness: m.roughness });
      applyWorldDaylight(m);
      const compile = m.onBeforeCompile;
      const key = m.customProgramCacheKey();
      m.onBeforeCompile = function (shader: Parameters<THREE.Material["onBeforeCompile"]>[0], render: THREE.WebGLRenderer) {
        compile.call(this, shader, render);
        Object.assign(shader.uniforms, { mansionProbeReady: ready, mansionProbePosition: probe, mansionProbeMin: min, mansionProbeMax: max, mansionGlassFresnel: glassFresnel });
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", "#include <common>\nuniform float mansionProbeReady, mansionGlassFresnel;\nuniform vec3 mansionProbePosition, mansionProbeMin, mansionProbeMax;")
          .replace("#include <envmap_physical_pars_fragment>", localizedEnv);
        if (kind === "glass") {
          shader.fragmentShader = shader.fragmentShader.replace("#include <opaque_fragment>", `
          float glassEdge = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 4.0);
          diffuseColor.a = mix(diffuseColor.a, min(0.74, diffuseColor.a + mansionGlassFresnel), glassEdge);
          #include <opaque_fragment>`);
        }
      };
      m.customProgramCacheKey = () => key + ":estate-probe";
    }
  });

  let targets: THREE.WebGLCubeRenderTarget[] = [];
  const cube = new THREE.CubeCamera(.12, 90, new THREE.WebGLCubeRenderTarget(1));
  cube.renderTarget.dispose();
  const sample = new THREE.Vector3();
  const eyeAtCapture = new THREE.Vector3();
  let selected = "", captured = "", face = -1, write = 0, mode = -1, resolution = 0;
  let refresh = 0, settle = 0;
  function reset() {
    for (const [m, base] of materials) {
      m.envMap = base.map;
      m.envMapIntensity = base.intensity;
      m.roughness = base.roughness;
    }
    ready.value = 0;
    face = -1;
    selected = captured = "";
  }
  return {
    setMode(path: boolean, enabled: boolean) {
      const next = enabled ? Number(path) : -1;
      if (next === mode) return;
      mode = next;
      glassFresnel.value = mode < 0 ? 0 : mode === 1 ? .24 : .13;
      if (mode >= 0) return;
      reset();
      targets.forEach(t => t.dispose());
      targets = [];
      resolution = 0;
    },
    update(camera: THREE.Camera, zone: string | null, now: number, mobile: boolean, moving: boolean, cubeLimit: number) {
      if (mode < 0 || zone === "elevator" || !zone) return;
      const room = SUITES.find(r => r.id === zone);
      const outside = zone === "grounds";
      const key = room?.id ?? (outside ? "grounds" : camera.position.y > UPPER + .5 ? "gallery" : "foyer");
      const size = Math.min(cubeLimit, mobile ? mode ? 128 : 64 : mode ? 256 : 128);
      if (resolution !== size) {
        reset();
        targets.forEach(t => t.dispose());
        targets = [0, 1].map(() => new THREE.WebGLCubeRenderTarget(size, { minFilter: THREE.LinearFilter }));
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
      for (const [m, base] of materials) {
        const [roughness, intensity] = finishes[base.kind][mode];
        m.roughness = Math.min(base.roughness, roughness);
        m.envMap = target.texture;
        m.envMapIntensity = intensity;
      }
      const bounds = room ?? CORE;
      probe.value.copy(sample);
      min.value.set(bounds.x1, room ? UPPER : -.015, bounds.z1);
      max.value.set(bounds.x2, 8.69, bounds.z2);
      ready.value = outside ? 0 : 1;
      write = 1 - write;
      captured = key;
      refresh = now + (mobile ? 3200 : 1500);
      face = -1;
    },
  };
}
