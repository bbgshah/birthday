// HDR boost for DOM UI (laptop OS and overlays). A 1x1 WebGPU rgba16float
// canvas in extended tone-mapping mode is stretched over each target and blended
// with mix-blend-mode:multiply, lifting the UI above SDR white by a gain derived
// from KittyBridge.peak(). Inactive in SDR, or when extended mode is unsupported.
type Tgt = { sel: string; k: number; need?: string; on?: (e: HTMLElement) => boolean; el?: HTMLElement; cv?: HTMLCanvasElement; ctx?: any };
// #tvl spans the room viewport. Its .tvbox owns the TV screen bounds.
const T: Tgt[] = [
  { sel: "#win", k: 0.5 }, { sel: "#escr", k: 0.5 }, { sel: "#winmsg", k: 0.5 }, { sel: "#stand", k: 0.5 },
  { sel: "#toast", k: 0.5 }, { sel: "#tvl .tvbox", k: 0.5 },
  // Phone screen: only while the phone is up in front of the camera and no video is open (the video is HDR on its own; a multiply layer over it forces a blended composite every frame).
  { sel: "#phscr", k: 0.5, on: (e) => !!e.closest("#ph.on") && (e.closest("#phdev") as HTMLElement | null)?.style.visibility === "visible" && !W.PHVID },
];
const W = window as any;
let dev: any = null, busy = false, dead = false, last = -1;
const st = document.createElement("style");
st.textContent = ".hdrx{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;mix-blend-mode:multiply;border-radius:inherit;z-index:2147483647;dynamic-range-limit:no-limit;max-width:100%;max-height:100%}.hdrh{dynamic-range-limit:no-limit}";
document.head.appendChild(st);
const mode = () => (W.KittyBridge?.settings?.mode as number) || 0;
function paint(t: Tgt, g: number): boolean {
  const ctx = t.ctx;
  try {
    ctx.configure({ device: dev, format: "rgba16float", alphaMode: "opaque", colorSpace: "display-p3", toneMapping: { mode: "extended" } });
    const c = ctx.getConfiguration?.();
    if (c && c.toneMapping?.mode !== "extended") return false;
    const e = dev.createCommandEncoder();
    e.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), clearValue: { r: g, g, b: g, a: 1 }, loadOp: "clear", storeOp: "store" }] }).end();
    dev.queue.submit([e.finish()]);
    return true;
  } catch { return false; }
}
function drop(t: Tgt) { t.cv?.remove(); t.el?.classList.remove("hdrh"); t.cv = t.el = t.ctx = undefined; }
async function sync() {
  if (busy || dead || document.hidden) return;
  const m = mode();
  if (m === 0 && last === 0) return;
  if (m > 0 && !dev) {
    busy = true;
    try { const a = await (navigator as any).gpu?.requestAdapter(); dev = a && (await a.requestDevice()); } catch { dev = null; }
    busy = false;
    if (!dev) { dead = true; return; }
    dev.lost.then(() => { T.forEach(drop); dev = null; last = -1; });
  }
  const pk = W.KittyBridge?.peak?.(m) || 1;
  for (const t of T) {
    let el = document.querySelector(t.sel) as HTMLElement | null;
    if (el && t.need && !el.classList.contains(t.need)) el = null;
    if (el && t.on && !t.on(el)) el = null;
    if (t.el && (t.el !== el || !t.el.isConnected || m === 0)) drop(t);
    if (!el || m === 0 || !dev) continue;
    if (!t.el) {
      const cv = document.createElement("canvas");
      cv.width = cv.height = 1; cv.className = "hdrx";
      const ctx = cv.getContext("webgpu");
      if (!ctx) { dead = true; return; }
      if (getComputedStyle(el).position === "static") el.style.position = "relative";
      Object.assign(t, { el, cv, ctx }); el.classList.add("hdrh"); el.appendChild(cv);
      if (!paint(t, 1 + (pk - 1) * t.k)) { drop(t); dead = true; T.forEach(drop); return; }
    } else if (last !== m) paint(t, 1 + (pk - 1) * t.k);
  }
  last = m;
}
if ((navigator as any).gpu) { sync(); const iv = setInterval(() => (dead ? clearInterval(iv) : sync()), 1500); }
export {};
