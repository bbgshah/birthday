import {
  CHANNELS, CENTRE, FOLD_L, FOLD_R, FRONT_SUB_L, FRONT_SUB_R, LEFT, LEFT_REAR_INNER, LEFT_REAR_OUTER, LEFT_SIDE,
  LEFT_TOP, LEFT_WIDE, REAR_CENTRE, REAR_SUB_L, REAR_SUB_R, RIGHT, RIGHT_REAR_INNER, RIGHT_REAR_OUTER, RIGHT_SIDE,
  RIGHT_TOP, RIGHT_WIDE,
} from "./channels.ts";

const HOP = 1024, SIZE = 4096, LATENCY = HOP * 3;
const BASS_MIN = 40, BASS_MAX = 150, BASS_STEP = 5;

class FFT {
  private readonly reverse = new Uint16Array(SIZE);
  private readonly cos = new Float64Array(SIZE / 2);
  private readonly sin = new Float64Array(SIZE / 2);
  constructor() {
    for (let i = 1; i < SIZE; i++) this.reverse[i] = (this.reverse[i >>> 1] >>> 1) | ((i & 1) * (SIZE / 2));
    for (let i = 0; i < SIZE / 2; i++) {
      this.cos[i] = Math.cos(2 * Math.PI * i / SIZE);
      this.sin[i] = Math.sin(2 * Math.PI * i / SIZE);
    }
  }
  bitrev(r: Float64Array, j: Float64Array) {
    for (let i = 0; i < SIZE; i++) {
      const k = this.reverse[i];
      if (k <= i) continue;
      const a = r[i], b = j[i];
      r[i] = r[k]; j[i] = j[k]; r[k] = a; j[k] = b;
    }
  }
  stage(r: Float64Array, j: Float64Array, span: number, inverse: boolean) {
    const half = span / 2, step = SIZE / span;
    for (let offset = 0; offset < SIZE; offset += span) {
      for (let k = 0; k < half; k++) {
        const a = offset + k, b = a + half, w = k * step;
        const c = this.cos[w], s = inverse ? this.sin[w] : -this.sin[w];
        const x = r[b] * c - j[b] * s, y = r[b] * s + j[b] * c;
        r[b] = r[a] - x; j[b] = j[a] - y; r[a] += x; j[a] += y;
      }
    }
  }
  run(r: Float64Array, j: Float64Array, inverse = false) {
    this.bitrev(r, j);
    for (let span = 2; span <= SIZE; span *= 2) this.stage(r, j, span, inverse);
  }
}

class BassSplit {
  private readonly fft = new FFT();
  private readonly left = new Float64Array(SIZE);
  private readonly right = new Float64Array(SIZE);
  private readonly real = new Float64Array(SIZE);
  private readonly imag = new Float64Array(SIZE);
  private readonly responses: Float64Array[] = [];
  private cursor = 0;
  private frame = 0;
  private previous = -1;
  private samplesRemaining = 0;
  // The FFT runs a few stages per render quantum. A finished result plays one hop later.
  private job = -1;
  private blendIndex = 0;
  private blend = 0;
  private ready = { re: new Float64Array(SIZE), im: new Float64Array(SIZE) };
  private play = { re: new Float64Array(SIZE), im: new Float64Array(SIZE) };
  private readyValid = false;
  private playing = false;
  dryL = 0;
  dryR = 0;
  lowL = 0;
  lowR = 0;
  constructor(rate: number) {
    // Use the digital LR4 low-pass magnitude and a symmetric Blackman-windowed impulse.
    // The high band is the delayed input minus the low band, sharing its linear phase.
    const r = this.real, j = this.imag;
    const warp = r.map((_, i) => Math.tan(Math.PI * Math.min(i, SIZE - i) / SIZE));
    const window = r.map((_, i) => {
      const n = Math.min(i, SIZE - i);
      const w = Math.PI * n / HOP;
      return n <= HOP ? (.42 + .5 * Math.cos(w) + .08 * Math.cos(2 * w)) / SIZE : 0;
    });
    for (let hz = BASS_MIN; hz <= BASS_MAX; hz += BASS_STEP) {
      const cutoff = Math.tan(Math.PI * hz / rate);
      for (let i = 0; i < SIZE; i++) r[i] = 1 / (1 + (warp[i] / cutoff) ** 4);
      j.fill(0);
      this.fft.run(r, j, true);
      for (let i = 0; i < SIZE; i++) r[i] *= window[i];
      j.fill(0);
      this.fft.run(r, j);
      const dc = r[0];
      this.responses.push(r.map(v => v / dc));
    }
  }

