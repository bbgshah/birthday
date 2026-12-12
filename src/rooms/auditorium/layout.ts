import { HALL_FAR, HALL_NEAR, ROOM_LAYOUT } from "../index";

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
const southZ = ROOM_LAYOUT.get("R1")!.z2;

// Spans the bedroom, the hall and the opposite bedroom (z), and runs west from the hall (x).
const EXTRA = 2; // hall pushed this much further west to make room for the stairs under the screen
export const AUDITORIUM = {
  x1: eastX - 22 - EXTRA, x2: eastX, z1: -4, z2: southZ,
  x: eastX - 12.5 - EXTRA / 2, z: (southZ - 4) / 2, height: 12,
};
export const AUDITORIUM_DOOR = { x: eastX + WALL / 2, z: (HALL_NEAR + HALL_FAR) / 2, width: 2.2, height: 2.6 };

// Big curved ultrawide screen on the west wall. Everything that frames it follows the same arc around a focal
// point `CENTER` in the seating area (slat backdrop, plinth, edge lights, ceiling rings), which is what makes the
// curve read from the seats. The native curved UI (curvedos.ts) is drawn on the panel; the flat TV OS (`os*`) is a
// 16:9 window just in front of it, used only by the "TV Apps" mode.
export const SCREEN_RADIUS = 12;
const PANEL_WIDTH = 18;
const APEX = AUDITORIUM.x1 + .9;
const OS_WIDTH = 11.6;
export const SCREEN = {
  panelWidth: PANEL_WIDTH, panelHeight: 8, bottom: 3.6, apex: APEX, z: AUDITORIUM.z, radius: SCREEN_RADIUS,
  osWidth: OS_WIDTH, osHeight: 6.5, osBottom: 4.35,
  x: APEX + SCREEN_RADIUS - Math.sqrt(SCREEN_RADIUS ** 2 - (OS_WIDTH / 2) ** 2) + .04,
};
export const CENTER = { x: APEX + SCREEN_RADIUS, z: AUDITORIUM.z };
export const BACKDROP = { radius: SCREEN_RADIUS + .6, half: (48 * Math.PI) / 180 };
// Side-wall dressing and ceiling features start where the backdrop ends.
export const WALL_FROM = AUDITORIUM.x1 + 4.6;

// The screen floats (bottom 3.6 m). Under it a curved wall (same arc as the screen, 0.8 m closer to the seats) closes a platform
// behind an auto-opening glass door. A fan of stairs, rotated around CENTER like the screen, runs from the deck down to it.
export const UNDER = {
  half: PANEL_WIDTH / SCREEN_RADIUS / 2,   // the fan spans the screen's wrap
  rTop: 3, rBot: SCREEN_RADIUS - 1.8, rDoor: SCREEN_RADIUS - .8, steps: 16,
  top: SCREEN.bottom - .3, endHalf: BACKDROP.half, doorW: 3, doorH: 2.6,
};
export const FAN_W = UNDER.rTop * Math.sin(UNDER.half); // half-width of the fan where it meets the deck
export const underDoor = { open: () => 1 };             // set by under.ts: door progress, used for collision
// Parking hall for about 10 cars behind the door under the screen, reached by a short tunnel through the west wall.
export const GARAGE = { x1: AUDITORIUM.x1 - WALL - 25, x2: AUDITORIUM.x1 - WALL - 3, z1: AUDITORIUM.z1, z2: AUDITORIUM.z2, height: 4.5 };
export const TUNNEL = { x1: GARAGE.x2, x2: CENTER.x - BACKDROP.radius - .02, z: AUDITORIUM.z, half: 1.7, height: UNDER.top };
export const GARAGE_LIGHTS: Point[] = [
  { x: GARAGE.x2 - 6, y: GARAGE.height - .6, z: AUDITORIUM.z },
  { x: GARAGE.x1 + 6, y: GARAGE.height - .6, z: AUDITORIUM.z },
];
// Point at radius r and angle phi (0 = straight toward the screen, + toward +z) around CENTER.
export const polar = (r: number, phi: number) => ({ x: CENTER.x - r * Math.cos(phi), z: CENTER.z + r * Math.sin(phi) });

