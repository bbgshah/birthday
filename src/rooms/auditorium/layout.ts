

// Pure numbers, floor heights and collision for the auditorium. No three.js here, so every other file can import it.
export type Point = { x: number; y: number; z: number };
export type Bounds = { x1: number; x2: number; z1: number; z2: number };
export type SeatSpot = {
  k: string; n: string; fit?: boolean; x: number; y: number; z: number; yaw: number; pitch: number;
  out: { x: number; z: number; yaw: number };
};
export type ControlRoom = Bounds & { id: string; side: -1 | 1; doorX: number };

export const WALL = .2;
const eastX = -4.3;
const southZ = 15;

// The lift connection stays fixed. The screen end extends five metres to give the rear level room.
const AUDITORIUM_LENGTH = 29;
export const AUDITORIUM = {
  x1: eastX - AUDITORIUM_LENGTH, x2: eastX, z1: -4, z2: southZ,
  x: eastX - AUDITORIUM_LENGTH / 2, z: (southZ - 4) / 2, height: 12,
};
export const AUDITORIUM_DOOR = { x: eastX + WALL / 2, z: AUDITORIUM.z, width: 2.2, height: 2.6 };

// Big curved ultrawide screen on the west wall. Everything that frames it follows the same arc around a focal
// point `CENTER` in the seating area (dark timber backdrop, plinth and edge lights), which is what makes the
// curve read from the seats. The TV interface and video are drawn on the panel.
const SCREEN_RADIUS = 12;
const PANEL_WIDTH = 18;
const APEX = AUDITORIUM.x1 + .9;
export const SCREEN = {
  panelWidth: PANEL_WIDTH, panelHeight: 8, bottom: 3.6, apex: APEX, z: AUDITORIUM.z, radius: SCREEN_RADIUS,
};
export const CENTER = { x: APEX + SCREEN_RADIUS, z: AUDITORIUM.z };
export const BACKDROP = { radius: SCREEN_RADIUS + .6, half: (48 * Math.PI) / 180 };

// The screen floats (bottom 3.6 m). Under it a curved wall (same arc as the screen, 0.8 m closer to the seats) forms a closed landing. A fan of stairs, rotated around CENTER like the screen, runs from the deck down to it.
export const UNDER = {
  half: PANEL_WIDTH / SCREEN_RADIUS / 2,   // the fan spans the screen's wrap
  rTop: 3, rBot: SCREEN_RADIUS - 1.8, rDoor: SCREEN_RADIUS - .8, steps: 16,
  top: SCREEN.bottom - .3, endHalf: BACKDROP.half,
};
export const FAN_W = UNDER.rTop * Math.sin(UNDER.half); // half-width of the fan where it meets the deck
// Point at radius r and angle phi (0 = straight toward the screen, + toward +z) around CENTER.
export const polar = (r: number, phi: number) => ({ x: CENTER.x - r * Math.cos(phi), z: CENTER.z + r * Math.sin(phi) });

// The two long side flights connect the seating deck to the upper control level.
export const DECK_Y = 3.4;
export const TIER_Y = 6.4;
export const MEZZANINE_THICKNESS = .42;
export const CTRL_X = eastX - 6;
export const TIER_X = eastX - 10.7;
export const MEZZANINE: Bounds = { x1: TIER_X, x2: eastX, z1: AUDITORIUM.z1, z2: AUDITORIUM.z2 };
export const FOYER = { z1: AUDITORIUM_DOOR.z - 3, z2: AUDITORIUM_DOOR.z + 3 };
export const STAIR_X = TIER_X - 6.2;
export const SIDE_STEPS = 17;
export const FLIGHT = { x1: CTRL_X, x2: eastX - 2.1, steps: 17 };
const SIDE_W = 1.85;
export const SIDE_STAIRS: Bounds[] = [
  { x1: STAIR_X, x2: TIER_X, z1: AUDITORIUM.z1, z2: AUDITORIUM.z1 + SIDE_W },
  { x1: STAIR_X, x2: TIER_X, z1: AUDITORIUM.z2 - SIDE_W, z2: AUDITORIUM.z2 },
];
export const MEZZANINE_POSTS = [-6.4, 6.4].map(dz => ({
  x: TIER_X + .28, z: AUDITORIUM.z + dz, width: .36, depth: .42,
}));

// The deck ends in a straight front edge with a fan of stairs (UNDER) leading down toward the screen. Half-height glass guards close the rest of the edge.
export const FRONT_X = CENTER.x - UNDER.rTop * Math.cos(UNDER.half);