  private unit(k: number) {
    const { real, imag, fft } = this, stages = Math.log2(SIZE);
    if (k === 0) fft.bitrev(real, imag);
    else if (k <= stages) fft.stage(real, imag, 2 << (k - 1), false);
    else if (k === stages + 1) {
      const a = this.responses[this.blendIndex], b = this.responses[Math.min(this.blendIndex + 1, this.responses.length - 1)];
      for (let i = 0; i < SIZE; i++) {
        const g = a[i] + (b[i] - a[i]) * this.blend;
        real[i] *= g; imag[i] *= g;
      }
    } else if (k === stages + 2) fft.bitrev(real, imag);
    else if (k <= stages * 2 + 2) fft.stage(real, imag, 2 << (k - stages - 3), true);
    else {
      this.ready.re.set(real); this.ready.im.set(imag);
      this.readyValid = true;
      this.job = -1;
      return;
    }
    this.job = k + 1;
  }

  private advance() {
    for (let n = 0; n < 4 && this.job >= 0; n++) this.unit(this.job);
  }

  step(l: number, r: number, crossover: number) {
    const { left, right, cursor, frame } = this;
    left[cursor] = l; right[cursor] = r;
    if (l !== 0 || r !== 0) this.samplesRemaining = SIZE + HOP;
    else if (this.samplesRemaining) this.samplesRemaining--;
    const delayed = (cursor - LATENCY) & (SIZE - 1);
    this.dryL = left[delayed]; this.dryR = right[delayed];
    const bin = SIZE - HOP * 2 + frame;
    this.lowL = this.playing ? this.play.re[bin] / SIZE : 0;
    this.lowR = this.playing ? this.play.im[bin] / SIZE : 0;
    this.cursor = (cursor + 1) & (SIZE - 1);
    this.frame = (frame + 1) & (HOP - 1);
    if (this.job >= 0 && (this.frame & 127) === 0) this.advance();
    if (this.frame !== 0) return;

    while (this.job >= 0) this.advance();
    this.playing = this.readyValid;
    if (this.playing) { const done = this.play; this.play = this.ready; this.ready = done; }
    this.readyValid = false;
    const target = Math.min(this.responses.length - 1, Math.max(0, (crossover - BASS_MIN) / BASS_STEP));
    this.previous = this.previous < 0 ? target : this.previous + .25 * (target - this.previous);
    if (this.samplesRemaining <= 0) return;
    const { real, imag } = this;
    for (let i = 0; i < SIZE; i++) {
      const p = (this.cursor + i) & (SIZE - 1);
      real[i] = left[p]; imag[i] = right[p];
    }
    this.blendIndex = Math.floor(this.previous);
    this.blend = this.previous - this.blendIndex;
    this.job = 0;
  }
}

function pole(rate: number, seconds: number) { return 1 - Math.exp(-1 / (seconds * rate)); }

class Biquad {
  private readonly b0: number;
  private readonly b1: number;
  private readonly b2: number;
  private readonly a1: number;
  private readonly a2: number;
  private z1 = 0;
  private z2 = 0;
  constructor(rate: number, hz: number, high: boolean) {
    const w = 2 * Math.PI * Math.min(hz, rate * .475) / rate;
    const c = Math.cos(w), alpha = Math.sin(w) * Math.SQRT1_2, sign = high ? -1 : 1;
    this.b0 = this.b2 = (1 - sign * c) / (2 * (1 + alpha));
    this.b1 = sign * 2 * this.b0;
    this.a1 = -2 * c / (1 + alpha);
    this.a2 = (1 - alpha) / (1 + alpha);
  }
  step(x: number) {
    const y = this.b0 * x + this.z1;
    this.z1 = this.b1 * x - this.a1 * y + this.z2;
    this.z2 = this.b2 * x - this.a2 * y;
    if (Math.abs(this.z1) < 1e-20) this.z1 = 0;
    if (Math.abs(this.z2) < 1e-20) this.z2 = 0;
    return y;
  }
}

class Band {
  private readonly low: Biquad;
  private readonly high: Biquad;
  constructor(rate: number, lo: number, hi: number) {
    this.high = new Biquad(rate, lo, true);
    this.low = new Biquad(rate, hi, false);
  }
  step(x: number) { return this.low.step(this.high.step(x)); }
}

