/// <reference types="@webgpu/types" />

import { isAppleTouchDevice } from "./video-render";
import { hdrEligibility, isExtendedHdrCanvas, type HdrStatus } from "./hdr-capabilities.ts";

const shader = /* wgsl */ `
struct Preview { time: f32, mode: f32, extended: f32 };
@group(0) @binding(0) var<uniform> u: Preview;
@group(0) @binding(1) var bowSampler: sampler;
@group(0) @binding(2) var bow: texture_2d<f32>;

@vertex fn vertex(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let positions = array(vec2f(-1, -1), vec2f(3, -1), vec2f(-1, 3));
  return vec4f(positions[i], 0, 1);
}

fn sampleBow(q: vec2f) -> vec4f {
  if (any(q < vec2f(0)) || any(q > vec2f(1))) { return vec4f(0); }
  return textureSampleLevel(bow, bowSampler, q, 0);
}

@fragment fn fragment(@builtin(position) position: vec4f) -> @location(0) vec4f {
  let q = (position.xy / 640.0 - 0.5) / 0.76 + 0.5;
  let s = sampleBow(q);
  var glow = 0.0;
  for (var i = 0; i < 12; i++) {
    let angle = f32(i) * 0.5236;
    glow += sampleBow(q + vec2f(cos(angle), sin(angle)) * 0.05).a;
  }
  let peak = select(1.0, select(3.0, 4.5, u.mode > 1.5), u.mode > 0.5);
  let red = clamp((s.r - max(s.g, s.b)) * 1.8, 0.0, 1.0);
  let sweep = q.x + q.y * 0.6 - fract(u.time * 0.2) * 2.6 + 0.5;
  var color = s.rgb;
  color.r *= 1.0 + red * (peak - 1.0) * 0.5;
  color += vec3f(1.0, 0.85, 0.85) * exp(-sweep * sweep * 45.0) * red * peak * 0.8;
  var output = mix(vec3f(1.0, 0.2, 0.35) * glow / 12.0 * (1.0 - s.a) * 0.45 * peak, color, s.a);
  if (u.mode < 0.5) {
    output = min(output, vec3f(1));
  } else if (u.extended < 0.5) {
    let excess = max(output - vec3f(0.8), vec3f(0));
    output = min(output, vec3f(0.8)) + 0.2 * (1.0 - exp(-excess * 4.0));
  }
  return vec4f(output, 1);
}
`;

