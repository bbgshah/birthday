import assert from "node:assert/strict";
import test from "node:test";
import { AUDITORIUM, CENTER } from "../src/rooms/auditorium/layout.ts";
import { EAR_Y, HALL } from "../src/rooms/auditorium/hall-speakers.ts";
import {
  BANKS, BANK_WIDTH, CENTRE, CHANNEL_COUNT, HEIGHT, LFE, SPEAKERS, TOP,
} from "../src/rooms/auditorium/studio/channels.ts";
import { DiscreteMixer, OUTPUT_CEILING, safeSample } from "../src/rooms/auditorium/studio/discrete.ts";
import { readPCM, unpackPCM } from "../src/rooms/auditorium/studio/pcm.ts";

const RATE = 48000;
const planes = (frames = 128) => Array.from({ length: CHANNEL_COUNT }, () => new Float32Array(frames));
const banks = channels => Array.from({ length: BANKS }, (_, i) => channels.slice(i * BANK_WIDTH, (i + 1) * BANK_WIDTH));

test("42 unique speaker anchors match the tagged layout and reference-seat elevations", () => {
  assert.equal(HALL.length, 42);
  assert.equal(new Set(HALL.map(p => p.id)).size, 42);
  assert.deepEqual(["X", "Y", "Z"].map(layer => SPEAKERS.filter(p => p.layer === layer).length), [22, 4, 16]);
  assert.deepEqual(SPEAKERS.filter(p => p.zone === "Screen").map(p => p.id), ["L", "LC", "C", "RC", "R"]);
  for (const [i, p] of HALL.entries()) {
    assert.ok(p.x >= AUDITORIUM.x1 && p.x <= AUDITORIUM.x2);
    assert.ok(p.z >= AUDITORIUM.z1 && p.z <= AUDITORIUM.z2);
    const elevation = Math.atan2(p.y - EAR_Y, Math.hypot(p.x - (CENTER.x - .4), p.z - AUDITORIUM.z)) * 180 / Math.PI;
    if (i < LFE) assert.equal(elevation, 0);
    if (i >= HEIGHT && i < TOP) assert.ok(elevation >= 30 && elevation <= 45);
    if (i >= TOP) assert.ok(elevation >= 50 && elevation <= 90 && p.y === AUDITORIUM.height);
  }
});

test("42 independent stems retain their samples and do not share output buffers", () => {
  const source = planes(), output = planes();
  source.forEach((feed, i) => { feed[i] = .25 + i / 1024; feed[i + CHANNEL_COUNT] = -.125; });
  new DiscreteMixer(RATE).render(banks(source), banks(output));
  assert.deepEqual(output, source);
  assert.equal(new Set(output.map(feed => feed.buffer)).size, CHANNEL_COUNT);
});

test("dry impulse stays at C at exactly the input sample, with no duplicates above −40 dB", () => {
  const dsp = new DiscreteMixer(RATE), dry = new Float32Array(128);
  const output = planes();
  const input = banks(planes());
  dry[127] = .5;
  dsp.render([...input, [dry]], banks(output));
  assert.equal(output[CENTRE][127], .5);
  for (const [index, feed] of output.entries()) {
    for (let i = 0; i < feed.length; i++) if (index !== CENTRE || i !== 127) assert.ok(Math.abs(feed[i]) <= .005);
  }
  for (let block = 0; block < 90; block++) {
    dsp.render(input, banks(output));
    assert.ok(output.every(feed => feed.every(sample => sample === 0)));
  }
});

test("the independent height send rejects DC and ducks under dry transients", () => {
  const output = planes(), send = new Float32Array(128).fill(.5), dry = new Float32Array(128);
  const input = banks(planes());
  const dsp = new DiscreteMixer(RATE);
  dsp.render([...input, [], [send]], banks(output));
  const early = output[HEIGHT][0], late = output[HEIGHT][127];
  assert.ok(early > .08 && late < early / 10);
  dry[0] = .5;
  new DiscreteMixer(RATE).render([...input, [dry], [send]], banks(output));
  assert.equal(output[CENTRE][0], .5);
  assert.ok(Math.abs(output[HEIGHT][0]) < .005);
  assert.ok(output.every((feed, i) => i === CENTRE || i === HEIGHT || feed.every(x => x === 0)));
});

test("peak and bounds stress has a soft knee and never leaks stale, non-finite or unaddressed samples", () => {
  const dsp = new DiscreteMixer(NaN), input = planes(), output = planes();
  for (let i = 0; i < CHANNEL_COUNT; i++) dsp.setGain(i, 1e30);
  for (const id of [-1, CHANNEL_COUNT, 99999, NaN, 2.5]) dsp.setGain(id, 0);
  for (const val of [NaN, Infinity, -Infinity]) dsp.setGain(0, val);
  input.forEach(feed => { feed.fill(1e15); feed[1] = NaN; feed[2] = -Infinity; feed[3] = -1e15; });
  const out = banks(output), inBuses = banks(input);
  for (let i = 0; i < 12000; i++) dsp.render(inBuses, out); // 32 seconds at 48 kHz
  for (const feed of output) {
    assert.ok(feed.every(sample => Number.isFinite(sample) && Math.abs(sample) <= OUTPUT_CEILING));
    assert.ok(feed[0] > .8 && feed[3] < -.8 && feed[1] === 0 && feed[2] === 0);
  }
  assert.ok(safeSample(1.1) > safeSample(1));
  assert.ok(safeSample(1e300) <= OUTPUT_CEILING);
  const extra = new Float32Array(256).fill(.99);
  out[0].push(extra);
  dsp.render([[new Float32Array([.05])]], [...out, [extra]]);
  assert.ok(Math.abs(output[0][0] - .4) < 1e-6);
  assert.ok(output[0].subarray(1).every(sample => sample === 0));
  assert.ok(output.slice(1).every(feed => feed.every(sample => sample === 0)));
  assert.ok(extra.every(sample => sample === 0));
});

