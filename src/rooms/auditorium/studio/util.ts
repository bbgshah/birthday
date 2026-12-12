export const DB = (x: number) => Math.pow(10, x / 20);
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

// Gain node; ch > 0 makes it a fixed-width bus (HDMI 8 ch discrete, S/PDIF 2 ch ...).
export function G(c: AudioContext, v = 1, ch = 0): GainNode {
  const g = c.createGain();
  g.gain.value = v;
  if (ch) { g.channelCount = ch; g.channelCountMode = "explicit"; g.channelInterpretation = ch === 1 ? "speakers" : "discrete"; }
  return g;
}
export function F(c: AudioContext, type: BiquadFilterType, f: number, q = .707, gain = 0): BiquadFilterNode {
  const b = c.createBiquadFilter();
  b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = gain;
  return b;
}
// Analogue-style soft saturation: transparent below ~0.7, rails at +-1 (amplifier / preamp overload).
export function sat(c: AudioContext) {
  const i = G(c, 1 / 4), ws = c.createWaveShaper(), n = 2049, cu = new Float32Array(n);
  for (let k = 0; k < n; k++) { const x = ((k / (n - 1)) * 2 - 1) * 4; cu[k] = x / Math.pow(1 + Math.pow(Math.abs(x), 4), .25); }
  ws.curve = cu; i.connect(ws);
  return { i, o: ws };
}
const BUF = new Float32Array(1024);
// [rms dBFS, peak dBFS] of the last 1024 samples.
export function rmsPk(a: AnalyserNode): [number, number] {
  a.getFloatTimeDomainData(BUF);
  let s = 0, p = 0;
  for (let i = 0; i < 1024; i++) { const v = BUF[i], m = Math.abs(v); s += v * v; if (m > p) p = m; }
  return [20 * Math.log10(Math.sqrt(s / 1024) + 1e-6), 20 * Math.log10(p + 1e-6)];
}