// Frameless glass guards [x1, z1, x2, z2, base y, height]; drawn by levels.ts and also solid for the player.
// The deck's front guards, facing the screen, are half height so they never cut into the view.
export const GUARD_H = 1.05;
const zN = AUDITORIUM.z1 + SIDE_W, zS = AUDITORIUM.z2 - SIDE_W;
export const RAILS: [number, number, number, number, number, number][] = [
  [TIER_X, zN, TIER_X, zS, TIER_Y, GUARD_H],
  [CTRL_X, FOYER.z1 - WALL / 2, eastX, FOYER.z1 - WALL / 2, DECK_Y, GUARD_H],
  [CTRL_X, FOYER.z2 + WALL / 2, eastX, FOYER.z2 + WALL / 2, DECK_Y, GUARD_H],
  [FRONT_X, AUDITORIUM.z1, FRONT_X, AUDITORIUM.z - FAN_W, DECK_Y, GUARD_H / 2],
  [FRONT_X, AUDITORIUM.z + FAN_W, FRONT_X, AUDITORIUM.z2, DECK_Y, GUARD_H / 2],
];

export const CONTROL_DOOR = { width: 1.45, height: 2.35 };
export const CONTROL_HEIGHT = 3.4;
export const CONTROL_ROOMS: ControlRoom[] = [
  { id: "AUD-N", side: -1, x1: TIER_X + 1.78, x2: eastX - 1.75, z1: zN + WALL, z2: AUDITORIUM.z - 1.3, doorX: eastX - 3.35 },
  { id: "AUD-S", side: 1, x1: TIER_X + 1.78, x2: eastX - 1.75, z1: AUDITORIUM.z + 1.3, z2: zS - WALL, doorX: eastX - 3.35 },
];
export const controlDoorZ = (r: ControlRoom) => (r.side < 0 ? r.z2 + WALL / 2 : r.z1 - WALL / 2);
export const LOWER_BAYS: ControlRoom[] = [
  { id: "piano", side: -1, x1: CTRL_X, x2: eastX, z1: AUDITORIUM.z1, z2: FOYER.z1 - WALL, doorX: eastX - 1.2 },
  { id: "south bay", side: 1, x1: CTRL_X, x2: eastX, z1: FOYER.z2 + WALL, z2: AUDITORIUM.z2, doorX: eastX - 1.2 },
];
export const POCKETS: Bounds[] = [
  { x1: CTRL_X, x2: eastX, z1: AUDITORIUM.z1, z2: FOYER.z1 },
  { x1: CTRL_X, x2: eastX, z1: FOYER.z2, z2: AUDITORIUM.z2 },
];
export const PIANO = { x: SCREEN.apex + 7.4, z: AUDITORIUM.z };
const PIANO_GALLERY_END = PIANO.x - 2.4;

// Reference listening position on the deck, at the screen's focal point.
export const LISTENER = { x: CENTER.x - .4, z: AUDITORIUM.z };
// Six seats in one row on the deck, facing the screen.
export const SEATS = Array.from({ length: 6 }, (_, i) => ({ x: LISTENER.x, z: LISTENER.z + (i - 2.5) * 1.1 }));
export function seatSpot(seat: { x: number; z: number }, i: number): SeatSpot {
  return {
    k: "bench", n: `auditorium seat ${i + 1}`, fit: true, // fit: widen the view on tall (portrait) screens so the wide panel is not cropped
    x: seat.x - .05, y: DECK_Y + 1.12, z: seat.z, yaw: Math.PI / 2, pitch: .25,
    out: { x: seat.x + 1, z: seat.z, yaw: Math.PI / 2 },
  };
}