function wave(channels, frames) {
  const stride = channels * 4;
  const raw = new ArrayBuffer(44 + frames * stride);
  const data = new DataView(raw);
  const four = (at, str) => Array.from(str).forEach((c, i) => data.setUint8(at + i, c.charCodeAt(0)));
  four(0, "RIFF"); four(8, "WAVE"); four(12, "fmt "); four(36, "data");
  data.setUint32(4, raw.byteLength - 8, true);
  data.setUint32(16, 16, true);
  data.setUint16(20, 3, true);
  data.setUint16(22, channels, true);
  data.setUint32(24, RATE, true);
  data.setUint32(28, RATE * stride, true);
  data.setUint16(32, stride, true);
  data.setUint16(34, 32, true);
  data.setUint32(40, raw.byteLength - 44, true);
  return data;
}

test("interleaved WAV preserves all 42 slots plus the two optional bus lanes", async () => {
  const lanes = CHANNEL_COUNT + 2, raw = wave(lanes, 3);
  for (let i = 0; i < lanes; i++) raw.setFloat32(44 + (i + lanes) * 4, i / 128, true);
  raw.setFloat32(44 + (lanes - 1 + 2 * lanes) * 4, Infinity, true);
  const format = await readPCM(new Blob([raw.buffer]), RATE);
  assert.equal(format.frames, 3);
  const output = Array.from({ length: lanes }, () => new Float32Array(6).fill(1));
  unpackPCM(format, new DataView(raw.buffer, 44), output, 6);
  output.forEach((feed, i) => assert.deepEqual([...feed], [0, i / 128, 0, 0, 0, 0]));
  await assert.rejects(readPCM(new Blob([raw.buffer]), 44100), /match the sample clock/);
  await assert.rejects(readPCM(new Blob([raw.buffer.slice(0, -1)]), RATE), /complete/);
  await assert.rejects(readPCM(new Blob([wave(CHANNEL_COUNT - 1, 1).buffer]), RATE), /42, 43 or 44/);
});

test("media surround has bounded sends to every derived feed across the 42-speaker layout", async () => {
  const { mediaSends } = await import("../src/rooms/auditorium/studio/media-surround.ts");
  for (let i = 0; i < CHANNEL_COUNT; i++) {
    const sends = mediaSends(i);
    if (i === 0 || i === 4) assert.deepEqual(sends, []);
    else assert.ok(sends.length && sends.reduce((sum, [, gain]) => sum + Math.abs(gain), 0) <= .55);
  }
  for (let i = LFE; i < HEIGHT; i++) assert.ok(mediaSends(i).every(([feed]) => feed.startsWith("bass")));
  for (let i = HEIGHT; i < TOP; i++) assert.ok(mediaSends(i).every(([feed]) => feed.startsWith("height") || feed === "upperRoom"));
  for (let i = TOP; i < CHANNEL_COUNT; i++) assert.ok(mediaSends(i).every(([feed]) => feed.startsWith("top") || feed === "upperRoom"));
  const bass = Array.from({ length: 4 }, (_, i) => mediaSends(LFE + i)[0][0]);
  assert.equal(new Set(bass).size, 4);
  assert.notDeepEqual(mediaSends(5), mediaSends(9));
  assert.notDeepEqual(mediaSends(5), mediaSends(10));
  assert.notDeepEqual(mediaSends(HEIGHT), mediaSends(HEIGHT + 4));
  assert.notDeepEqual(mediaSends(HEIGHT), mediaSends(TOP));
  assert.deepEqual(mediaSends(-1), []);
  assert.deepEqual(mediaSends(CHANNEL_COUNT), []);
});

test("seated taps and swipes stay relative to the chair across full turns", async () => {
  const { seatedYaw, isLookDrag } = await import("../src/rooms/seated-look.ts");
  assert.equal(isLookDrag(6, -8), false);
  assert.equal(isLookDrag(12, 0), true);
  for (const centre of [-3.14, 0, 3.14]) {
    for (const turns of [-3, -1, 0, 1, 4]) {
      for (const delta of [-2, -.02, 0, .02, 2]) {
        const result = seatedYaw(centre + turns * 2 * Math.PI + delta, centre);
        assert.ok(Math.abs(result - centre - Math.max(-1.3, Math.min(1.3, delta))) < 1e-12);
      }
    }
  }
});

test("temporary video generation failure preserves the picture and retries", async () => {
  const { paintVideo } = await import("../src/rooms/auditorium/studio/video.ts");
  const calls = [];
  const ctx = { setTransform() {}, fillRect() { calls.push("clear"); }, drawImage() { calls.push("draw"); } };
  const source = { el: {width:16, height:9}, fit:0, br:1, ct:1, sat:1, osd:[],
    render() { throw new Error("frame unavailable"); } };
  assert.equal(paintVideo(ctx, 16, 9, source), false);
  assert.deepEqual(calls, []);
  delete source.render;
  assert.equal(paintVideo(ctx, 16, 9, source), true);
  assert.deepEqual(calls, ["clear", "draw"]);
});
