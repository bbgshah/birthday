import { ACESFilmicToneMapping, HalfFloatType, LinearSRGBColorSpace, SRGBColorSpace, WebGPUCoordinateSystem } from "three";
import type { Camera, Mesh, MeshStandardMaterial, Object3D, RenderTarget, Scene, Texture } from "three";
import { RenderPipeline, WebGPURenderer } from "three/webgpu";
import { pass } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { createRenderBacklog } from "../video-render";
import type { Reflections } from "../graphics-settings";

type Display = { mode?: number; extOK?: boolean | null; p3?: boolean; mobile: boolean; forceWebGL?: boolean };

export async function createRoomRenderer(canvas: HTMLCanvasElement, display: Display) {
  let forceWebGL = Boolean(display.forceWebGL);
  try { forceWebGL ||= sessionStorage.getItem("mansion-gpu-reset") === "1"; } catch { /* storage may be unavailable */ }
  const canHDR = Boolean(!forceWebGL && navigator.gpu && display.mode && display.extOK !== false);
  const renderer = new WebGPURenderer({
    canvas,
    forceWebGL,
    alpha: false,
    // Resolve geometry edges before display or bloom, without accumulating previous frames.
    antialias: true,
    samples: 4,
    powerPreference: "high-performance",
    ...(canHDR ? { outputType: HalfFloatType } : {}),
  });
  await renderer.init();
  const native = renderer.coordinateSystem === WebGPUCoordinateSystem;
  const hdr = native && canHDR;
  renderer.outputColorSpace = hdr ? LinearSRGBColorSpace : SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = .96;
  canvas.dataset.renderer = native ? "webgpu" : "webgl2";
  let queue: GPUQueue | undefined;
  if (native) {
    const context = renderer.getContext() as GPUCanvasContext;
    const current = context.getConfiguration?.();
    if (display.mobile) queue = current?.device.queue;
    if (current && display.p3) {
      try { context.configure({ ...current, colorSpace: "display-p3" }); } catch { /* use the renderer's default gamut */ }
    }
  }
  const status = { renderer, hdr, native, backlog: createRenderBacklog(queue), lost: false };
  const onLost = renderer.onDeviceLost.bind(renderer);
  renderer.onDeviceLost = info => {
    onLost(info);
    status.lost = true;
    if (native) {
      try { sessionStorage.setItem("mansion-gpu-reset", "1"); } catch { /* storage may be unavailable */ }
    }
    const label = document.querySelector<HTMLElement>("#hint");
    if (label) {
      label.textContent = native ? "Switching to WebGL 2 after a graphics reset…" : "The graphics device reset. Reload to resume.";
      label.style.opacity = "1";
    }
  };
  return status;
}

// Include surface relief and gloss, which can shimmer even when the base color is filtered.
export function applyTextureFiltering(scene: Scene, renderer: WebGPURenderer, requested: number) {
  const level = Math.max(1, Math.min(requested || 1, renderer.getMaxAnisotropy()));
  const textures = new Set<Texture>();
  const materials = new Set<MeshStandardMaterial>();
  scene.traverse(object => {
    const material = (object as Mesh).material;
    if (!material) return;
    if (Array.isArray(material)) {
      for (const item of material) materials.add(item as MeshStandardMaterial);
    } else materials.add(material as MeshStandardMaterial);
  });
  for (const m of materials) {
    for (const map of [m.map, m.emissiveMap, m.normalMap, m.bumpMap, m.roughnessMap, m.metalnessMap]) {
      if (map?.generateMipmaps && !map.isRenderTargetTexture) textures.add(map);
    }
  }
  for (const texture of textures) {
    if (texture.anisotropy === level) continue;
    texture.anisotropy = level;
    texture.needsUpdate = true;
  }
}

function createBloom(renderer: WebGPURenderer, scene: Scene, camera: Camera, mobile: boolean) {
  const main = pass(scene, camera, { samples: renderer.samples });
  main.renderTarget.samples = renderer.samples;
  // A soft knee confines the halo to luminous fixtures and bright reflections.
  const highlights = bloom(main.getTextureNode(), .24, .46, 1.06);
  highlights.smoothWidth.value = .36;
  highlights.setResolutionScale(mobile ? .25 : .5);
  const pipeline = new RenderPipeline(renderer, main.add(highlights));
  return {
    target: main.renderTarget,
    render: () => pipeline.render(),
    dispose() {
      pipeline.dispose();
      highlights.dispose();
      main.dispose();
    },
  };
}

export function roomEffects(renderer: WebGPURenderer, scene: Scene, camera: Camera, mobile: boolean) {
  let effect: ReturnType<typeof createBloom> | undefined;
  let available = true;
  const getBloom = () => effect ??= createBloom(renderer, scene, camera, mobile);
  function dispose() {
    effect?.dispose();
    effect = undefined;
  }
  function draw(quality: Reflections) {
    if (quality === "high" && available) {
      try {
        getBloom().render();
        return;
      } catch (error) {
        available = false;
        renderer.setRenderTarget(null);
        dispose();
        console.warn("Room bloom unavailable", error);
      }
    }
    renderer.render(scene, camera);
  }
  return { draw, dispose, get bloomTarget() { return getBloom().target; } };
}

// Warm each material and upload geometry once, while the game is still behind the startup curtain.
export async function warmRoomPipelines(
  renderer: WebGPURenderer, scene: Scene, camera: Camera, groups: Object3D[], syncLights: () => void, bloomTarget?: RenderTarget,
) {
  const visibility = groups.map(group => group.visible);
  const culled: Object3D[] = [];
  const previous = renderer.getRenderTarget();
  try {
    for (const group of groups) group.visible = true;
    scene.traverseVisible(object => {
      if (object.frustumCulled) {
        culled.push(object);
        object.frustumCulled = false;
      }
    });
    syncLights();
    await renderer.compileAsync(scene, camera);
    if (bloomTarget) {
      renderer.setRenderTarget(bloomTarget);
      await renderer.compileAsync(scene, camera);
    }
  } finally {
    renderer.setRenderTarget(previous);
    for (const object of culled) object.frustumCulled = true;
    groups.forEach((group, i) => { group.visible = visibility[i]; });
    syncLights();
  }
}
