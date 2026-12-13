// @ts-nocheck
// Original audio/display onboarding and GPU bow preview.
const panel = document.querySelector("#av-setup");
const LVH = () => Math.max(innerHeight, panel.offsetHeight);
const IMG = {
  atmos: "img/ui/atmos.png",
  dolby: "img/ui/dolby.png",
  dd: "img/ui/dd.png",
  dvision: "img/ui/dvision.png",
  hdr10: "img/ui/hdr10.png",
  bow: "img/ui/bow.png",
};
const $ = (selector) => panel.querySelector(selector);
const $$ = (selector) => [...panel.querySelectorAll(selector)];
$("#peek").src = IMG.bow;
$("#dlogo").src = IMG.dolby;
function dl(n) {
  return n.replace(
    /^Dolby /,
    '<img class="il" src="' + IMG.dolby + '" alt="Dolby"> ',
  );
}
const st = { a: null, d: null };
let recA = null,
  recD = null;
let cur = "s0";
function show(id) {
  cur = id;
  $$(".scr").forEach((s) => s.classList.toggle("on", s.id === id));
}
function nextBtn(on, fn) {
  const b = $("#next");
  b.classList.toggle("show", on);
  b.onclick = fn || null;
}
function brand(k) {
  const b = $("#brand");
  if (k) {
    $("#blogo").src = IMG[k];
    b.classList.add("show");
  } else b.classList.remove("show");
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function detect() {
  const a = document.createElement("audio"),
    v = document.createElement("video");
  const ms = (t) =>
    !!(
      window.MediaSource &&
      MediaSource.isTypeSupported &&
      MediaSource.isTypeSupported(t)
    );
  const ok = (e, t) => !!e.canPlayType(t);
  const A = (t) => ok(a, t) || ms(t);
  return {
    ac3: A('audio/mp4; codecs="ac-3"'),
    ec3: A('audio/mp4; codecs="ec-3"'),
    dv:
      ok(v, 'video/mp4; codecs="dvh1.05.06"') ||
      ok(v, 'video/mp4; codecs="dvhe.05.06"') ||
      ms('video/mp4; codecs="dvh1.05.06"'),
    hdr: matchMedia("(dynamic-range: high)").matches,
    gpu: !!navigator.gpu,
  };
}
let caps;
let complete;
export async function chooseFormats(): Promise<{
  mode: number;
  st: { a: { k: string }; d: { k: string } };
  extOK: boolean | null;
}> {
  panel.hidden = false;
  caps = detect();
  setupAudio();
  setupDisplay();
  show("s1");
  await Promise.all([
    wait(3800),
    ...Object.values(IMG).map((src) => {
      const image = new Image();
      image.src = src;
      return image.decode().catch(() => {});
    }),
  ]);
  show("s2");
  await wait(2300);
  $("#peekw").style.transition = "opacity .7s";
  $("#peekw").style.opacity = 0;
  await wait(700);
  showAudio();
  return new Promise((resolve) => {
    complete = resolve;
  });
}
const AO = [
  {
    k: "atmos",
    n: "Dolby Atmos",
    t: "7.1.4 Channel • 128 Objects",
    need: "ec3",
    logo: "atmos",
  },
  { k: "dd", n: "Dolby Digital", t: "5.1 Channel", need: "ac3", logo: "dd" },
];
function setupAudio() {
  const opts = AO.filter((o) => caps[o.need]);
  if (!opts.length) return;
  recA = opts[0].k;
  $("#cDo").classList.remove("hid");
  const s = $("#selA");
  s.innerHTML =
    '<option value="" disabled selected hidden>Select format</option>' +
    opts
      .map(
        (o, i) =>
          `<option value="${o.k}">${o.n}${0 == i ? " (Recommended)" : ""}</option>`,
      )
      .join("");
  s.onchange = () => {
    const o = AO.find((x) => x.k === s.value);
    st.a = o;
    $("#dsub").textContent = o.n + " • " + o.t;
    pickA("cDo");
  };
}
function pickA(id) {
  $$("#s3 .card").forEach((c) => c.classList.toggle("sel", c.id === id));
  $("#cDo .pill").classList.toggle(
    "gone",
    "cDo" === id && !!st.a && st.a.k === recA,
  );
  brand(st.a && "cDo" === id ? st.a.logo : null);
  nextBtn(!0, showDisplay);
}
function showAudio() {
  show("s3");
  nextBtn(!1);
  brand(null);
}
$("#cSt").onclick = () => {
  st.a = {
    k: "stereo",
    n: "Stereo (Lossless 2 Channel 24bit / 48kHz)",
  };
  pickA("cSt");
};
function setupDisplay() {
  const o = [];
  recD = caps.dv ? "dv" : "hdr10";
  caps.dv &&
    o.push([
      "dv",
      "Dolby Vision HDR (Recommended) — Dynamic metadata, 12-bit, up to 10,000 nits",
      "dvision",
    ]);
  o.push([
    "hdr10",
    "HDR10" +
      (caps.dv ? "" : " (Recommended)") +
      " — Static metadata, 10-bit PQ, wide color (BT.2020)",
    "hdr10",
  ]);
  const s = $("#selH");
  s.innerHTML =
    '<option value="" disabled selected hidden>Select HDR format</option>' +
    o
      .map((x) => `<option value="${x[0]}">${x[1].split(" —")[0]}</option>`)
      .join("");
  s.onchange = () => {
    const x = o.find((y) => y[0] === s.value);
    st.d = {
      k: x[0],
      n: x[1].split(" —")[0].replace(" (Recommended)", ""),
      logo: x[2],
    };
    $("#hsub").innerHTML = "<span>" + dl(st.d.n) + "</span>";
    pickD("cHd", "dv" === x[0] ? 2 : 1);
  };
}
let previewReady;
function showDisplay() {
  show("s4");
  nextBtn(!1);
  brand(null);
  previewReady = initGPU();
  setMode(0);
}
function pickD(id, m) {
  $$("#s4 .card").forEach((c) => c.classList.toggle("sel", c.id === id));
  $("#cHd .pill").classList.toggle(
    "gone",
    "cHd" === id && !!st.d && st.d.k === recD,
  );
  brand("cHd" === id && st.d ? st.d.logo : null);
  setMode(m);
  nextBtn(!0, () => done());
}
$("#cSd").onclick = () => {
  st.d = { k: "sdr", n: "Standard (SDR)" };
  pickD("cSd", 0);
};
function bowColor() {
  try {
    const im = fxImg;
    if (!im) return [0.95, 0.1, 0.2];
    const c = document.createElement("canvas");
    c.width = c.height = 48;
    const x = c.getContext("2d");
    x.drawImage(im, 0, 0, 48, 48);
    const d = x.getImageData(0, 0, 48, 48).data;
    let r = 0,
      g = 0,
      b = 0,
      n = 0;
    for (let i = 0; i < d.length; i += 4)
      if (d[i + 3] > 200 && d[i] > d[i + 1] + 60) {
        r += d[i];
        g += d[i + 1];
        b += d[i + 2];
        n++;
      }
    return n ? [r / n / 255, g / n / 255, b / n / 255] : [0.95, 0.1, 0.2];
  } catch (e) {
    return [0.95, 0.1, 0.2];
  }
}
async function done() {
  brand(null);
  nextBtn(!1);
  await previewReady;
  const f = $("#fx"),
    d = Math.min(devicePixelRatio || 1, 2);
  f.width = Math.round(innerWidth * d);
  f.height = Math.round(LVH() * d);
  const pv = $(gpu && !gpuFail ? "#cv" : "#fb"),
    r = pv.getBoundingClientRect(),
    m = Math.min(innerWidth, LVH());
  tr = {
    t0: performance.now(),
    z0: r.width / m,
    ox0: (r.left + r.width / 2 - innerWidth / 2) / m,
    oy0: (r.top + r.height / 2 - LVH() / 2) / m,
    z1: 1.08,
    go: !1,
    ms: 1700,
    hold: 5600,
    ta: 0,
  };
  bowC = bowColor();
  f.style.display = "block";
  f.style.transition = "opacity .45s ease";
  requestAnimationFrame(() => {
    f.style.opacity = 1;
  });
  cur = "s5";
}
let tr = null;
for (const id of ["#cSt", "#cSd"]) {
  $(id).addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.currentTarget.click();
    }
  });
}
function gfxStage() {
  const f = $("#fx");
  f.style.transition = "opacity 1.1s cubic-bezier(.4,0,.2,1)";
  f.style.opacity = 0;
  setTimeout(fromGfx, 1100);
}
function fromGfx() {
  cur = "wake";
  tr = null;
  panel.hidden = true;
  gpu?.dispose?.();
  complete({ mode, st, extOK });
}
function trStep() {
  const T = performance.now() - tr.t0,
    u = Math.min(1, T / tr.ms),
    e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
  let z = tr.z0 + (tr.z1 - tr.z0) * e,
    ox = tr.ox0 * (1 - e),
    oy = tr.oy0 * (1 - e);
  let ta = 0;
  if (tr.go) {
    const g = Math.min(1, (performance.now() - tr.goT) / 5400);
    z = tr.z1 + 0.22 * g * g;
    ta = Math.max(0, 1 - (performance.now() - tr.goT) / 500);
  } else if (u >= 1) {
    ta = Math.min(1, (T - tr.ms) / 600);
    z = tr.z1 + 0.015 * Math.sin(T / 160);
    if (T > tr.ms + tr.hold && !tr.fin) {
      tr.fin = !0;
      tr.goT = performance.now();
      gfxStage();
    }
  }
  tr.ta = ta;
  gpu ? gpu.fx(mode, 0, z, ox, oy, ta) : gpuFail && fxFallback(z, ox, oy);
}
let gpu = null,
  mode = 0,
  t0 = performance.now();