// Levels, from the entrance: ground foyer -> flight of stairs -> levitated deck (flush with the control-room roofs, with
// the seats) -> long side stairs at both ends -> terrace tier against the east wall -> long glass door onto the roof.
export const DECK_Y = 3.4;
export const TIER_Y = 6.4;                         // terrace landing above the foyer
export const CTRL_X = eastX - 6;                       // west face of the control rooms = start of the deck
export const TIER_X = eastX - 4.1;                     // front edge of the terrace tier
export const FOYER = { z1: AUDITORIUM_DOOR.z - 3, z2: AUDITORIUM_DOOR.z + 3 };
export const STAIR_X = TIER_X - 5;                    // low end of the long side flights (they climb 5 m along the walls)
export const FLIGHT = { x1: CTRL_X, x2: eastX - 2.1, steps: 17 }; // first tread is ~3 steps inside the door
const SIDE_W = 1.6;
export const SIDE_STAIRS: Bounds[] = [
  { x1: STAIR_X, x2: TIER_X, z1: AUDITORIUM.z1, z2: AUDITORIUM.z1 + SIDE_W },
  { x1: STAIR_X, x2: TIER_X, z1: AUDITORIUM.z2 - SIDE_W, z2: AUDITORIUM.z2 },
];
export const ROOF_DOOR = { x: AUDITORIUM_DOOR.x, z: AUDITORIUM_DOOR.z, width: 8, height: 2.6 };
export const TERRACE = { x1: eastX + WALL, x2: eastX + WALL + 2.2, z1: ROOF_DOOR.z - ROOF_DOOR.width / 2 - .1, z2: ROOF_DOOR.z + ROOF_DOOR.width / 2 + .1 };

// The deck ends in a straight front edge with a fan of stairs (UNDER) leading down toward the screen. Glass rails close the rest of the edge.
export const FRONT_X = CENTER.x - UNDER.rTop * Math.cos(UNDER.half);

// Straight glass rails [x1, z1, x2, z2, base y]; drawn by levels.ts and also solid for the player.
const zN = AUDITORIUM.z1 + SIDE_W, zS = AUDITORIUM.z2 - SIDE_W;
export const RAILS: [number, number, number, number, number][] = [
  [TIER_X, zN, TIER_X, zS, TIER_Y],
  [STAIR_X, zN, TIER_X, zN, DECK_Y + .25],
  [STAIR_X, zS, TIER_X, zS, DECK_Y + .25],
  [CTRL_X, FOYER.z1 - WALL / 2, TIER_X, FOYER.z1 - WALL / 2, DECK_Y],
  [CTRL_X, FOYER.z2 + WALL / 2, TIER_X, FOYER.z2 + WALL / 2, DECK_Y],
  [TERRACE.x2, TERRACE.z1, TERRACE.x2, TERRACE.z2, TIER_Y],
  [TERRACE.x1, TERRACE.z1, TERRACE.x2, TERRACE.z1, TIER_Y],
  [TERRACE.x1, TERRACE.z2, TERRACE.x2, TERRACE.z2, TIER_Y],
  [FRONT_X, AUDITORIUM.z1, FRONT_X, AUDITORIUM.z - FAN_W, DECK_Y],
  [FRONT_X, AUDITORIUM.z + FAN_W, FRONT_X, AUDITORIUM.z2, DECK_Y],
];

// Two control rooms flank the entrance foyer (x runs west from the entrance wall). Their roofs are the deck level.
export const CONTROL_HEIGHT = DECK_Y;
export const CONTROL_DOOR = { width: 1.3, height: 2.3 };
export const CONTROL_ROOMS: ControlRoom[] = [
  { id: "AUD-N", side: -1, x1: CTRL_X, x2: eastX, z1: AUDITORIUM.z1, z2: FOYER.z1 - WALL, doorX: eastX - 1.2 },
  { id: "AUD-S", side: 1, x1: CTRL_X, x2: eastX, z1: FOYER.z2 + WALL, z2: AUDITORIUM.z2, doorX: eastX - 1.2 },
];
export const controlDoorZ = (r: ControlRoom) => (r.side < 0 ? r.z2 + WALL / 2 : r.z1 - WALL / 2);
// Roof of each control room between the deck and the tier (the side stairs start on it).
export const POCKETS: Bounds[] = CONTROL_ROOMS.map(r => ({ x1: CTRL_X, x2: TIER_X, z1: r.z1, z2: r.z2 }));

export const AUDITORIUM_LIGHTS: Point[] = [
  { x: AUDITORIUM.x + 5, y: AUDITORIUM.height - 1.2, z: AUDITORIUM.z },
  { x: AUDITORIUM.x - 6, y: AUDITORIUM.height - 1.2, z: AUDITORIUM.z },
];

