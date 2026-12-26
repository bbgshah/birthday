import type { VDesc } from "./types";
import { rr, txt } from "./gfx.ts";
import { createCanvasPool } from "../../device-canvas-pool.ts";

// Preserve indices 0–3 in saved rack and multiplayer state.
const crops = [["4:3",4/3],["16:9",16/9],["21:9",21/9],["2.39:1",2.39]] as const;
export const pictureSizes = ["Fit","Fill","Stretch","Native",...crops.map(([label])=>label)];

type C = CanvasRenderingContext2D;
const rasters = createCanvasPool(()=>document.createElement("canvas"),2*1024*1024,2);

// Test patterns for the pattern generator (kind: 0 bars, 1 grid, 2 ramp, 3 white, 4 focus, 5 moving ball).
export function drawPattern(c: C, w: number, h: number, kind: number, t: number) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  if (kind === 0) {
    const cols = ["#c0c0c0", "#c0c000", "#00c0c0", "#00c000", "#c000c0", "#c00000", "#0000c0"];
    cols.forEach((col, i) => { c.fillStyle = col; c.fillRect(i * w / 7, 0, w / 7 + 1, h * .68); });
    const lo = ["#0000c0", "#131313", "#c000c0", "#131313", "#00c0c0", "#131313", "#c0c0c0"];
    lo.forEach((col, i) => { c.fillStyle = col; c.fillRect(i * w / 7, h * .68, w / 7 + 1, h * .1); });
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, "#000"); g.addColorStop(1, "#fff"); c.fillStyle = g; c.fillRect(0, h * .78, w, h * .22);
  } else if (kind === 1 || kind === 5) {
    c.fillStyle = "#050505"; c.fillRect(0, 0, w, h); c.strokeStyle = "#e8e8e8"; c.lineWidth = 1;
    for (let x = 0; x <= w; x += w / 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y <= h; y += h / 9) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    c.lineWidth = 2; c.beginPath(); c.arc(w / 2, h / 2, h * .45, 0, 7); c.moveTo(0, 0); c.lineTo(w, h); c.moveTo(w, 0); c.lineTo(0, h); c.stroke();
    if (kind === 5) { c.fillStyle = "#ff3b6b"; c.beginPath(); c.arc(w / 2 + Math.sin(t * 1.3) * w * .4, h / 2 + Math.cos(t * 2.1) * h * .38, h * .06, 0, 7); c.fill(); }
  } else if (kind === 2) {
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, "#000"); g.addColorStop(1, "#fff"); c.fillStyle = g; c.fillRect(0, 0, w, h * .55);
    for (let i = 0; i < 11; i++) { const v = Math.round(i * 25.5); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(i * w / 11, h * .55, w / 11 + 1, h * .45); }
  } else if (kind === 3) { c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); }
  else {
    c.fillStyle = "#808080"; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) { c.fillStyle = ((x + y) / 16) & 1 ? "#101010" : "#f0f0f0"; c.fillRect(x, y, 16, 16); }
    c.fillStyle = "#808080"; c.fillRect(w * .3, h * .15, w * .4, h * .7);
    for (let i = 1; i < 24; i++) { c.strokeStyle = "#111"; c.lineWidth = 1; c.beginPath(); c.arc(w / 2, h / 2, i * h * .015, 0, 7); c.stroke(); }
    c.strokeStyle = "#fff"; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; c.beginPath(); c.moveTo(w / 2, h / 2); c.lineTo(w / 2 + Math.cos(a) * h * .34, h / 2 + Math.sin(a) * h * .34); c.stroke(); }
  }
}

export function paintNoSignal(c: C, w: number, h: number) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.filter = "none";
  c.fillStyle = "#34383c";
  c.fillRect(0, 0, w, h);
  txt(c, "NO SIGNAL", w / 2, h / 2, Math.max(12, Math.round(h * .075)), "#a6abb1", "center", "500");
}