class Transients {
  private fast = 0;
  private slow = 0;
  private envelope = 0;
  private readonly attack: number;
  private readonly average: number;
  private readonly release: number;
  constructor(rate: number) {
    this.attack = pole(rate, .001);
    this.average = pole(rate, .055);
    this.release = pole(rate, .012);
  }
  step(sample: number, threshold: number) {
    const amp = Math.abs(sample);
    this.fast += this.attack * (amp - this.fast);
    this.slow += this.average * (amp - this.slow);
    const g = Math.max(0, Math.min(1, (this.fast - this.slow * (1 + threshold)) / (this.fast + 1e-7) * 3));
    this.envelope += (g > this.envelope ? this.attack : this.release) * (g - this.envelope);
    if (this.fast < 1e-20) this.fast = 0;
    if (this.slow < 1e-20) this.slow = 0;
    if (this.envelope < 1e-20) this.envelope = 0;
    return this.envelope;
  }
}

class History {
  private readonly samples: Float32Array;
  private readonly mask: number;
  private cursor = 0;
  constructor(rate: number) {
    const size = 2 ** Math.ceil(Math.log2(rate * .16));
    this.samples = new Float32Array(size);
    this.mask = size - 1;
  }
  push(x: number) { this.samples[this.cursor] = x; this.cursor = (this.cursor + 1) & this.mask; }
  tap(offset: number) { return this.samples[(this.cursor - 1 - offset) & this.mask]; }
}

class Diffuser {
  private readonly delays: number[];
  private readonly signs: number[];
  constructor(rate: number, start: number, end: number, seed: number) {
    this.delays = Array.from({ length: 6 }, (_, i) => {
      const f = (i + .1 + ((seed * (i + 3) * 37) % 79) / 100) / 6;
      return Math.round(rate * (start + f * (end - start)) / 1000);
    });
    this.signs = this.delays.map((_, i) => ((seed ^ (seed >> i) ^ i) & 1 ? -.21 : .21) * (1 - i * .075));
  }
  step(history: History) {
    let x = 0;
    for (let i = 0; i < this.delays.length; i++) x += this.signs[i] * history.tap(this.delays[i]);
    return x;
  }
}

class AmbientFeed {
  private readonly diffusion: Diffuser;
  private readonly band: Band;
  constructor(rate: number, lo: number, hi: number, start: number, end: number, seed: number) {
    this.diffusion = new Diffuser(rate, start, end, seed);
    this.band = new Band(rate, lo, hi);
  }
  step(source: History) { return this.band.step(this.diffusion.step(source)); }
}

const TOP_EDGES = [250, 600, 1200, 2400, 4800, 8000, 16000];
const SIDE_BANDS = [[250, 400, 7, 18], [400, 1800, 2, 11], [1800, 5000, 3, 13], [250, 5000, 20, 45], [5000, 12000, 4, 16]];
const tails = (rate: number, bands: number[][], seed: number) =>
  bands.map(([lo, hi, first, last], i) => new AmbientFeed(rate, lo, hi, first, last, seed + i * 7));

export class Upmixer {
  private readonly bass: BassSplit;
  private readonly attackL: Transients;
  private readonly attackR: Transients;
  private readonly centre: Band;
  private readonly side: History;
  private readonly diffuseL: History;
  private readonly diffuseR: History;
  private readonly bassSide: History;
  private readonly diffuseMono: History;
  private readonly sideL: AmbientFeed[];
  private readonly sideR: AmbientFeed[];
  private readonly topL: AmbientFeed[];
  private readonly topR: AmbientFeed[];
  private readonly rear: AmbientFeed[];
  private readonly sub: AmbientFeed[];
  private readonly gains = new Float32Array(CHANNELS.length).fill(1);
  private readonly frame = new Float64Array(CHANNELS.length);
  private readonly correlationRate: number;
  private midEnergy = 0;
  private sideEnergy = 0;
  private readonly trim = new Float32Array(CHANNELS.length).fill(1);
  static readonly latencySamples = LATENCY;

  constructor(rate: number) {
    this.bass = new BassSplit(rate);
    this.attackL = new Transients(rate); this.attackR = new Transients(rate);
    this.centre = new Band(rate, 300, 4000);
    this.side = new History(rate);
    this.diffuseL = new History(rate); this.diffuseR = new History(rate);
    this.bassSide = new History(rate);
    this.diffuseMono = new History(rate);
    this.sideL = tails(rate, SIDE_BANDS, 5);
    this.sideR = tails(rate, SIDE_BANDS, 23);
    const top = TOP_EDGES.slice(1).map((hi, i) => [TOP_EDGES[i], hi, 25 + i * 4, 52 + i * 4]);
    this.topL = tails(rate, top, 53);
    this.topR = tails(rate, top, 103);
    this.rear = [
      new AmbientFeed(rate, 180, 5400, 60, 100, 17),
      new AmbientFeed(rate, 120, 400, 36, 61, 37),
      new AmbientFeed(rate, 250, 2000, 103, 146, 101),
      new AmbientFeed(rate, 120, 400, 38, 65, 79),
      new AmbientFeed(rate, 180, 5400, 60, 100, 97),
    ];
    this.sub = [new AmbientFeed(rate, 40, 100, 34, 66, 31), new AmbientFeed(rate, 40, 100, 40, 72, 47)];
    this.correlationRate = pole(rate, .035);
  }

