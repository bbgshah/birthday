import assert from "node:assert/strict";
import test from "node:test";
import {
  CHANNELS, CENTRE, FOLD_L, FOLD_R, FRONT_SUB_L, FRONT_SUB_R, LEFT, LEFT_TOP,
  RIGHT, SPLIT,
} from "../src/rooms/auditorium/studio/channels.ts";
import { Upmixer } from "../src/rooms/auditorium/studio/upmix.ts";

const rate = 48000, block = 128;
function render(left, right, configure) {
  const dsp = new Upmixer(rate);
  configure?.(dsp);
  const outputs = CHANNELS.map(() => new Float32Array(left.length));
  for (let i = 0; i < left.length; i += block) {
    const views = outputs.map(row => row.subarray(i, i + block));
    dsp.process(left.subarray(i, i + block), right.subarray(i, i + block), views.slice(0, SPLIT), views.slice(SPLIT));
  }
  return outputs;
}

test("36 channels use unique feeds and the digital fold reconstructs both inputs", () => {
  assert.equal(new Set(CHANNELS).size, 36);
  let seed = 717;
  const make = (_, i) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const t = i / rate;
    const envelope = i % 3209 < 600 ? .9 : .2;
    return envelope * (Math.sin(2 * Math.PI * 64 * t) * .2 + (seed / 4294967296 - .5) * .6 + .12 * Math.sin(2 * Math.PI * 690 * t));
  };
  const left = Float32Array.from({ length: 16384 }, make);
  const right = Float32Array.from({ length: left.length }, make);
  const feeds = render(left, right);
  let error = 0;
  for (let i = 0; i < left.length; i++) {
    let l = 0, r = 0;
    for (let ch = 0; ch < feeds.length; ch++) {
      l += feeds[ch][i] * FOLD_L[ch];
      r += feeds[ch][i] * FOLD_R[ch];
    }
    error = Math.max(error, Math.abs(l - (left[i - Upmixer.latencySamples] ?? 0)),
      Math.abs(r - (right[i - Upmixer.latencySamples] ?? 0)));
  }
  assert.ok(error < 1e-7, `Maximum fold error: ${error}`);
  for (let a = 0; a < feeds.length; a++) {
    assert.ok(feeds[a].some(x => Math.abs(x) > 1e-5), CHANNELS[a]);
    for (let b = 0; b < a; b++) assert.notDeepEqual(feeds[a], feeds[b], `${CHANNELS[a]} and ${CHANNELS[b]}`);
  }
});

test("anti-phase inputs leave the correlated anchor silent, and overheads wait for the diffuse history", () => {
  const left = new Float32Array(8192);
  left[0] = .5;
  const right = left.map(x => -x);
  const feeds = render(left, right);
  assert.ok(feeds[CENTRE].every(x => Math.abs(x) < 1e-10));
  assert.ok(feeds[LEFT].some(x => Math.abs(x) > .01));
  assert.ok(feeds[RIGHT].some(x => Math.abs(x) > .01));
  assert.ok(feeds[LEFT_TOP].subarray(0, 2200).every(x => Math.abs(x) < 1e-8));
});

test("bass splitter passes sub-bass and rejects programme above crossover", () => {
  const length = 16384;
  const low = Float32Array.from({ length }, (_, i) => .4 * Math.sin(2 * Math.PI * 30 * i / rate));
  const high = Float32Array.from({ length }, (_, i) => .4 * Math.sin(2 * Math.PI * 1000 * i / rate));
  const rms = data => Math.sqrt(data.subarray(8192).reduce((total, x) => total + x * x, 0) / 8192);
  const sub = render(low, low);
  assert.ok(rms(sub[FRONT_SUB_L]) > .22);
  assert.ok(sub[FRONT_SUB_L].every((v, i) => Math.abs(v - sub[FRONT_SUB_R][i]) < 1e-8));
  assert.ok(rms(render(high, high)[FRONT_SUB_L]) < .001);
});

test("silent startup and a drained crossover do not replay stale FFT samples", () => {
  const input = new Float32Array(32768);
  input[8192] = .25;
  const feeds = render(input, new Float32Array(input.length));
  for (const feed of feeds) {
    assert.ok(feed.subarray(0, 8192).every(value => value === 0));
    assert.ok(feed.subarray(24576).every(value => Math.abs(value) < 1e-8));
  }
  assert.ok(feeds[LEFT].some(value => Math.abs(value) > .01));
});
