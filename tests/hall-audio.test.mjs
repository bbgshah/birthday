import assert from "node:assert/strict";
import test from "node:test";
import { CHANNEL_COUNT, isSub } from "../src/rooms/auditorium/studio/channels.ts";
import {
  DEFAULT_HALL_VOLUME, HALL_GAIN, MIN_HALL_VOLUME, distanceProfile, hallDistanceGain, hallVolumeGain,
} from "../src/rooms/auditorium/studio/hall-gain.ts";
import { ROOM_PREDELAY, ROOM_RT60, roomImpulse } from "../src/rooms/auditorium/studio/hall-room.ts";
import { cableMode, plugFits } from "../src/rooms/auditorium/studio/patching.ts";

const close = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) <= eps, `${a} is not within ${eps} of ${b}`);

test("hall volume maps dB to gain, with -60 dB and invalid values muting", () => {
  assert.equal(MIN_HALL_VOLUME, -60);
  assert.equal(hallVolumeGain(MIN_HALL_VOLUME), 0);
  assert.equal(hallVolumeGain(-90), 0);
  assert.equal(hallVolumeGain(NaN), 0);
  assert.equal(hallVolumeGain(Infinity), 0);
  close(hallVolumeGain(DEFAULT_HALL_VOLUME), 1);
  close(hallVolumeGain(-6), 0.5012);
  close(hallVolumeGain(6), 1.9953);
  close(HALL_GAIN, 0.25 * 10 ** (12 / 20));
});

test("distance gain is unity inside the reference distance and never increases with range", () => {
  for (let channel = 0; channel < CHANNEL_COUNT; channel++) {
    const { ref } = distanceProfile(channel);
    assert.equal(hallDistanceGain(channel, 0), 1);
    assert.equal(hallDistanceGain(channel, ref), 1);
    let previous = 1;
    for (let d = ref; d <= 60; d += 2) {
      const g = hallDistanceGain(channel, d);
      assert.ok(g > 0 && g <= previous, `channel ${channel} at ${d} m`);
      previous = g;
    }
  }
});

test("sub channels roll off more gently than the main bed", () => {
  const subs = [], mains = [];
  for (let channel = 0; channel < CHANNEL_COUNT; channel++) (isSub(channel) ? subs : mains).push(hallDistanceGain(channel, 20));
  assert.ok(subs.length > 0 && mains.length > 0);
  assert.ok(Math.min(...subs) > Math.max(...mains));
});

test("plugs fit their own socket, and a combo socket takes XLR or TRS", () => {
  for (const kind of ["xlr", "trs", "combo"]) assert.ok(plugFits(kind, kind));
  for (const kind of ["xlr", "trs"]) {
    assert.ok(plugFits("combo", kind));
    assert.ok(plugFits(kind, "combo"));
  }
  assert.ok(!plugFits("xlr", "trs"));
  assert.ok(!plugFits("trs", "xlr"));
});

test("cable modes: same signal passes, analog mismatch changes level, anything else is silent", () => {
  assert.equal(cableMode("line", "line"), "ok");
  assert.equal(cableMode("digital", "digital"), "ok");
  assert.equal(cableMode("line", "mic"), "level");
  assert.equal(cableMode("phono", "line"), "level");
  assert.equal(cableMode("mic", "phono"), "level");
  assert.equal(cableMode("digital", "line"), "none");
  assert.equal(cableMode("line", "digital"), "none");
});

test("room impulse is deterministic, finite, decorrelated, pre-delayed and decays", () => {
  const rate = 48000, a = roomImpulse(rate), b = roomImpulse(rate);
  assert.equal(a.length, 2);
  assert.equal(a[0].length, Math.floor(rate * ROOM_RT60 * 1.1));
  assert.deepEqual(a[0], b[0]);
  assert.deepEqual(a[1], b[1]);
  assert.notDeepEqual(a[0], a[1]);
  const pre = Math.floor(rate * ROOM_PREDELAY), energy = (d, from, to) => d.slice(from, to).reduce((s, x) => s + x * x, 0);
  for (const data of a) {
    assert.ok(data.every(Number.isFinite));
    assert.ok(data.slice(0, pre).every(x => x === 0));
    assert.ok(data.slice(pre).some(x => x !== 0));
    const q = Math.floor((data.length - pre) / 4);
    assert.ok(energy(data, pre, pre + q) > 100 * energy(data, data.length - q, data.length));
  }
});
