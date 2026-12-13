import { ACESFilmicToneMapping, HalfFloatType, LinearSRGBColorSpace, SRGBColorSpace, WebGPUCoordinateSystem } from "three";
import type { Camera, Scene } from "three";
import { RenderPipeline, WebGPURenderer } from "three/webgpu";
import { pass } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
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
    antialias: true,
    samples: display.mobile ? 2 : 4,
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
  if (native) {
    const context = renderer.getContext() as GPUCanvasContext;
    const current = context.getConfiguration?.();
    if (current && display.p3) {
      try { context.configure({ ...current, colorSpace: "display-p3" }); } catch { /* use the renderer's default gamut */ }
    }
  }
  const status = { renderer, hdr, native, lost: false };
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

export function roomEffects(renderer: WebGPURenderer, scene: Scene, camera: Camera, mobile: boolean) {
  const main = pass(scene, camera);
  const highlights = bloom(main.getTextureNode(), .17, .32, 1.12);
  highlights.setResolutionScale(mobile ? .25 : .5);
  const pipeline = new RenderPipeline(renderer, main.add(highlights));
  let useBloom = true;
  return (quality: Reflections) => {
    if (quality === "high" && useBloom) {
      try {
        pipeline.render();
        return;
      } catch (error) {
        useBloom = false;
        renderer.setRenderTarget(null);
        console.warn("Room bloom unavailable", error);
      }
    }
    renderer.render(scene, camera);
  };
}