// Six seats in one row on the deck, facing the screen, at the screen's focal point.
export const SEATS = Array.from({ length: 6 }, (_, i) => ({ x: CENTER.x - .4, z: AUDITORIUM.z + (i - 2.5) * 1.1 }));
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
export const audLevel = () => level;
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
  if (x > CTRL_X && x < TIER_X && !foyer) {
    s.push(DECK_Y);
  }
  if (x >= STAIR_X && x < TIER_X && SIDE_STAIRS.some(b => z >= b.z1 && z <= b.z2)) {
    s.push(DECK_Y + ((x - STAIR_X) / (TIER_X - STAIR_X)) * (TIER_Y - DECK_Y));
  }
  if (x >= TIER_X && x <= eastX) s.push(TIER_Y);
  if (x > eastX && x <= TERRACE.x2 && z >= TERRACE.z1 && z <= TERRACE.z2) s.push(TIER_Y);
  return s.length ? s : [0];
}
export function floorAt(x: number, z: number) {
  const all = surfaces(x, z), reach = level + .5;
  let best = -1;
  for (const y of all) if (y <= reach && y > best) best = y;
  return (level = best < 0 ? Math.min(...all) : best);
}

// Solid obstacles, each active only while the player is within [lo, hi) of floor level.
type Block = Bounds & { lo: number; hi: number };
const BLOCKS: Block[] = [];
const UP = DECK_Y - .1;
const solid = (b: Bounds, lo: number, hi: number) => { BLOCKS.push({ ...b, lo, hi }); };
for (const s of SEATS) solid({ x1: s.x - .36, x2: s.x + .36, z1: s.z - .38, z2: s.z + .38 }, DECK_Y - .1, DECK_Y + 1);
for (const [x1, z1, x2, z2] of RAILS) {
  solid({ x1: Math.min(x1, x2) - .04, x2: Math.max(x1, x2) + .04, z1: Math.min(z1, z2) - .04, z2: Math.max(z1, z2) + .04 }, UP, 99);
}
// Control-room walls (with a doorway each), solid below the deck.
for (const r of CONTROL_ROOMS) {
  const wz1 = r.side < 0 ? r.z2 : r.z1 - WALL, wz2 = r.side < 0 ? r.z2 + WALL : r.z1;
  solid({ x1: r.x1 - WALL, x2: r.x1, z1: r.side < 0 ? r.z1 : wz1, z2: r.side < 0 ? wz2 : r.z2 }, 0, UP);
  solid({ x1: r.x1 - WALL, x2: r.doorX - CONTROL_DOOR.width / 2, z1: wz1, z2: wz2 }, 0, UP);
  solid({ x1: r.doorX + CONTROL_DOOR.width / 2, x2: r.x2, z1: wz1, z2: wz2 }, 0, UP);
}

// Lets props (e.g. the studio racks) register their own solid footprint.
export const addSolid = (b: Bounds, lo: number, hi: number) => { solid(b, lo, hi); };

// Fan stairs, deck edge and the wall under the screen: kept apart and only tested near the screen.
const NEAR: Block[] = [];
const near = (b: Bounds, lo: number, hi: number) => { NEAR.push({ ...b, lo, hi }); };
{
  const run = (UNDER.rBot - UNDER.rTop) / UNDER.steps;
  for (let k = 0; k < UNDER.steps; k++) for (const sgn of [-1, 1]) {
    const a = polar(UNDER.rTop + k * run, sgn * UNDER.half), b = polar(UNDER.rTop + (k + 1) * run, sgn * UNDER.half);
    near({ x1: Math.min(a.x, b.x) - .05, x2: Math.max(a.x, b.x) + .05, z1: Math.min(a.z, b.z) - .05, z2: Math.max(a.z, b.z) + .05 }, 0, 99);
  }
  // The deck's closed front edge beside the fan, and the curved wall under the screen (door gap in the middle) with its end plates.
  near({ x1: FRONT_X - .1, x2: FRONT_X + .1, z1: AUDITORIUM.z1, z2: AUDITORIUM.z - FAN_W }, 0, UP);
  near({ x1: FRONT_X - .1, x2: FRONT_X + .1, z1: AUDITORIUM.z + FAN_W, z2: AUDITORIUM.z2 }, 0, UP);
  const gap = UNDER.doorW / UNDER.rDoor, d = .035;
  for (const sgn of [-1, 1]) {
    for (let p = gap / 2; p < UNDER.endHalf; p += d) {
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
  if (x < FRONT_X + .5 && level < UP && underDoor.open() < .85) { // closed door under the screen
    const dx = CENTER.x - x, dz = z - CENTER.z;
    if (Math.abs(Math.hypot(dx, dz) - UNDER.rDoor) < .12 + margin && Math.abs(Math.atan2(dz, dx)) < UNDER.doorW / UNDER.rDoor / 2) return true;
  }
  if (x < FRONT_X + .5 && hit(NEAR, x, z, margin)) return true;
  return hit(BLOCKS, x, z, margin);
}
function hit(list: Block[], x: number, z: number, margin: number) {
  for (const b of list) {
    if (level >= b.lo && level < b.hi && x > b.x1 - margin && x < b.x2 + margin && z > b.z1 - margin && z < b.z2 + margin) return true;
  }
  return false;
}
