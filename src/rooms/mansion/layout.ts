import {MANSION_LOT} from "../../nyc/site.ts";
import {CHEF_ROOM} from "./chef-layout.ts";
import {QUIET_ROOM} from "./quiet-garden-layout.ts";
import {ART_ROOM} from "./art-layout.ts";
import {WORKSHOP_ROOM} from "./workshop-layout.ts";
import {RECEPTION_ROOM} from "./reception-layout.ts";
import {SPA_ROOM} from "./spa-layout.ts";
import {CAMPUS_ROOM} from "./campus-layout.ts";
import {FITNESS_ROOM} from "./fitness-layout.ts";
import {TERRACE_ROOM} from "./terrace-layout.ts";
import {ARCADE_ROOM} from "./arcade-layout.ts";
import {SCREENING_ROOM} from "./screening-layout.ts";
import {MUSIC_ROOM} from "./music-layout.ts";
import {GREENHOUSE_ROOM} from "./greenhouse-layout.ts";
import {CHESS_ROOM} from "./chess-layout.ts";
import {KOI_ROOM} from "./koi-layout.ts";
import { LIFT } from "./basement.ts";
import { CORE_BOUNDS } from "./core-bounds.ts";
import { CONSERVATORY_ROOM } from "./conservatory-layout.ts";
import { WELLNESS_ROOM } from "./wellness-layout.ts";
import { OBSERVATORY_ROOM } from "./observatory-layout.ts";
import { ATELIER_ROOM } from "./atelier-layout.ts";
import { COURT_ROOM } from "./court-layout.ts";
import { LIBRARY_ROOM } from "./library-layout.ts";
import { gardenSuite } from "./rooms/garden-suite.ts";
import { silkSuite } from "./rooms/silk-suite.ts";
import { westGuest } from "./rooms/west-guest.ts";
import { eastGuest } from "./rooms/east-guest.ts";

export type Bounds = { x1: number; x2: number; z1: number; z2: number };
export const CORE: Bounds = { ...CORE_BOUNDS };
export const GROUNDS: Bounds = { ...MANSION_LOT };
export const UPPER = 4.2;
export const EYE = 1.6;
export const FRONT = { x: 18, z: CORE.z2, width: 3.4 };
export const BALCONY = { x1: 11.5, x2: 24.5, z1: 19, z2: 23.1 };
export const BALCONY_DOOR = { z: FRONT.z, height: 4.28 };
export const STAIR = { x: 18, z: 9.3, inner: 3.12, outer: 5.02, start: 1.1, end: -.87, steps: 24 };
export const ROTUNDA = { left: 12.75, right: 23.25, front: 16.7, back: -1 };
export const LIFT_WALK: Bounds = {
  x1: LIFT.x1, x2: LIFT.x2, z1: LIFT.z2, z2: 19,
};
// Upper floor rear edge as [offset from the stair axis, z]; it runs straight into both stair tops.
export const REAR_POINTS: [number, number][] = (() => {
  const inner = stairPoint(1, 1, STAIR.inner), outer = stairPoint(1, 1, STAIR.outer);
  return [[0, inner.z], [inner.x - STAIR.x, inner.z], [outer.x - STAIR.x, outer.z], [ROTUNDA.right - STAIR.x, 4.9]];
})();
export const rearEdge = (x: number) => {
  const d = Math.abs(x - STAIR.x);
  const next = REAR_POINTS.findIndex(p => p[0] >= d);
  const i = next < 0 ? REAR_POINTS.length - 1 : Math.max(1, next);
  const [a, z] = REAR_POINTS[i - 1], [b, w] = REAR_POINTS[i];
  return z + (w - z) * Math.min(1, (d - a) / (b - a));
};
export const frontEdge = (x: number) => ROTUNDA.front - .055 * (x - STAIR.x) ** 2;

export const SUITES = [gardenSuite, silkSuite, westGuest, eastGuest] as const;
type Suite = typeof SUITES[number];
export type EstateZone = Suite["id"] | "foyer" | "gallery" | "grounds" | typeof CAMPUS_ROOM | typeof CONSERVATORY_ROOM | typeof WELLNESS_ROOM | typeof OBSERVATORY_ROOM | typeof ATELIER_ROOM | typeof COURT_ROOM | typeof LIBRARY_ROOM | typeof KOI_ROOM | typeof SPA_ROOM | typeof GREENHOUSE_ROOM | typeof CHESS_ROOM | typeof MUSIC_ROOM | typeof SCREENING_ROOM | typeof ARCADE_ROOM | typeof FITNESS_ROOM | typeof RECEPTION_ROOM | typeof ART_ROOM | typeof WORKSHOP_ROOM | typeof TERRACE_ROOM | typeof QUIET_ROOM | typeof CHEF_ROOM;
export type Point = { x: number; y: number; z: number };

export function within(b: Bounds, x: number, z: number, margin = 0) {
  return x >= b.x1 + margin && x <= b.x2 - margin && z >= b.z1 + margin && z <= b.z2 - margin;
}

export function stairPoint(side: number, t: number, radius: number) {
  const angle = STAIR.start + (STAIR.end - STAIR.start) * t;
  return { x: STAIR.x + side * radius * Math.cos(angle), z: STAIR.z + radius * Math.sin(angle) };
}

function stairHeight(x: number, z: number, margin = 0) {
  const dx = Math.abs(x - STAIR.x), dz = z - STAIR.z;
  const radius = Math.hypot(dx, dz), angle = Math.atan2(dz, dx);
  if (radius < STAIR.inner + margin || radius > STAIR.outer - margin || angle < STAIR.end || angle > STAIR.start) return;
  return Math.ceil(STAIR.steps * (STAIR.start - angle) / (STAIR.start - STAIR.end)) * UPPER / STAIR.steps;
}

const inGallery = (x: number, z: number) =>
  within({ x1: CORE.x1, x2: CORE.x2, z1: ROTUNDA.back, z2: 19 }, x, z) &&
  (z <= rearEdge(x) || z >= frontEdge(x) || x <= ROTUNDA.left || x >= ROTUNDA.right) &&
  !SUITES.some(room => within(room, x, z, .0001));

export function estateFloor(x: number, z: number, previous: number) {
  if (previous >= UPPER - .28 && (within({ ...LIFT_WALK, z2: ROTUNDA.back }, x, z) || within(BALCONY, x, z) || inGallery(x, z) ||
      SUITES.some(room => within(room, x, z)))) return UPPER;
  const stair = stairHeight(x, z);
  return stair !== undefined && Math.abs(stair - previous) <= .48 ? stair : 0;
}

export function estateZone(x: number, z: number, floor: number): EstateZone | null {
  if (floor >= UPPER - .28 && within(BALCONY, x, z)) return "gallery";
  if (within(CORE, x, z)) {
    if (floor > UPPER - .3) return SUITES.find(b => within(b, x, z))?.id ?? "gallery";
    return "foyer";
  }
  return within(GROUNDS, x, z) ? "grounds" : null;
}