// Floor height. The player's level is remembered between frames (floorAt runs once per frame), so one (x, z)
// with several surfaces above it (tier over the foyer stairs) resolves to the one the player is standing on.
let level = 0;
function surfaces(x: number, z: number): number[] {
  const s: number[] = [], foyer = z > FOYER.z1 && z < FOYER.z2;
  if (x > eastX || x >= FLIGHT.x2 || (x > CTRL_X && !foyer)) s.push(0);
  if (foyer && x > CTRL_X && x < FLIGHT.x2) s.push((DECK_Y * (FLIGHT.x2 - x)) / (FLIGHT.x2 - CTRL_X));
  if (x <= CTRL_X && x >= FRONT_X && z >= AUDITORIUM.z1 && z <= AUDITORIUM.z2) s.push(DECK_Y);
  const dx = CENTER.x - x, dz = z - CENTER.z, r = Math.hypot(dx, dz), fan = Math.abs(Math.atan2(dz, dx)) <= UNDER.half;
  if (fan && r >= UNDER.rTop && r <= UNDER.rBot) { // fan of stairs: a ramp through the tread centres
    const run = (UNDER.rBot - UNDER.rTop) / UNDER.steps, rise = DECK_Y / UNDER.steps;
    s.push(Math.min(DECK_Y, ((UNDER.rBot - r) / run + .5) * rise));
  }
  if (fan && r < UNDER.rTop && x < FRONT_X) s.push(DECK_Y); // deck apron between the front edge and the first step
  if (x > CTRL_X && POCKETS.some(b => x <= b.x2 && z >= b.z1 && z <= b.z2)) s.push(DECK_Y);
  if (x >= STAIR_X && x < TIER_X && SIDE_STAIRS.some(b => z >= b.z1 && z <= b.z2)) {
    s.push(DECK_Y + ((x - STAIR_X) / (TIER_X - STAIR_X)) * (TIER_Y - DECK_Y));
  }
  if (x >= MEZZANINE.x1 && x <= MEZZANINE.x2 && z >= MEZZANINE.z1 && z <= MEZZANINE.z2) s.push(TIER_Y);
  if (GALLERY.some(b => x > b.x1 && x < b.x2 && z > b.z1 && z < b.z2)) s.push(0);
  return s.length ? s : [0];
}
export function floorAt(x: number, z: number, previous = level) {
  const all = surfaces(x, z), reach = previous + .5;
  let best = -1;
  for (const y of all) if (y <= reach && y > best) best = y;
  return (level = best < 0 ? Math.min(...all) : best);
}

// Solid obstacles, each active only while the player is within [lo, hi) of floor level.
type Block = Bounds & { lo: number; hi: number };
const BLOCKS: Block[] = [];
const UP = DECK_Y - .1;
const solid = (b: Bounds, lo: number, hi: number) => { BLOCKS.push({ ...b, lo, hi }); };
export const controlSolid = (b: Bounds) => solid(b, TIER_Y - .1, TIER_Y + CONTROL_HEIGHT);
for (const s of SEATS) solid({ x1: s.x - .36, x2: s.x + .36, z1: s.z - .38, z2: s.z + .38 }, DECK_Y - .1, DECK_Y + 1);
for (const [x1, z1, x2, z2, y] of RAILS) {
  solid({ x1: Math.min(x1, x2) - .04, x2: Math.max(x1, x2) + .04, z1: Math.min(z1, z2) - .04, z2: Math.max(z1, z2) + .04 }, y - .1, y + .45);
}
for (const z of [zN, zS]) {
  solid({ x1: STAIR_X, x2: TIER_X - .04, z1: z - .045, z2: z + .045 }, UP, TIER_Y - .08);
}
for (const { x, z, width, depth } of MEZZANINE_POSTS) {
  solid({ x1: x - width / 2, x2: x + width / 2, z1: z - depth / 2, z2: z + depth / 2 }, 0, TIER_Y - .2);
}
// A clear opening in the north bay pairs with the gallery under the seating deck.
const OPEN_Z = .8;
const GALLERY: Bounds[] = [
  { x1: FRONT_X, x2: CTRL_X, z1: OPEN_Z, z2: 9.4 },     // under the deck
  { x1: PIANO_GALLERY_END, x2: FRONT_X, z1: 4.6, z2: 9.4 },    // under the fan of stairs, around the piano
];
const [NORTH, SOUTH] = LOWER_BAYS, GAP = CONTROL_DOOR.width / 2;
// Glass cover walls as [x1, z1, x2, z2] (drawn by cover.ts, solid below the deck).
export const COVERS: [number, number, number, number][] = [
  [CTRL_X, controlDoorZ(NORTH), NORTH.doorX - GAP, controlDoorZ(NORTH)], [NORTH.doorX + GAP, controlDoorZ(NORTH), eastX, controlDoorZ(NORTH)], // north void, foyer side with its doorway
  [CTRL_X, NORTH.z1, CTRL_X, OPEN_Z],                                                                                                         // north void, west side up to the gallery opening
  [CTRL_X, controlDoorZ(SOUTH), eastX, controlDoorZ(SOUTH)], [CTRL_X, SOUTH.z1, CTRL_X, SOUTH.z2],                                            // south void, sealed
  [FRONT_X, OPEN_Z, CTRL_X, OPEN_Z], [CTRL_X, controlDoorZ(NORTH), CTRL_X, 9.4], [PIANO_GALLERY_END, 9.4, CTRL_X, 9.4],                                   // gallery under the deck
  [PIANO_GALLERY_END, 4.6, FRONT_X, 4.6], [PIANO_GALLERY_END, 4.6, PIANO_GALLERY_END, 9.4],                                                                                       // gallery under the stairs
];
for (const [x1, z1, x2, z2] of COVERS) {
  const b = { x1: Math.min(x1, x2) - .05, x2: Math.max(x1, x2) + .05, z1: Math.min(z1, z2) - .05, z2: Math.max(z1, z2) + .05 };
  // The foyer flight climbs through this line to the deck, so its opening is never solid.
  if (x1 === CTRL_X && x2 === CTRL_X && z1 <= FOYER.z1 && z2 >= FOYER.z2) {
    solid({ ...b, z2: FOYER.z1 }, 0, UP);
    solid({ ...b, z1: FOYER.z2 }, 0, UP);
  } else solid(b, 0, UP);
}
// Upper control room walls with a clear opening at each door.
for (const r of CONTROL_ROOMS) {
  const wz1 = r.side < 0 ? r.z2 : r.z1 - WALL, wz2 = r.side < 0 ? r.z2 + WALL : r.z1, out = r.side < 0 ? r.z1 - WALL : r.z2;
  controlSolid({ x1: r.x1 - WALL, x2: r.x1, z1: r.side < 0 ? r.z1 : wz1, z2: r.side < 0 ? wz2 : r.z2 });
  controlSolid({ x1: r.x1 - WALL, x2: r.doorX - GAP, z1: wz1, z2: wz2 });
  controlSolid({ x1: r.doorX + GAP, x2: r.x2 + WALL, z1: wz1, z2: wz2 });
  controlSolid({ x1: r.x1 - WALL, x2: r.x2 + WALL, z1: out, z2: out + WALL });
  controlSolid({ x1: r.x2, x2: r.x2 + WALL, z1: Math.min(out, wz1), z2: Math.max(out + WALL, wz2) });
}