export function createBowPreview(canvas: HTMLCanvasElement, image: HTMLImageElement, onHdrStatus: (status: HdrStatus)=>void = ()=>{}) {
  let device: GPUDevice | undefined;
  let frame = 0;
  let mode = 0;
  let paused = false;
  let redraw: (() => void) | undefined;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let disposed = false;
  let context: GPUCanvasContext | undefined;
  const eligibility=hdrEligibility({
    highDynamicRange:matchMedia("(dynamic-range: high)").matches,
    hasWebGPU:!!navigator.gpu,
    appleProtected:isAppleTouchDevice(navigator),
  });
  let status=eligibility;
  let statusTimeout=0;
  const report=(next: HdrStatus) => {
    if(disposed)return;
    status=next;
    if(next!=="checking")window.clearTimeout(statusTimeout);
    onHdrStatus(next);
  };
  report(eligibility);
  if(eligibility==="checking")statusTimeout=window.setTimeout(()=>report("unverified"),3500);

  async function start() {
    const adapter = await navigator.gpu?.requestAdapter();
    if (!adapter || disposed) {
      if(!adapter && eligibility==="checking")report("unverified");
      return;
    }
    const gpu = await adapter.requestDevice();
    if (disposed) { gpu.destroy(); return; }
    device = gpu;

    context = canvas.getContext('webgpu') ?? undefined;
    if (!context) throw new Error('Missing WebGPU canvas context');
    let extended = false;
    if (eligibility==="checking") {
      // Match the game's default sRGB extended canvas. P3 is a separate
      // gamut preference, not an HDR requirement. Configure errors can
      // also arrive asynchronously through the GPU validation scope.
      let configured=false;
      try {
        gpu.pushErrorScope("validation");
        try {
          context.configure({
            device:gpu,format:"rgba16float",colorSpace:"srgb",
            alphaMode:"opaque",toneMapping:{mode:"extended"},
          });
          configured=isExtendedHdrCanvas(context.getConfiguration?.());
        } finally {
          const validation=await gpu.popErrorScope();
          extended=configured&&!validation;
        }
      } catch { extended=false; }
      if(!extended)report("canvas-sdr");
    }
    if(disposed)return;
    const format = extended ? "rgba16float" : navigator.gpu.getPreferredCanvasFormat();
    if (!extended) context.configure({ device: gpu, format, alphaMode: "opaque" });

    const module = gpu.createShaderModule({ code: shader });
    const pipeline = await gpu.createRenderPipelineAsync({
      layout: 'auto',
      vertex: { module, entryPoint: 'vertex' },
      fragment: { module, entryPoint: 'fragment', targets: [{ format }] },
    });
    if (disposed) return;
    await image.decode();
    const bitmap = await createImageBitmap(image, { premultiplyAlpha: 'none' });
    if (disposed) { bitmap.close(); gpu.destroy(); return; }

    const texture = gpu.createTexture({
      size: [bitmap.width, bitmap.height],
      format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT,
    });
    gpu.queue.copyExternalImageToTexture({ source: bitmap }, { texture }, [bitmap.width, bitmap.height]);
    bitmap.close();
    const uniform = gpu.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const state = new Float32Array([0, 0, Number(extended), 0]);
    const bindings = gpu.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: uniform } },
        { binding: 1, resource: gpu.createSampler({ magFilter: 'linear', minFilter: 'linear' }) },
        { binding: 2, resource: texture.createView() },
      ],
    });
    const target = context;
    function draw(time: number) {
      state[0] = reduced.matches ? 0 : time / 1000;
      state[1] = mode;
      gpu.queue.writeBuffer(uniform, 0, state);
      const encoder = gpu.createCommandEncoder();
      const pass = encoder.beginRenderPass({
        colorAttachments: [{ view: target.getCurrentTexture().createView(), clearValue: [0, 0, 0, 1], loadOp: 'clear', storeOp: 'store' }],
      });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, bindings);
      pass.draw(3);
      pass.end();
      gpu.queue.submit([encoder.finish()]);
      if (!reduced.matches) frame = requestAnimationFrame(render);
    }
    function render(time: number) {
      try {
        draw(time);
      } catch {
        fallback();
      }
    }
    redraw = () => {
      cancelAnimationFrame(frame);
      if (!paused && !disposed) render(performance.now());
    };
    redraw();
    if (!device) return;
    image.hidden = true;
    canvas.hidden = false;
    // Only confirm HDR after the preview pipeline has drawn successfully.
    if(extended)report("ready");
    void gpu.lost.then(fallback);
  }

  function fallback() {
    cancelAnimationFrame(frame);
    redraw = undefined;
    if (!disposed) {
      canvas.hidden = true;
      image.hidden = false;
      if(eligibility==="checking"&&status!=="canvas-sdr")report("unverified");
    }
    try{context?.unconfigure();}catch{/* device may already be lost */}
    context=undefined;
    device?.destroy();
    device = undefined;
  }

  const refresh = () => redraw?.();
  reduced.addEventListener('change', refresh);
  if (!isAppleTouchDevice(navigator)) void start().catch(fallback);
  return {
    setMode(next: number) {
      mode = next;
      image.dataset.mode = String(next);
      if (reduced.matches) redraw?.();
    },
    pause() {
      paused = true;
      cancelAnimationFrame(frame);
    },
    resume() {
      paused = false;
      redraw?.();
    },
    element() {
      // Transfer the already decoded image so loading never holds a second GPU.
      image.hidden = false;
      canvas.hidden = true;
      return image;
    },
    dispose() {
      disposed = true;
      window.clearTimeout(statusTimeout);
      reduced.removeEventListener('change', refresh);
      fallback();
    },
  };
}