let gpuFail = !1,
  hdrOK = !0,
  fxImg = null,
  extOK = null,
  bowC = [0.95, 0.1, 0.2];
const WGSL =
  "\nstruct U{res:vec2f,t:f32,m:f32,p:f32,a:f32,z:f32,ox:f32,oy:f32,ta:f32,br:f32,bg:f32,bb:f32};\n@group(0)@binding(0) var<uniform> u:U;\n@group(0)@binding(1) var smp:sampler;\n@group(0)@binding(2) var tex:texture_2d<f32>;\n@group(0)@binding(3) var tex2:texture_2d<f32>;\n@vertex fn vs(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{\n var p=array<vec2f,3>(vec2f(-1,-1),vec2f(3,-1),vec2f(-1,3));return vec4f(p[i],0,1);}\nfn at(q:vec2f)->vec4f{\n if(q.x<0.0||q.y<0.0||q.x>1.0||q.y>1.0){return vec4f(0.0);}\n return textureSampleLevel(tex,smp,q,0.0);}\n@fragment fn fs(@builtin(position) fp:vec4f)->@location(0) vec4f{\n let isfx=u.p>=0.0;\n let cuv=(fp.xy-0.5*u.res)/min(u.res.x,u.res.y)-vec2f(u.ox,u.oy);\n let pe=clamp(u.p,0.0,1.0);\n let S=0.76*u.z;\n let q=cuv/S+0.5;\n let s=at(q);\n var gl=0.0;\n for(var i=0;i<12;i=i+1){let ang=f32(i)*0.5236;gl=gl+at(q+vec2f(cos(ang),sin(ang))*0.05).a;}\n gl=gl/12.0*(1.0-s.a);\n let hdr=select(0.0,1.0,u.m>0.5);let dv=select(0.0,1.0,u.m>1.5);\n let peak=mix(1.0,mix(3.0,4.5,dv),hdr);\n let flood=select(0.0,smoothstep(0.5,0.95,pe),isfx);\n let red=clamp((s.r-max(s.g,s.b))*1.8,0.0,1.0);\n var col=s.rgb;\n col.r=col.r*(1.0+red*(peak-1.0)*0.5);\n let x=(q.x+q.y*0.6)-fract(u.t*0.2)*2.6+0.5;\n col=col+vec3f(1.0,0.85,0.85)*exp(-x*x*45.0)*red*peak*0.8*(1.0-flood*0.85);\n var o=mix(vec3f(1.0,0.2,0.35)*gl*0.45*peak,col,s.a);\n let rc=vec3f(0.95*(1.0+(peak-1.0)*0.5),0.02,0.12);\n o=mix(o,rc,flood);\n  let tq=fp.xy/u.res;\n  let cov=textureSampleLevel(tex2,smp,tq,0.0).r*u.ta;\n  let xs=(tq.x+tq.y*0.6)-fract(u.t*0.2)*2.6+0.5;\n  let tc=vec3f(u.br,u.bg,u.bb)*(1.0+(peak-1.0)*0.5)+vec3f(1.0,0.85,0.85)*exp(-xs*xs*45.0)*peak*0.5;\n  o=mix(o,tc,clamp(cov,0.0,1.0));\n if(u.m<0.5){o=min(o,vec3f(1.0));}else if(u.a>0.5){let ov=max(o-vec3f(0.8),vec3f(0.0));o=min(o,vec3f(0.8))+0.2*(vec3f(1.0)-exp(-ov*4.0));}\n return vec4f(o,1.0);}";