// Fan stairs, deck edge and the wall under the screen: kept apart and only tested near the screen.
const NEAR: Block[] = [];
const near = (b: Bounds, lo: number, hi: number) => { NEAR.push({ ...b, lo, hi }); };
{
  const run = (UNDER.rBot - UNDER.rTop) / UNDER.steps;
  for (let k = 0; k < UNDER.steps; k++) for (const sgn of [-1, 1]) {
    const a = polar(UNDER.rTop + k * run, sgn * UNDER.half), b = polar(UNDER.rTop + (k + 1) * run, sgn * UNDER.half);
    near({ x1: Math.min(a.x, b.x) - .05, x2: Math.max(a.x, b.x) + .05, z1: Math.min(a.z, b.z) - .05, z2: Math.max(a.z, b.z) + .05 }, 0, 99);
  }
  // The deck's closed front edge beside the fan, and the curved wall under the screen with its end plates.
  near({ x1: FRONT_X - .1, x2: FRONT_X + .1, z1: AUDITORIUM.z1, z2: AUDITORIUM.z - FAN_W }, 0, UP);
  near({ x1: FRONT_X - .1, x2: FRONT_X + .1, z1: AUDITORIUM.z + FAN_W, z2: AUDITORIUM.z2 }, 0, UP);
  const d = .035;
  for (const sgn of [-1, 1]) {
    for (let p = 0; p < UNDER.endHalf; p += d) {
      const a = polar(UNDER.rDoor, sgn * p), b = polar(UNDER.rDoor, sgn * (p + d));
      near({ x1: Math.min(a.x, b.x) - .08, x2: Math.max(a.x, b.x) + .08, z1: Math.min(a.z, b.z) - .08, z2: Math.max(a.z, b.z) + .08 }, 0, UP);
    }
    for (let r = UNDER.rDoor; r <= BACKDROP.radius; r += .4) {
      const a = polar(r, sgn * UNDER.endHalf);
      near({ x1: a.x - .1, x2: a.x + .1, z1: a.z - .1, z2: a.z + .1 }, 0, UP);
    }
  }
}

export function isBlocked(x: number, z: number, margin: number) {

  if (x < FRONT_X + .5 && hit(NEAR, x, z, margin)) return true;
  return hit(BLOCKS, x, z, margin);
}
function hit(list: Block[], x: number, z: number, margin: number) {
  for (const b of list) {
    if (level >= b.lo && level < b.hi && x > b.x1 - margin && x < b.x2 + margin && z > b.z1 - margin && z < b.z2 + margin) return true;
  }
  return false;
}
