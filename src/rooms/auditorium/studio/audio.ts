import { G, F } from "./util";

// Programme material for the studio sources. Everything is synthesised (no assets) and scheduled with a short look-ahead.
export function pinkBuf(c: AudioContext, sec = 6): AudioBuffer {
  const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852;
    b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898;
    d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926;
  }
  return b;
}
export function whiteBuf(c: AudioContext, sec = 2): AudioBuffer {
  const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
export function loopSrc(c: AudioContext, buf: AudioBuffer, off = 0) {
  const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, off % buf.duration); return s;
}
// Uncorrelated pink noise on all 8 channels (about -20 dBFS rms): the classic level-matching signal.
export function noise8(c: AudioContext, dest: AudioNode, buf: AudioBuffer): () => void {
  const mg = c.createChannelMerger(8), g = G(c, 1.2), src: AudioBufferSourceNode[] = [];
  for (let i = 0; i < 8; i++) { const s = loopSrc(c, buf, i * .73), x = G(c, 1); s.connect(x); x.connect(mg, 0, i); src.push(s); }
  mg.connect(g); g.connect(dest);
  return () => { src.forEach(s => s.stop()); mg.disconnect(); g.disconnect(); };
}

const FREQ = [392, 440, 523, 55, 330, 349, 294, 262];   // FL FR C LFE SL SR BL BR
const ORDER = [0, 2, 1, 5, 7, 6, 4, 3];                  // walk the room: FL C FR SR BR BL SL LFE

// 7.1 channel tour: a distinct note plus a noise burst walks round the room, a quiet pad sits in every channel.
export function tour(c: AudioContext, dest: AudioNode): () => void {
  const mg = c.createChannelMerger(8), nb = pinkBuf(c, 2);
  mg.connect(dest);
  const pads: AudioScheduledSourceNode[] = [];
  for (let ch = 0; ch < 8; ch++) {
    if (ch === 3) continue;
    const g = G(c, .035), o1 = c.createOscillator(), o2 = c.createOscillator();
    o1.frequency.value = FREQ[ch] / 2; o2.frequency.value = FREQ[ch] / 2 * 1.004;
    o1.connect(g); o2.connect(g); g.connect(mg, 0, ch); o1.start(); o2.start(); pads.push(o1, o2);
  }
  const ping = (ch: number, t: number) => {
    const o = c.createOscillator(), g = G(c, 0);
    o.type = ch === 3 ? "sine" : "triangle"; o.frequency.value = FREQ[ch];
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(ch === 3 ? .7 : .45, t + .02); g.gain.exponentialRampToValueAtTime(.001, t + .75);
    o.connect(g); g.connect(mg, 0, ch); o.start(t); o.stop(t + .8);
    if (ch !== 3) {
      const s = c.createBufferSource(), f = F(c, "bandpass", FREQ[ch] * 2, 2), ng = G(c, 0);
      s.buffer = nb; ng.gain.setValueAtTime(0, t + .4); ng.gain.linearRampToValueAtTime(.5, t + .42); ng.gain.exponentialRampToValueAtTime(.001, t + .8);
      s.connect(f); f.connect(ng); ng.connect(mg, 0, ch); s.start(t + .4); s.stop(t + .85);
    }
  };
  let next = c.currentTime + .15, k = 0;
  const id = setInterval(() => { while (next < c.currentTime + .6) { ping(ORDER[k % 8], next); next += .95; k++; } }, 120);
  return () => { clearInterval(id); pads.forEach(p => { try { p.stop(); } catch { /* already stopped */ } }); setTimeout(() => mg.disconnect(), 900); };
}

const MIDI = (m: number, p: number) => 440 * Math.pow(2, (m - 69) / 12) * p;
// Generative music (kick, hats, bass, arpeggio, pad over four chords). `vinyl` adds crackle and a gentle roll-off.
export function music(c: AudioContext, dest: AudioNode, o: { bpm: number; vinyl?: boolean; pitch?: number }): () => void {
  const pitch = o.pitch ?? 1, out = G(c, .6, 2), lp = F(c, "lowpass", o.vinyl ? 9000 : 20000, .5), bus = G(c, 1);
  out.connect(dest); lp.connect(out); bus.connect(lp);
  const wb = whiteBuf(c, 1), step = 60 / (o.bpm * pitch) / 4;
  const chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
  const env = (g: GainNode, t: number, a: number, pk: number, len: number) => {
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + a); g.gain.exponentialRampToValueAtTime(.001, t + len);
  };
  const voice = (type: OscillatorType, f: number, t: number, len: number, pk: number, cut: number, pan: number) => {
    const os = c.createOscillator(), fl = F(c, "lowpass", cut, 1), g = G(c, 0), p = c.createStereoPanner();
    os.type = type; os.frequency.value = f; p.pan.value = pan; env(g, t, .01, pk, len);
    os.connect(fl); fl.connect(g); g.connect(p); p.connect(bus); os.start(t); os.stop(t + len + .05);
  };
  const kick = (t: number) => {
    const os = c.createOscillator(), g = G(c, 0);
    os.frequency.setValueAtTime(150, t); os.frequency.exponentialRampToValueAtTime(42, t + .12); env(g, t, .002, .9, .3);
    os.connect(g); g.connect(bus); os.start(t); os.stop(t + .32);
  };
  const noise = (t: number, hp: number, len: number, pk: number, pan: number) => {
    const s = c.createBufferSource(), f = F(c, "highpass", hp, .7), g = G(c, 0), p = c.createStereoPanner();
    s.buffer = wb; p.pan.value = pan; env(g, t, .002, pk, len); s.connect(f); f.connect(g); g.connect(p); p.connect(bus); s.start(t, Math.random()); s.stop(t + len + .02);
  };
  let s = 0, next = c.currentTime + .1;
  const tick = () => {
    while (next < c.currentTime + .5) {
      const bar = (s >> 4) & 3, ch = chords[bar], b = s & 15;
      if (b % 4 === 0) kick(next);
      if (b % 4 === 2) noise(next, 7000, .05, .18, b % 8 === 2 ? -.3 : .3);
      if (b === 4 || b === 12) noise(next, 1800, .16, .3, 0);
      if (b === 0 || b === 6 || b === 10) voice("sawtooth", MIDI(ch[0] - 24, pitch), next, step * 3.2, .34, 380, 0);
      voice("triangle", MIDI(ch[[0, 1, 2, 1, 2, 1, 0, 2][b & 7]] + 12, pitch), next, step * 1.6, .13, 2600, ((b % 4) - 1.5) * .45);
      if (b === 0) ch.forEach((m, i) => voice("sine", MIDI(m, pitch), next, step * 15, .07, 1200, (i - 1) * .6));
      next += step; s++;
    }
  };
  const id = setInterval(tick, 100); tick();
  let crackle: AudioBufferSourceNode | null = null;
  if (o.vinyl) {
    const n = c.sampleRate * 3, cb = c.createBuffer(1, n, c.sampleRate), d = cb.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() < .0009 ? (Math.random() * 2 - 1) * (Math.random() < .1 ? 1 : .3) : (Math.random() * 2 - 1) * .004;
    crackle = loopSrc(c, cb, 0); const hp = F(c, "highpass", 1400), g = G(c, .5); crackle.connect(hp); hp.connect(g); g.connect(out);
  }
  return () => { clearInterval(id); crackle?.stop(); out.gain.setTargetAtTime(0, c.currentTime, .05); setTimeout(() => out.disconnect(), 3000); };
}
