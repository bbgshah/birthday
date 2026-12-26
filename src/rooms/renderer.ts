import {createDrawMetrics} from "./draw-metrics.ts";
import { CustomToneMapping, HalfFloatType, LinearSRGBColorSpace, WebGPUCoordinateSystem } from "three";
import type { Camera, Object3D, Mesh, MeshStandardMaterial, Scene, Texture } from "three";
import { RenderPipeline, WebGPURenderer, type Node } from "three/webgpu";
import { Fn, dot, mat3, pass, vec3, vec4, vec2, uv, float, smoothstep, screenSize, perspectiveDepthToViewZ, mix, mrt, normalView, output, renderOutput, rtt, agxToneMapping } from "three/tsl";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { ssao } from "three/addons/tsl/display/SSAONode.js";
import { fxaa } from "three/addons/tsl/display/FXAANode.js";
import { createRenderBacklog, isAppleTouchDevice, isMobileScreen } from "../video-render";
import {DISPLAY_PHOTOMETRY as PHOTO,shadowReferenceMultiplier,roomBloomProfile} from "./display-photometry.ts";
import { displayToneProfile } from "../graphics-settings";
import { setTextureAnisotropy } from "./texture-filtering.ts";
import { hdrEligibility, isExtendedHdrCanvas } from "../hdr-capabilities.ts";
import { createGpuTiming } from "./gpu-timing";

type Display = { mode?: number; p3?: boolean; forceWebGL?: boolean };

function roomToneMapping(hdr: boolean, p3: boolean) {
  const toneMapping = Fn(([color, exposure]: [Node<"vec3">, Node<"float">]) => {
    const bounded=color.max(0).min(PHOTO.maxLinear);
    const gain=exposure.clamp(0,PHOTO.maxExposure);
    const linear = bounded.mul(gain).min(PHOTO.maxLinear);
    const luminance = vec3(...PHOTO.luma);
    const filmicCurve = (v: Node<"vec3">) => v.mul(v.mul(2.51).add(.03))
      .div(v.mul(v.mul(2.43).add(.59)).add(.14)).clamp(0,1);
    // HDR retains its established extended shoulder. SDR uses AgX's
    // desaturating highlight response, but the calibrated shadow toe
    // keeps low-luminance cinema scenes and powered-off displays dark.
    const filmic = filmicCurve(linear);
    const highlights = dot(linear,luminance).sub(1.7).max(0);
    const reference = filmicCurve(linear.mul(shadowReferenceMultiplier));
    const agx = agxToneMapping(bounded,gain) as Node<"vec3">;
    const weight = smoothstep(PHOTO.shadowStart,PHOTO.shadowEnd,dot(linear,luminance).div(PHOTO.sdrExposure));
    const blended = mix(reference,agx,weight);
    // Restore a touch of material color in the midtones while letting
    // brilliant highlights retain the filmic desaturation.
    const level = dot(blended,luminance);
    const saturation = smoothstep(.06,.28,level).mul(smoothstep(.65,.95,level).oneMinus()).mul(.12).add(1);
    const nonblack = smoothstep(0,.00001,linear.r.max(linear.g).max(linear.b));
    const sdr = mix(vec3(level),blended,saturation).clamp(0,1).mul(nonblack);
    const mapped = hdr ? filmic.mul(highlights.div(highlights.add(1.8)).mul(.85).add(1)) : sdr;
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

// Three's dispose is asynchronous. On a dead device it may reject or
// wait for initialization; explicitly release the backend even in that case.
async function disposeBackend(renderer: WebGPURenderer) {
  let device: GPUDevice | undefined, gl: WebGL2RenderingContext | undefined;
  try {
    const context = renderer.getContext();
    if (renderer.coordinateSystem === WebGPUCoordinateSystem) {
      device = (context as GPUCanvasContext)?.getConfiguration?.()?.device;
    } else gl = context as WebGL2RenderingContext;
  } catch { /* a partially initialized backend may have no canvas context */ }
  const backend = renderer.backend as unknown as { device?: GPUDevice; gl?: WebGL2RenderingContext };
  device ??= backend.device;
  gl ??= backend.gl;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      Promise.resolve().then(() => renderer.dispose()).catch(() => {}),
      new Promise<void>(resolve => { timer = setTimeout(resolve, 1200); }),
    ]);
  } finally {
    clearTimeout(timer);
    // An externally supplied canvas does not lose its WebGL context on
    // Three.dispose(). Release it deliberately before allocating another.
    try { device?.destroy(); } catch { /* already lost */ }
    try { gl?.getExtension("WEBGL_lose_context")?.loseContext(); } catch { /* already lost */ }
  }
}