  setTrim(channel: number, dB: number) {
    if (Number.isInteger(channel) && channel >= 0 && channel < CHANNELS.length && Number.isFinite(dB)) {
      this.trim[channel] = dB <= -60 ? 0 : 10 ** (Math.max(-60, Math.min(12, dB)) / 20);
    }
  }

  process(left: Float32Array | undefined, right: Float32Array | undefined, first: Float32Array[], second: Float32Array[],
    crossover = 80, threshold = .45, strength = .65) {
    const out = this.frame, bass = this.bass;
    for (let n = 0; n < first[0].length; n++) {
      bass.step(left?.[n] ?? 0, right?.[n] ?? left?.[n] ?? 0, crossover);
      const l = bass.dryL - bass.lowL, r = bass.dryR - bass.lowR;
      const attackL = this.attackL.step(l, threshold), attackR = this.attackR.step(r, threshold);
      out[LEFT] = l * attackL; out[RIGHT] = r * attackR;
      const roomL = l - out[LEFT], roomR = r - out[RIGHT];
      const m = (roomL + roomR) * .5, s = (roomL - roomR) * .5;
      this.midEnergy += this.correlationRate * (m * m - this.midEnergy);
      this.sideEnergy += this.correlationRate * (s * s - this.sideEnergy);
      const coherence = Math.max(0, (this.midEnergy - this.sideEnergy) / (this.midEnergy + this.sideEnergy + 1e-12));
      const anchor = this.centre.step(m * coherence);
      out[CENTRE] = anchor;
      this.side.push(s);
      this.diffuseL.push(roomL - anchor);
      this.diffuseR.push(roomR - anchor);
      this.diffuseMono.push(m - anchor);
      this.bassSide.push((bass.lowL - bass.lowR) * .5 * (1 - Math.max(attackL, attackR)));
      for (let i = 0; i < 5; i++) {
        out[LEFT_SIDE + i] = strength * this.sideL[i].step(this.side);
        out[RIGHT_SIDE + i] = -strength * this.sideR[i].step(this.side);
      }
      for (let i = 0; i < 6; i++) {
        out[LEFT_TOP + i] = strength * this.topL[i].step(this.diffuseL);
        out[RIGHT_TOP + i] = strength * this.topR[i].step(this.diffuseR);
      }
      out[LEFT_REAR_OUTER] = strength * this.rear[0].step(this.side);
      out[RIGHT_REAR_OUTER] = -strength * this.rear[4].step(this.side);
      out[LEFT_REAR_INNER] = strength * this.rear[1].step(this.diffuseL);
      out[RIGHT_REAR_INNER] = strength * this.rear[3].step(this.diffuseR);
      // An uncorrelated late mono estimate from the ambience remaining after centre extraction.
      out[REAR_CENTRE] = strength * this.rear[2].step(this.diffuseMono);
      out[REAR_SUB_L] = strength * this.sub[0].step(this.bassSide);
      out[REAR_SUB_R] = -strength * this.sub[1].step(this.bassSide);
      out[FRONT_SUB_L] = bass.lowL - FOLD_L[REAR_SUB_L] * out[REAR_SUB_L];
      out[FRONT_SUB_R] = bass.lowR - FOLD_R[REAR_SUB_R] * out[REAR_SUB_R];
      let restL = roomL - anchor, restR = roomR - anchor;
      for (let i = LEFT_SIDE; i < FRONT_SUB_L; i++) {
        restL -= FOLD_L[i] * out[i];
        restR -= FOLD_R[i] * out[i];
      }
      for (let i = LEFT_TOP; i < CHANNELS.length; i++) {
        restL -= FOLD_L[i] * out[i];
        restR -= FOLD_R[i] * out[i];
      }
      out[LEFT_WIDE] = restL; out[RIGHT_WIDE] = restR;
      for (let i = 0; i < first.length; i++) {
        this.gains[i] += .001 * (this.trim[i] - this.gains[i]);
        first[i][n] = this.gains[i] * out[i];
      }
      for (let i = 0; i < second.length; i++) {
        const ch = i + first.length;
        this.gains[ch] += .001 * (this.trim[ch] - this.gains[ch]);
        second[i][n] = this.gains[ch] * out[ch];
      }
    }
  }
}