// Paint a video signal into `c` (W x H), applying the scaler's aspect mode and picture controls, then any on-screen display.
export function paintVideo(c: C, W: number, H: number, v: VDesc | null) {
  if (!v) { paintNoSignal(c, W, H); return true; }
  // A generated source may temporarily lose its backing canvas. Keep the
  // previous frame and let the room and audio updates continue.
  try { v.render?.(); } catch { return false; }
  const el = v.el as unknown as { videoWidth?: number; width?: number; height?: number; videoHeight?: number; readyState?: number };
  const sw = el.videoWidth || el.width || v.w, sh = el.videoHeight || el.height || v.h;
  if (!Number.isFinite(sw)||!Number.isFinite(sh)||sw<=0||sh<=0||(el.readyState!==undefined&&el.readyState<2))return false;
  c.setTransform(1,0,0,1,0,0);c.filter="none";
  {
    const sa = sw / sh, da = W / H;
    let dx = 0, dy = 0, dw = W, dh = H, sx = 0, sy = 0, sW = sw, sH = sh;
    if (v.fit === 0 || v.fit === 1 || v.fit >= 4) {
      // Centre-crop the source, then fit that rectangle into the output.
      const ratio = v.fit === 1 ? da : v.fit === 0 ? sa : crops[v.fit-4]?.[1] ?? sa;
      if (sa > ratio) { sW = sh * ratio; sx = (sw - sW) / 2; }
      else if (sa < ratio) { sH = sw / ratio; sy = (sh - sH) / 2; }
      if (ratio > da) { dh = W / ratio; dy = (H - dh) / 2; }
      else if (ratio < da) { dw = H * ratio; dx = (W - dw) / 2; }
    } else if (v.fit === 3) { const k = H / 1080; dw = Math.min(W, sw * k); dh = Math.min(H, sh * k); dx = (W - dw) / 2; dy = (H - dh) / 2; }
    const neutral = Math.abs(v.br - 1) < .005 && Math.abs(v.ct - 1) < .005 && Math.abs(v.sat - 1) < .005;
    if (!neutral && "filter" in c) c.filter = `brightness(${v.br.toFixed(2)}) contrast(${v.ct.toFixed(2)}) saturate(${v.sat.toFixed(2)})`;
    // Commit only a successfully drawn image. "copy" replaces its pixels
    // (including transparent still-image pixels); add the black letterbox
    // behind it afterwards. A failed decoder draw never clears the old frame.
    const clipped=!!c.canvas&&(c.canvas.width!==W||c.canvas.height!==H);
    const previousComposite=c.globalCompositeOperation;
    if(clipped){c.save();c.beginPath();c.rect(0,0,W,H);c.clip();}
    try {
      c.globalCompositeOperation="copy";
      let rendered=false;
      if (v.rasterHeight && v.rasterHeight < dh) {
        const height=Math.max(1,Math.round(v.rasterHeight)),width=Math.max(1,Math.round(height*dw/dh));
        rendered=rasters.withCanvas(width,height,raster=>{
          const pixels=raster.getContext("2d")!;
          pixels.setTransform(1,0,0,1,0,0);
          pixels.globalCompositeOperation="copy";
          pixels.drawImage(v.el,sx,sy,sW,sH,0,0,width,height);
          c.drawImage(raster,dx,dy,dw,dh);
          return true;
        })===true;
      }
      if(!rendered)c.drawImage(v.el,sx,sy,sW,sH,dx,dy,dw,dh);
      c.filter="none";
      c.globalCompositeOperation="destination-over";
      c.fillStyle="#000";c.fillRect(0,0,W,H);
    } catch { return false; }
    finally {
      if(clipped)c.restore();
      c.globalCompositeOperation=previousComposite||"source-over";
      c.filter="none";
    }
  }
  if (v.osd.length) {
    const fs = Math.round(H * .05), bw = Math.round(H * .42);
    c.fillStyle = "rgba(0,0,0,.62)"; rr(c, H * .05, H * .05, bw, fs * 1.25 * v.osd.length + fs * .6, fs * .4); c.fill();
    v.osd.forEach((s, i) => txt(c, s, H * .05 + fs * .5, H * .05 + fs * .5 + fs * 1.25 * (i + .5), fs, i ? "#fff" : "#8dffb8"));
  }
  return true;
}