async function createRoomRenderer(canvas: HTMLCanvasElement, display: Display) {
  const apple = isAppleTouchDevice(navigator);
  const forceWebGL = Boolean(display.forceWebGL) || !navigator.gpu;
  const canHDR=Boolean(!forceWebGL && display.mode && hdrEligibility({
    highDynamicRange:matchMedia("(dynamic-range: high)").matches,
    hasWebGPU:!!navigator.gpu,appleProtected:apple,
  })==="checking");
  // Keep the recovery renderer lean after an iOS GPU reset.
  const smoothEdges = !apple || (!forceWebGL && !!navigator.gpu);
  const renderer = new WebGPURenderer({
    canvas,
    forceWebGL,
    alpha: false,
    // Resolve geometry edges before display or bloom, without accumulating previous frames.
    antialias: smoothEdges,
    samples: smoothEdges ? 4 : 0,
    powerPreference: "high-performance",
    ...(canHDR ? { outputType: HalfFloatType } : {}),
  });
  try {
    await renderer.init();
  } catch (error) {
    await disposeBackend(renderer);
    throw error;
  }
  const native = renderer.coordinateSystem === WebGPUCoordinateSystem;
  let hdr = false, p3 = false;
  canvas.dataset.renderer = native ? "webgpu" : "webgl2";
  let queue: GPUQueue | undefined;
  let maxTextureDimension = 4096;
  if (native) {
    const context = renderer.getContext() as GPUCanvasContext;
    const current = context.getConfiguration?.();
    queue = current?.device.queue;
    maxTextureDimension = current?.device.limits.maxTextureDimension2D ?? maxTextureDimension;
    if (current && display.p3) {
      try {
        context.configure({ ...current, colorSpace: "display-p3" });
        p3 = context.getConfiguration()?.colorSpace === "display-p3";
      } catch { /* use the renderer's default gamut */ }
    }
    const configured = context.getConfiguration?.();
    hdr = canHDR && isExtendedHdrCanvas(configured);
  } else {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    maxTextureDimension = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) || maxTextureDimension,
      gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || maxTextureDimension);
  }
  canvas.dataset.dynamicRange = hdr ? "hdr" : "sdr";
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.library.addToneMapping(roomToneMapping(hdr, p3), CustomToneMapping);
  renderer.toneMapping = CustomToneMapping;
  const profile=displayToneProfile(hdr);
  renderer.toneMappingExposure=profile.exposure;
  canvas.dataset.toneMapping=profile.curve;
  canvas.dataset.exposure=String(profile.exposure);
  const timestampBackend = renderer.backend as unknown as {trackTimestamp: boolean};
  const gpuTiming = createGpuTiming({
    // The renderer has already requested supported device features. No
    // timestamp allocation at startup or on ordinary/mobile frames.
    available: () => native && !isMobileScreen(navigator) && renderer.hasFeature("timestamp-query"),
    tracking: enabled => { timestampBackend.trackTimestamp = enabled; },
    resolve: () => renderer.resolveTimestampsAsync("render"),
  });
  const drawMetrics=createDrawMetrics(renderer.info);
  const status = { renderer, hdr, native, apple, maxTextureDimension, gpuTiming,drawMetrics,
    backlog: createRenderBacklog(queue, apple ? 4 : isMobileScreen(navigator) ? 5 : 8),
    lost: false, reason: "device-lost" as import("./renderer-recovery").RecoveryReason };
  let retired = false;
  const onLost = renderer.onDeviceLost.bind(renderer);
  renderer.onDeviceLost = info => {
    if (retired) return;
    status.lost = true;
    status.reason = "device-lost";
    onLost(info);
    const label = document.querySelector<HTMLElement>("#hint");
    if (label) {
      label.textContent = native ? "Restoring WebGPU…" : "Restoring the room…";
      label.style.opacity = "1";
    }
  };
  // A real GPU out-of-memory/internal error may arrive without a loss event.
  // Validation messages are not fatal by themselves.
  const onError = renderer.onError.bind(renderer);
  renderer.onError = info => {
    if (retired) return;
    const type = (info as unknown as { type?: string }).type;
    if (type === "GPUOutOfMemoryError" || type === "GPUInternalError") {
      status.lost = true;
      status.reason = type === "GPUOutOfMemoryError" ? "memory-pressure" : "device-lost";
    } else onError(info);
  };
  // A reload can otherwise overlap the old tab's attachments with the new
  // renderer. Leave back/forward-cache pages intact.
  let retiring: Promise<void> | undefined;
  const detach = () => {
    retired = true;
    status.lost = true;
    status.backlog.retire();
    gpuTiming.retire();
    drawMetrics.retire();
    window.removeEventListener("pagehide", release);
  };
  const retire = () => {
    detach();
    return retiring ??= disposeBackend(renderer);
  };
  const release = (event: PageTransitionEvent) => {
    if (!event.persisted) void retire();
  };
  window.addEventListener("pagehide", release);
  return Object.assign(status, { detach, retire });
}

