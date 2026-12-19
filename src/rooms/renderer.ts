import { CustomToneMapping, HalfFloatType, LinearSRGBColorSpace, WebGPUCoordinateSystem } from "three";
import type { Camera, Mesh, MeshStandardMaterial, Object3D, RenderTarget, Scene, Texture } from "three";
import { RenderPipeline, WebGPURenderer, type Node } from "three/webgpu";
import { Fn, dot, mat3, pass, vec3, vec2, uv, float, smoothstep, screenSize, perspectiveDepthToViewZ } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { createRenderBacklog, isAppleTouchDevice } from "../video-render";
import type { Reflections } from "../graphics-settings";

type Display = { mode?: number; p3?: boolean; mobile: boolean; forceWebGL?: boolean };

function roomToneMapping(hdr: boolean, p3: boolean) {
  const toneMapping = Fn(([color, exposure]: [Node<"vec3">, Node<"float">]) => {
    const linear = color.mul(exposure).max(0);
    // Filmic fit in scene-linear space. Extend the shoulder only on an HDR surface.
    const filmic = linear.mul(linear.mul(2.51).add(.03))
      .div(linear.mul(linear.mul(2.43).add(.59)).add(.14)).clamp(0, 1);
    const highlights = dot(linear, vec3(.2126, .7152, .0722)).sub(1.7).max(0);
    const mapped = hdr ? filmic.mul(highlights.div(highlights.add(1.8)).mul(.85).add(1)) : filmic;
    const gamut = p3 ? mat3(
      .822462, .033194, .017083,
      .177538, .966806, .072397,
      0, 0, .910520,
    ).mul(mapped) : mapped;
    // The canvas expects display-encoded values. Keep scene and texture authoring in linear space.
    return gamut.mul(12.92).min(gamut.max(.0031308).pow(1 / 2.4).mul(1.055).sub(.055));
  });
  return (color: Node, exposure: Node) => toneMapping(color as Node<"vec3">, exposure as Node<"float">);
}

export async function createRoomRenderer(canvas: HTMLCanvasElement, display: Display) {
  const apple = isAppleTouchDevice(navigator);
  let forceWebGL = Boolean(display.forceWebGL);
  try { forceWebGL ||= sessionStorage.getItem("mansion-gpu-reset") === "1"; } catch { /* storage may be unavailable */ }
  const canHDR = Boolean(!apple && !forceWebGL && navigator.gpu && display.mode &&
    matchMedia("(dynamic-range: high)").matches);
  const renderer = new WebGPURenderer({
    canvas,
    forceWebGL,
    alpha: false,
    // Resolve geometry edges before display or bloom, without accumulating previous frames.
    antialias: !apple,
    samples: apple ? 0 : 4,
    powerPreference: "high-performance",
    ...(canHDR ? { outputType: HalfFloatType } : {}),
  });
  await renderer.init();
  const native = renderer.coordinateSystem === WebGPUCoordinateSystem;
  let hdr = false, p3 = false;
  canvas.dataset.renderer = native ? "webgpu" : "webgl2";
  let queue: GPUQueue | undefined;
  if (native) {
    const context = renderer.getContext() as GPUCanvasContext;
    const current = context.getConfiguration?.();
    if (display.mobile) queue = current?.device.queue;
    if (current && display.p3) {
      try {
        context.configure({ ...current, colorSpace: "display-p3" });
        p3 = context.getConfiguration()?.colorSpace === "display-p3";
      } catch { /* use the renderer's default gamut */ }
    }
    const configured = context.getConfiguration?.();
    hdr = canHDR && configured?.format === "rgba16float" && configured.toneMapping?.mode === "extended";
  }
  canvas.dataset.dynamicRange = hdr ? "hdr" : "sdr";
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.library.addToneMapping(roomToneMapping(hdr, p3), CustomToneMapping);
  renderer.toneMapping = CustomToneMapping;
  renderer.toneMappingExposure = .7;
  const status = { renderer, hdr, native, apple, backlog: createRenderBacklog(queue), lost: false };
  let retired = false;
  const onLost = renderer.onDeviceLost.bind(renderer);
  renderer.onDeviceLost = info => {
    if (retired) return;
    onLost(info);
    status.lost = true;
    if (native) {
      try { sessionStorage.setItem("mansion-gpu-reset", "1"); } catch { /* storage may be unavailable */ }
    }
    const label = document.querySelector<HTMLElement>("#hint");
    if (label) {
      label.textContent = native ? "Switching to WebGL 2 after a graphics reset…" : "Restoring the room…";
      label.style.opacity = "1";
    }
  };
  // A reload can otherwise overlap the old tab's attachments with the new
  // renderer. Leave back/forward-cache pages intact.
  const release = (event: PageTransitionEvent) => {
    if (event.persisted) return;
    retired = true;
    window.removeEventListener("pagehide", release);
    if (native) renderer.dispose();
    else (renderer.getContext() as WebGL2RenderingContext).getExtension("WEBGL_lose_context")?.loseContext();
  };
  window.addEventListener("pagehide", release);
  return Object.assign(status, { detach: () => { retired = true; window.removeEventListener("pagehide", release); } });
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
  const highlights = bloom(main.getTextureNode(), .13, .35, 1.8);
  highlights.smoothWidth.value = .45;
  highlights.setResolutionScale(mobile ? .25 : .5);
  // Opposed depth taps cancel the slope of a flat surface. Reject large
  // discontinuities so distant walls do not halo silhouettes in the foreground.
  const depth = main.getTextureNode("depth");
  const { near, far } = camera as Camera & {near:number; far:number};
  const shade = Fn(() => {
    const z = main.getViewZNode().negate().toVar();
    const radius = screenSize.y.mul(.045).div(z.max(.3)).clamp(2,14);
    const reach = z.mul(radius).div(screenSize.y).max(.008);
    const obscured = float(0).toVar();
    const axes = mobile ? [[1,0],[0,1]] : [[1,0],[0,1],[.51,.51],[.51,-.51]];
    for (const [x,y] of axes) {
      const offset = vec2(x,y).mul(radius).div(screenSize);
      const delta = (sign:number) => perspectiveDepthToViewZ(
        depth.sample(uv().add(offset.mul(sign))).r, float(near), float(far)
      ).add(z).div(reach).toVar();
      const a = delta(1), b = delta(-1);
      const fade = smoothstep(1.6,4,a.abs().max(b.abs())).oneMinus();
      obscured.addAssign(smoothstep(.11,1.3,a.add(b)).mul(fade));
    }
    return obscured.mul(.38/axes.length).oneMinus();
  })();
  const pipeline = new RenderPipeline(renderer, main.getTextureNode().mul(shade).add(highlights));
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
