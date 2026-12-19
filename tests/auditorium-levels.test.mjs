import assert from "node:assert/strict";
import test from "node:test";
import {
  AUDITORIUM, CTRL_X, FLIGHT, polar, UNDER, CONTROL_ROOMS, controlDoorZ, DECK_Y, floorAt, isBlocked, LOWER_BAYS, MEZZANINE,
  MEZZANINE_POSTS, PIANO, POCKETS, SIDE_STAIRS, STAIR_X, TIER_X, TIER_Y,
} from "../src/rooms/auditorium/layout.ts";

const margin = .28;

test("both flights reach a continuous mezzanine and both control-room doors", () => {
  for (const [i, stair] of SIDE_STAIRS.entries()) {
    const room = CONTROL_ROOMS[i];
    const stairZ = (stair.z1 + stair.z2) / 2, rearX = (room.x2 + AUDITORIUM.x2) / 2;
    let x = STAIR_X - .3, z = stairZ, level = floorAt(x, z, DECK_Y);
    const route = [
      [rearX, stairZ], [rearX, AUDITORIUM.z], [room.doorX, AUDITORIUM.z],
      [room.doorX, (room.z1 + room.z2) / 2], [room.doorX, AUDITORIUM.z],
      [TIER_X + .8, AUDITORIUM.z], [TIER_X + .8, stairZ], [STAIR_X - .3, stairZ],
    ];
    for (const [endX, endZ] of route) {
      const n = Math.ceil(Math.hypot(endX - x, endZ - z) / .05);
      const dx = (endX - x) / n, dz = (endZ - z) / n;
      for (let k = 0; k < n; k++) {
        x += dx; z += dz;
        assert.equal(isBlocked(x, z, margin), false, `Route blocked near ${x.toFixed(2)}, ${z.toFixed(2)}`);
        level = floorAt(x, z, level);
        if (x >= TIER_X) assert.equal(level, TIER_Y);
      }
    }
    assert.equal(level, DECK_Y);
  }
});

test("the mezzanine retains lower deck clearance and keeps its supports and guards solid", () => {
  for (const room of CONTROL_ROOMS) {
    assert.ok(room.x1 > MEZZANINE.x1 && room.x2 < MEZZANINE.x2);
    assert.ok(room.z1 > MEZZANINE.z1 && room.z2 < MEZZANINE.z2);
    const roomZ = (room.z1 + room.z2) / 2;
    assert.equal(floorAt((room.x1 + room.x2) / 2, roomZ, TIER_Y), TIER_Y);
    assert.equal(floorAt((room.x1 + room.x2) / 2, roomZ, DECK_Y), DECK_Y);
    assert.equal(isBlocked(room.doorX, controlDoorZ(room), margin), false);
  }
  for (const post of MEZZANINE_POSTS) {
    floorAt(post.x, post.z, DECK_Y);
    assert.ok(isBlocked(post.x, post.z, margin));
  }
  floorAt(TIER_X + .4, AUDITORIUM.z, TIER_Y);
  assert.ok(isBlocked(TIER_X, AUDITORIUM.z, margin));
  for (const pocket of POCKETS) {
    assert.equal(floorAt(pocket.x2 - .4, (pocket.z1 + pocket.z2) / 2, DECK_Y), DECK_Y);
  }
});

test("the piano gallery stays reachable beneath the stairs", () => {
  let x = LOWER_BAYS[0].doorX, z = AUDITORIUM.z, level = floorAt(x, z, 0);
  for (const [endX, endZ] of [[x, 1.6], [LOWER_BAYS[0].x1 - .7, 1.6],
    [LOWER_BAYS[0].x1 - .7, AUDITORIUM.z], [PIANO.x + 2.5, PIANO.z]]) {
    const n = Math.ceil(Math.hypot(endX - x, endZ - z) / .05);
    const dx = (endX - x) / n, dz = (endZ - z) / n;
    for (let k = 0; k < n; k++) {
      x += dx; z += dz;
      assert.equal(isBlocked(x, z, margin), false, `Gallery blocked near ${x.toFixed(2)}, ${z.toFixed(2)}`);
      level = floorAt(x, z, level);
      assert.equal(level, 0);
    }
  }
});

test("piano and bench occupy the lower floor only", () => {
  for (const dx of [0,1.85]) {
    const x = PIANO.x + dx;
    floorAt(x,PIANO.z,0);
    assert.equal(isBlocked(x,PIANO.z,margin),true);
    floorAt(x,PIANO.z,DECK_Y);
    assert.equal(isBlocked(x,PIANO.z,margin),false);
  }
});

test("all piano notes fit the physical keybed and are reachable in octave windows", async () => {
  const {keyboard, frequency, NOTES} = await import("../src/rooms/auditorium/piano-notes.ts");
  const keys = keyboard(21,108);
  assert.equal(keys.filter(k => k.black).length,36);
  assert.equal(keys.filter(k => !k.black).length,52);
  assert.equal(frequency(69),440);
  assert.equal(frequency(21),27.5);
  const windows = [21,24,36,48,60,72,84].flatMap(start => keyboard(start,start+24));
  assert.deepEqual([...new Set(windows.map(k => k.note))],NOTES);
});

test("the foyer stair can still be climbed past the gallery", () => {
  let level = 0;
  for (let x = FLIGHT.x2 + .4; x >= CTRL_X - .5; x -= .05) {
    level = floorAt(x,AUDITORIUM.z,level);
    assert.equal(isBlocked(x,AUDITORIUM.z,margin),false);
  }
  assert.equal(level,DECK_Y);
});

test("the sides under the fan stairs are open at ground level but not under the low treads", () => {
  const cross = (r, from, to) => {
    let blocked = false;
    for (let i = 0; i <= 40; i++) {
      const p = polar(r, from + ((to - from) * i) / 40);
      floorAt(p.x, p.z, 0);
      blocked ||= isBlocked(p.x, p.z, margin);
    }
    return blocked;
  };
  for (const sgn of [-1, 1]) {
    assert.equal(cross(5, sgn * (UNDER.half - .12), sgn * (UNDER.half + .12)), false);
    assert.equal(cross(8.5, sgn * (UNDER.half + .12), sgn * (UNDER.half - .12)), true);
  }
});