// Three can fall back internally before binding a context. After a partial
// WebGPU initialization a different API needs a fresh canvas.
export async function openRoomRenderer(canvas: HTMLCanvasElement, display: Display) {
  try {
    return { canvas, output: await createRoomRenderer(canvas, display) };
  } catch (error) {
    if (display.forceWebGL || !navigator.gpu) throw error;
    console.warn("WebGPU startup failed, trying WebGL 2", error);
    const fallback = canvas.cloneNode(false) as HTMLCanvasElement;
    const output = await createRoomRenderer(fallback, { ...display, forceWebGL:true });
    return { canvas:fallback, output };
  }
}

// Include surface relief and gloss, which can shimmer even when the base color is filtered.
export function applyTextureFiltering(scene: Object3D, renderer: WebGPURenderer, requested: number) {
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
    setTextureAnisotropy(texture, level);
  }
}

export function createRoomPostFX(renderer: WebGPURenderer, scene: Scene, camera: Camera, mobile: boolean, advanced = false) {
  // Desktop AO needs normals as well as depth. Resolve edges with FXAA
  // after tone mapping instead of multisampling every MRT attachment.
  const samples = advanced ? 0 : renderer.samples;
  const main = pass(scene, camera, { samples });
  main.renderTarget.samples = samples;
  if (advanced) main.setMRT(mrt({ output, normal: normalView }));
  // A soft knee confines the halo to luminous fixtures and bright reflections.
  const initialBloom=roomBloomProfile(renderer.toneMappingExposure);
  const highlights = bloom(main.getTextureNode(), mobile?PHOTO.bloomMobileStrength:PHOTO.bloomStrength,PHOTO.bloomRadius,initialBloom.threshold);
  highlights.smoothWidth.value = initialBloom.knee;
  // Softly bound only the halo source's luminance. Keep the original
  // brilliant pixels intact and preserve RGB ratios in the existing
  // low-resolution high-pass, without an extra texture or render pass.
  const haloHighPass=Fn(([input,threshold,smoothWidth]:[Node<"vec4">,Node<"float">,Node<"float">])=>{
    const rgb=input.rgb.max(0).min(PHOTO.maxLinear).toVar();
    const level=dot(rgb,vec3(...PHOTO.luma)).toVar();
    const mask=smoothstep(threshold,threshold.add(smoothWidth),level);
    const start=threshold.mul(mobile?PHOTO.bloomMobileShoulder:PHOTO.bloomShoulder).toVar();
    const over=level.sub(start).max(0).toVar();
    const limited=start.add(over.div(over.div(start).add(1)));
    const scale=limited.div(level.max(.000001)).min(1);
    return vec4(rgb.mul(mask).mul(scale),input.a.mul(mask));
  });
  highlights.highPassFn=({input,threshold,smoothWidth})=>haloHighPass(input,threshold,smoothWidth);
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
  const color = main.getTextureNode();
  const ambient = advanced ? ssao(depth, main.getTextureNode("normal"), camera) : undefined;
  if (ambient) {
    // The built-in depth-aware blur retains wall edges at half resolution.
    ambient.resolutionScale = .5;
    ambient.samples.value = 12;
    ambient.radius.value = .62;
    ambient.intensity.value = 1.05;
    ambient.bias.value = .035;
  }
  // Emissive displays and brilliant fixtures shouldn't be dimmed by contact shadows.
  const lit = smoothstep(.85,2,dot(color.rgb,vec3(.2126,.7152,.0722))).oneMinus().mul(.78);
  const ambientShade = ambient ? ambient.getTextureNode().r.clamp(.35,1).sub(1).mul(lit).add(1) : shade;
  const composition = color.mul(ambientShade).add(highlights);
  // FXAA expects display-encoded input. The existing custom output transform
  // (including the room's filmic curve) must happen before it, exactly once.
  const display = advanced ? rtt(renderOutput(composition)) : undefined;
  const pipeline = new RenderPipeline(renderer, display ? fxaa(display) : composition);
  pipeline.outputColorTransform = !display;
  let bloomExposure=renderer.toneMappingExposure;
  return {
    render(){
      const exposure=renderer.toneMappingExposure;
      if(bloomExposure!==exposure){
        bloomExposure=exposure;
        const profile=roomBloomProfile(exposure);
        highlights.threshold.value=profile.threshold;
        highlights.smoothWidth.value=profile.knee;
      }
      pipeline.render();
    },
    dispose() {
      pipeline.dispose();
      display?.dispose();
      ambient?.dispose();
      highlights.dispose();
      main.dispose();
    },
  };
}

