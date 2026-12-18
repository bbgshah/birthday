import { BANKS, BANK_WIDTH, CENTRE, CHANNEL_COUNT, HEIGHT } from "./channels.ts";

export const OUTPUT_CEILING = .89;
const KNEE = .63;

// Memoryless soft knee. Unity under the knee, asymptotic above it, with no lookahead.
export function safeSample(value: number) {
  if (!Number.isFinite(value)) return 0;
  const magnitude = Math.abs(value);
  if (magnitude <= KNEE) return value;
  const range = OUTPUT_CEILING - KNEE;
  return Math.sign(value) * (KNEE + range * (1 - range / (range + magnitude - KNEE)));
}

type Buses = readonly (readonly Float32Array[])[];
const sample = (buffer: Float32Array | undefined, frame: number) => {
  if (!buffer || frame >= buffer.length) return 0;
  const value = buffer[frame];
  return Number.isFinite(value) ? value : 0;
};

export class DiscreteMixer {
  private readonly gain = new Float32Array(CHANNEL_COUNT).fill(1);
  private low = 0;
  private duck = 0;
  private readonly highPass: number;
  private readonly release: number;

  constructor(rate: number) {
    const sampleRate = Number.isFinite(rate) && rate >= 8000 ? rate : 48000;
    this.highPass = 1 - Math.exp(-2 * Math.PI * 180 / sampleRate);
    this.release = Math.exp(-1 / (.08 * sampleRate));
  }

  setGain(channel: number, gain: number) {
    if (!Number.isInteger(channel) || channel < 0 || channel >= CHANNEL_COUNT || !Number.isFinite(gain)) return;
    this.gain[channel] = Math.max(0, Math.min(8, gain));
  }

  render(inputs: Buses, outputs: Buses) {
    const dry = inputs[BANKS]?.[0], send = inputs[BANKS + 1]?.[0];
    const heightBank = Math.floor(HEIGHT / BANK_WIDTH);
    const heightSlot = HEIGHT % BANK_WIDTH;

    // Each browser-owned output plane is written in place. Missing input samples
    // become silence at that frame, with no catch-up, repeat, or cross-channel read.
    for (let bank = 0; bank < outputs.length; bank++) {
      const out = outputs[bank];
      const input = bank < BANKS ? inputs[bank] : undefined;
      for (let channel = 0; channel < out.length; channel++) {
        const to = out[channel];
        const from = channel < BANK_WIDTH ? input?.[channel] : undefined;
        const gain = bank < BANKS && channel < BANK_WIDTH ? this.gain[bank * BANK_WIDTH + channel] : 0;
        if (bank === 0 && channel === CENTRE) {
          for (let frame = 0; frame < to.length; frame++) {
            to[frame] = safeSample((sample(from, frame) + sample(dry, frame)) * gain);
          }
        } else if (bank === heightBank && channel === heightSlot) {
          for (let frame = 0; frame < to.length; frame++) {
            const wet = Math.max(-4, Math.min(4, sample(send, frame)));
            this.low += this.highPass * (wet - this.low);
            this.duck = Math.max(this.duck * this.release, Math.min(1, Math.abs(sample(dry, frame)) * 12));
            const reverb = (wet - this.low) * (1 - .98 * this.duck) * .22;
            to[frame] = safeSample((sample(from, frame) + (send && frame < send.length ? reverb : 0)) * gain);
          }
        } else {
          for (let frame = 0; frame < to.length; frame++) to[frame] = safeSample(sample(from, frame) * gain);
        }
      }
    }
  }
}
