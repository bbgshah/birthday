// Share calibration noise between the signal generator and AV processor.
const pinkBuffers = new WeakMap<AudioContext, Map<number, AudioBuffer>>();
export function pinkBuf(c: AudioContext, sec = 6): AudioBuffer {
  let samples = pinkBuffers.get(c);
  if (!samples) { samples = new Map(); pinkBuffers.set(c, samples); }
  const cached = samples.get(sec);
  if (cached) return cached;
  const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852;
    b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898;
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926;
  }
  samples.set(sec, b);
  return b;
}
export function loopSrc(c: AudioContext, buf: AudioBuffer, off = 0) {
  const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, off % buf.duration); return s;
}