export function roomEffects(renderer: WebGPURenderer, scene: Scene, camera: Camera, mobile: boolean) {
  let effect: ReturnType<typeof createRoomPostFX> | undefined;
  // Ultra is an explicit opt-in to the advanced SDR desktop pipeline.
  // Keep its extra buffers off mobile and the extended-range HDR path.
  let advancedAvailable = !mobile && renderer.domElement.dataset.dynamicRange !== "hdr";
  let activeAdvanced = false;
  let available = true;
  function reportMode(mode: string) {
    const canvas = renderer.domElement;
    if (canvas.dataset.postEffects !== mode) canvas.dataset.postEffects = mode;
  }
  function dispose() {
    effect?.dispose();
    effect = undefined;
    activeAdvanced = false;
  }
  function draw(enabled: boolean, ultra = false) {
    if (!enabled) dispose();
    else if (available) {
      const advanced = ultra && advancedAvailable;
      if (effect && activeAdvanced !== advanced) dispose();
      try {
        if (!effect) {
          effect = createRoomPostFX(renderer, scene, camera, mobile, advanced);
          activeAdvanced = advanced;
        }
        effect.render();
        reportMode(activeAdvanced ? "ssao-fxaa" : "contact");
        return;
      } catch (error) {
        renderer.setRenderTarget(null);
        dispose();
        if (advanced) {
          advancedAvailable = false;
          console.warn("Advanced room occlusion unavailable; using contact shading", error);
          try {
            (effect = createRoomPostFX(renderer, scene, camera, mobile, false)).render();
            reportMode("contact");
            return;
          } catch (fallbackError) {
            renderer.setRenderTarget(null);
            dispose();
            console.warn("Room contact shading unavailable", fallbackError);
          }
        } else console.warn("Room post-processing unavailable", error);
        available = false;
      }
    }
    renderer.render(scene, camera);
    reportMode("off");
  }
  return { draw, dispose };
}
