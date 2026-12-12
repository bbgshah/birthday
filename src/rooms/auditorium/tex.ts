import * as THREE from "three";

// Small procedural textures drawn on canvases: no image assets, each generated once and shared.
export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  draw(cv.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 8;
  return t;
}
export function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function repeat(t: THREE.Texture, x: number, y: number) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  return t;
}

// Diamond-lattice cinema carpet; also serves as its own bump map.
export function carpetTexture(rx: number, ry: number) {
  const r = rng(11);
  return repeat(paint(256, 256, (c, w, h) => {
    c.fillStyle = "#c9c9c9"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#eeeeee"; c.lineWidth = 4;
    for (let k = -4; k <= 8; k++) {
      c.beginPath(); c.moveTo(k * 64, 0); c.lineTo(k * 64 + h, h); c.stroke();
      c.beginPath(); c.moveTo(k * 64 + h, 0); c.lineTo(k * 64, h); c.stroke();
    }
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) if ((i + j) % 2 === 0) {
      c.fillStyle = "#ffffff"; c.beginPath(); c.arc(i * 64, j * 64, 11, 0, 7); c.fill();
      c.fillStyle = "#9a9a9a"; c.beginPath(); c.arc(i * 64, j * 64, 5, 0, 7); c.fill();
    }
    for (let i = 0; i < 5000; i++) { c.fillStyle = r() > .5 ? "rgba(255,255,255,.10)" : "rgba(0,0,0,.10)"; c.fillRect(r() * w, r() * h, 2, 2); }
  }), rx, ry);
}

// Pebbled leather grain (bump only).
export function leatherBump() {
  const r = rng(5);
  return repeat(paint(256, 256, (c, w, h) => {
    c.fillStyle = "#808080"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      const x = r() * w, y = r() * h, s = 4 + r() * 5, g = c.createRadialGradient(x, y, 0, x, y, s);
      g.addColorStop(0, "#c8c8c8"); g.addColorStop(1, "rgba(60,60,60,0)");
      c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2);
    }
  }, false), 3, 3);
}

