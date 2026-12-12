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

// Neutral micro-surface maps. Materials provide the colour; these only break up perfectly smooth highlights.
export function plasterTexture() {
  const r = rng(29);
  return repeat(paint(128, 128, (c, w, h) => {
    c.fillStyle = "#808080"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 3600; i++) {
      const v = 112 + Math.floor(r() * 32);
      c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(r() * w, r() * h, 1 + r() * 1.5, 1 + r() * 1.5);
    }
  }, false), 5, 5);
}

export function fabricTexture() {
  return repeat(paint(128, 128, (c, w, h) => {
    c.fillStyle = "#777"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(255,255,255,.24)"; c.lineWidth = 1;
    for (let i = -h; i < w; i += 4) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); }
    c.strokeStyle = "rgba(0,0,0,.22)";
    for (let i = 0; i < w + h; i += 4) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i - h, h); c.stroke(); }
  }, false), 7, 7);
}

export function leatherTexture() {
  const r = rng(41);
  return repeat(paint(128, 128, (c, w, h) => {
    c.fillStyle = "#858585"; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) {
      const x = r() * w, y = r() * h, rr = .25 + r() * 1.1;
      c.strokeStyle = `rgba(${r() > .5 ? "255,255,255" : "0,0,0"},${.05 + r() * .12})`;
      c.beginPath(); c.arc(x, y, rr, 0, Math.PI * 2); c.stroke();
    }
  }, false), 5, 5);
}

export function brushedMetalTexture() {
  const r = rng(53);
  return repeat(paint(64, 256, (c, w, h) => {
    c.fillStyle = "#8a8a8a"; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      const v = 112 + Math.floor(r() * 34);
      c.fillStyle = `rgba(${v},${v},${v},.45)`; c.fillRect(0, y, w, 1);
    }
  }, false), 2, 8);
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