async function initGPU() {
  if (null === gpu) {
    gpu = !1;
    try {
      if (!navigator.gpu) throw new Error("nogpu");
      const ad = await navigator.gpu.requestAdapter();
      if (!ad) throw new Error("noadapter");
      const dev = await ad.requestDevice();
      const mod = dev.createShaderModule({ code: WGSL });
      const info = await mod.getCompilationInfo();
      if (info.messages.some((m) => "error" === m.type))
        throw new Error("shader");
      const im = new Image();
      im.src = IMG.bow;
      await im.decode();
      fxImg = im;
      const bmp = await createImageBitmap(im, { premultiplyAlpha: "none" });
      const tex = dev.createTexture({
        size: [bmp.width, bmp.height],
        format: "rgba8unorm",
        usage:
          GPUTextureUsage.TEXTURE_BINDING |
          GPUTextureUsage.COPY_DST |
          GPUTextureUsage.RENDER_ATTACHMENT,
      });
      dev.queue.copyExternalImageToTexture({ source: bmp }, { texture: tex }, [
        bmp.width,
        bmp.height,
      ]);
      const smp = dev.createSampler({
        magFilter: "linear",
        minFilter: "linear",
      });
      const pipe = dev.createRenderPipeline({
        layout: "auto",
        vertex: { module: mod, entryPoint: "vs" },
        fragment: {
          module: mod,
          entryPoint: "fs",
          targets: [{ format: "rgba16float" }],
        },
        primitive: { topology: "triangle-list" },
      });
      const view = tex.createView();
      const t2 = { view: null };
      {
        const z1 = dev.createTexture({
          size: [1, 1],
          format: "rgba8unorm",
          usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
        });
        dev.queue.writeTexture(
          { texture: z1 },
          new Uint8Array([0, 0, 0, 255]),
          { bytesPerRow: 4 },
          [1, 1],
        );
        t2.view = z1.createView();
      }
      const target = (el) => {
        const ctx = el.getContext("webgpu");
        if (!ctx) throw new Error("noctx");
        const buf = dev.createBuffer({
          size: 64,
          usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
        });
        let bg;
        const mk = () => {
          bg = dev.createBindGroup({
            layout: pipe.getBindGroupLayout(0),
            entries: [
              { binding: 0, resource: { buffer: buf } },
              { binding: 1, resource: smp },
              { binding: 2, resource: view },
              { binding: 3, resource: t2.view },
            ],
          });
        };
        mk();
        let cfg = -1;
        const conf = (m) => {
          const x = m > 0 ? 1 : 0;
          if (cfg === x) return;
          const base = {
            device: dev,
            format: "rgba16float",
            alphaMode: "opaque",
          };
          try {
            ctx.configure({
              ...base,
              colorSpace: "display-p3",
              toneMapping: { mode: x ? "extended" : "standard" },
            });
          } catch (e1) {
            hdrOK = !1;
            try {
              ctx.configure({ ...base, colorSpace: "display-p3" });
            } catch (e2) {
              ctx.configure(base);
            }
          }
          cfg = x;
          if (x) {
            const g = ctx.getConfiguration ? ctx.getConfiguration() : null;
            extOK = g
              ? !(!g.toneMapping || "extended" !== g.toneMapping.mode) && hdrOK
              : null;
            setMode(mode);
          }
        };
        return {
          conf: conf,
          rebind: mk,
          draw(m, p, z, ox, oy, ta) {
            conf(m);
            const t = (performance.now() - t0) / 1e3;
            dev.queue.writeBuffer(
              buf,
              0,
              new Float32Array([
                el.width,
                el.height,
                t,
                m,
                p,
                !1 === extOK ? 1 : 0,
                null == z ? 1 : z,
                ox || 0,
                oy || 0,
                ta || 0,
                bowC[0],
                bowC[1],
                bowC[2],
              ]),
            );
            const enc = dev.createCommandEncoder();
            const pass = enc.beginRenderPass({
              colorAttachments: [
                {
                  view: ctx.getCurrentTexture().createView(),
                  clearValue: { r: 0, g: 0, b: 0, a: 1 },
                  loadOp: "clear",
                  storeOp: "store",
                },
              ],
            });
            pass.setPipeline(pipe);
            pass.setBindGroup(0, bg);
            pass.draw(3);
            pass.end();
            dev.queue.submit([enc.finish()]);
          },
        };
      };
      const pv = target($("#cv"));
      pv.conf(0);
      const fx = target($("#fx"));
      gpu = {
        dispose() {
          dev.destroy();
        },
        frame() {
          pv.draw(mode, -1);
        },
        fx(m, p, z, ox, oy, ta) {
          fx.draw(m, p, z, ox, oy, ta);
        },
      };
      loop();
    } catch (e) {
      gpu = !1;
      gpuFail = !0;
      $("#cv").classList.add("hid");
      const f = $("#fb");
      f.classList.remove("hid");
      const im = new Image();
      im.onload = () => {
        fxImg = im;
        f.getContext("2d").drawImage(im, 72, 72, 456, 456);
      };
      im.src = IMG.bow;
      loop();
    }
  }
}
function fxFallback(z, ox, oy) {
  const el = $("#fx"),
    c = el.getContext("2d");
  if (!c || !fxImg) return;
  const w = el.width,
    h = el.height,
    m = Math.min(w, h),
    sz = 0.76 * m * z;
  c.fillStyle = "#000";
  c.fillRect(0, 0, w, h);
  z > 0.01 &&
    c.drawImage(
      fxImg,
      w / 2 + (ox || 0) * m - sz / 2,
      h / 2 + (oy || 0) * m - sz / 2,
      sz,
      sz,
    );
}
function loop() {
  try {
    "s4" === cur && gpu ? gpu.frame() : "s5" === cur && tr && trStep();
  } catch (e) {}
  "wake" !== cur && requestAnimationFrame(loop);
}
function setMode(m) {
  mode = m;
  const cp = $("#cap");
  cp.textContent = m
    ? !1 === extOK
      ? "This browser can’t output HDR here, so this is a tone-mapped preview. Open the link directly in Safari for true HDR."
      : caps && !caps.hdr
        ? "This display doesn’t report HDR support."
        : ""
    : "";
  const f = $("#fb");
  f.classList.contains("hid") ||
    (f.style.filter = m
      ? "saturate(1.4) brightness(1.15) contrast(1.1)"
      : "none");
}