// Vertical wood grain, light enough to tint with the material colour.
export function woodTexture() {
  const r = rng(3);
  return paint(128, 256, (c, w, h) => {
    for (let x = 0; x < w; x++) {
      const v = Math.min(255, 218 + Math.sin(x * .45) * 16 + (r() - .5) * 40);
      c.fillStyle = `rgb(${v},${v - 8},${v - 20})`; c.fillRect(x, 0, 1, h);
    }
    for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(0,0,0,${.04 + r() * .06})`; c.fillRect(r() * w, r() * h, 1, 20 + r() * 90); }
  });
}

// Fine woven fabric weave for the acoustic panels (bump only).
export const fabricBump = () => repeat(paint(64, 64, (c, w, h) => {
  c.fillStyle = "#808080"; c.fillRect(0, 0, w, h);
  c.fillStyle = "#b0b0b0"; for (let i = 0; i < w; i += 4) c.fillRect(i, 0, 2, h);
  c.fillStyle = "#606060"; for (let j = 0; j < h; j += 4) c.fillRect(0, j, w, 2);
}, false), 14, 40);

export function posterTexture(title: string, sub: string, hue: number) {
  const r = rng(hue + 1);
  return paint(256, 384, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, `hsl(${hue},70%,22%)`); g.addColorStop(.6, `hsl(${hue + 30},75%,42%)`); g.addColorStop(1, `hsl(${hue + 50},80%,12%)`);
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = `hsla(${hue + 40},90%,75%,.9)`; c.beginPath(); c.arc(w * .5, h * .42, 62, 0, 7); c.fill();
    c.fillStyle = `hsl(${hue},60%,8%)`; c.beginPath(); c.moveTo(0, h * .62);
    for (let x = 0; x <= w; x += 16) c.lineTo(x, h * .62 - r() * 34);
    c.lineTo(w, h); c.lineTo(0, h); c.fill();
    for (let i = 0; i < 40; i++) { c.fillStyle = "rgba(255,255,255,.7)"; c.fillRect(r() * w, r() * h * .35, 2, 2); }
    c.textAlign = "center"; c.fillStyle = "#fff"; c.shadowColor = "rgba(0,0,0,.6)"; c.shadowBlur = 8;
    c.font = "bold 30px Georgia, serif";
    title.split("\n").forEach((l, i) => c.fillText(l, w / 2, h * .78 + i * 34));
    c.font = "13px sans-serif"; c.fillText(sub, w / 2, h - 18);
  });
}

// Marquee sign: gold border, chaser bulbs, glowing letters.
export function signTexture(text: string) {
  return paint(1024, 256, (c, w, h) => {
    c.fillStyle = "#1a0d12"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "#d9a441"; c.lineWidth = 6; c.strokeRect(14, 14, w - 28, h - 28);
    for (let x = 36; x < w - 20; x += 40) for (const y of [30, h - 30]) { c.fillStyle = "#ffe9a8"; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); }
    c.textAlign = "center"; c.textBaseline = "middle";
    c.font = "bold 120px Georgia, serif";
    const size = Math.min(120, 120 * (w - 140) / c.measureText(text).width);
    c.font = `bold ${size}px Georgia, serif`;
    c.shadowColor = "#ffb74d"; c.shadowBlur = 24; c.fillStyle = "#fff1c9";
    c.fillText(text, w / 2, h / 2 + 6);
  });
}

export const stripeTexture = () => paint(128, 32, (c, w, h) => {
  for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? "#f4efe4" : "#c62828"; c.fillRect((i * w) / 8, 0, w / 8, h); }
});

// Grand piano: gold cast-iron plate with strings (tiles once per metre).
export function harpTexture() {
  const r = rng(2);
  return repeat(paint(256, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#b98b3e"); g.addColorStop(.5, "#d8b25a"); g.addColorStop(1, "#8f6a2c");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(60,40,10,.5)"; for (let i = 0; i < 4; i++) c.fillRect(0, 20 + i * 62, w, 8);
    for (let y = 2; y < h; y += 3) { c.fillStyle = r() > .3 ? "rgba(235,235,225,.75)" : "rgba(120,100,70,.7)"; c.fillRect(0, y, w, 1); }
  }), 1, 1);
}

// 52 white keys and the black key pattern, starting on A.
export const keysTexture = () => paint(1040, 160, (c, w, h) => {
  c.fillStyle = "#f3efe4"; c.fillRect(0, 0, w, h);
  const kw = w / 52;
  c.fillStyle = "#b9b4a6"; for (let i = 1; i < 52; i++) c.fillRect(i * kw - 1, 0, 2, h);
  for (let i = 0; i < 51; i++) if ([0, 2, 3, 5, 6].includes(i % 7)) { c.fillStyle = "#0b0b0d"; c.fillRect((i + 1) * kw - kw * .3, 0, kw * .6, h * .62); }
});

// Mixing console top: 24 channel strips with knobs, faders and signal LEDs.
export function consoleTexture() {
  const r = rng(9);
  return paint(512, 256, (c, w, h) => {
    c.fillStyle = "#17191d"; c.fillRect(0, 0, w, h);
    const n = 24, cw = w / n;
    for (let i = 0; i < n; i++) {
      const x = i * cw + cw / 2;
      c.fillStyle = "#0a0b0d"; c.fillRect(i * cw, 0, 1, h);
      for (let k = 0; k < 4; k++) { c.fillStyle = ["#d9534f", "#e8b04a", "#4aa3e8", "#7bd36f"][k]; c.beginPath(); c.arc(x, 22 + k * 24, 5, 0, 7); c.fill(); }
      c.fillStyle = "#050607"; c.fillRect(x - 2, 128, 4, 100);
      c.fillStyle = "#cfd3d8"; c.fillRect(x - 8, 128 + r() * 70, 16, 12);
      c.fillStyle = r() > .5 ? "#37ff7a" : "#2a2d33"; c.fillRect(x - 3, 114, 6, 5);
    }
  });
}

// Monitor screens: 0 multitrack timeline, 1 spectrum analyser, 2 cue list.
export function screenTexture(kind: number) {
  const r = rng(kind + 20);
  return paint(256, 160, (c, w, h) => {
    c.fillStyle = "#06121c"; c.fillRect(0, 0, w, h);
    if (kind === 0) {
      for (let t = 0; t < 5; t++) {
        c.strokeStyle = ["#4fd1c5", "#f6ad55", "#63b3ed", "#fc8181", "#b794f4"][t]; c.beginPath();
        for (let x = 0; x < w; x += 2) { const y = 20 + t * 28 + Math.sin(x * .09 + t) * r() * 11; if (x) c.lineTo(x, y); else c.moveTo(x, y); }
        c.stroke();
      }
      c.fillStyle = "#fff"; c.fillRect(150, 0, 1, h);
    } else if (kind === 1) {
      for (let x = 0; x < w; x += 6) { const bh = 12 + r() * 100 * Math.exp(-x / 180); c.fillStyle = `hsl(${140 - x / 2.2},80%,55%)`; c.fillRect(x, h - bh, 4, bh); }
    } else {
      c.font = "11px monospace";
      const names = ["HOUSE", "TRAILERS", "CURTAIN", "FEATURE", "LIGHTS UP"];
      for (let i = 0; i < 11; i++) { c.fillStyle = i === 3 ? "#37ff7a" : "#6fb8d6"; c.fillText(`${String(i + 1).padStart(2, "0")}  ${names[i % 5]}  ${(r() * 9).toFixed(1)}s`, 8, 16 + i * 13); }
    }
  });
}
