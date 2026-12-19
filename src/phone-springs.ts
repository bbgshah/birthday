export const EASE = "cubic-bezier(.32,.72,0,1)";
  // iOS-style critically damped springs sampled into CSS linear() easings (compositor friendly, no overshoot jitter)
  const SPR = (z:number, w:number, ms:number) => { const n = 72, o = []; for (let i = 0; i <= n; i++) { const t = (i / n) * ms / 1000; let x; if (z >= 1) x = 1 - (1 + w * t) * Math.exp(-w * t); else { const wd = w * Math.sqrt(1 - z * z); x = 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t)); } o.push(i === n ? 1 : +x.toFixed(4)); } return "linear(" + o.join(",") + ")"; };
  const LIN = window.CSS?.supports("animation-timing-function", "linear(0,1)");
export const SPV = (w:number, ms:number, v:number) => { if (!LIN) return EASE; const n = 72, o = []; for (let i = 0; i <= n; i++) { const t = (i / n) * ms / 1000; o.push(i === n ? 1 : +(1 - (1 + (w - v) * t) * Math.exp(-w * t)).toFixed(4)); } return "linear(" + o.join(",") + ")"; };
export const EO = LIN ? SPR(1, 13.5, 620) : EASE, EC = LIN ? SPR(1, 15, 520) : EASE;
