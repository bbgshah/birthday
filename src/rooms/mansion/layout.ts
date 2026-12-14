import { LIFT } from "./basement";
import { gardenSuite } from "./rooms/garden-suite";
import { silkSuite } from "./rooms/silk-suite";
import { westGuest } from "./rooms/west-guest";
import { eastGuest } from "./rooms/east-guest";

export type Bounds = { x1: number; x2: number; z1: number; z2: number };
export const CORE: Bounds = { x1: 4, x2: 32, z1: -10, z2: 20 };
export const GROUNDS: Bounds = { x1: -21, x2: 57, z1: -38, z2: 42 };
export const UPPER = 4.2;
export const ROOF_Y = 9.23;
export const ROOF: Bounds = { x1: 3.8, x2: 32.2, z1: -10.3, z2: 20.3 };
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
export type EstateZone = Suite["id"] | "foyer" | "gallery" | "grounds" | "roof";
export type Point = { x: number; y: number; z: number };

export function within(b: Bounds, x: number, z: number, margin = 0) {
  return x >= b.x1 + margin && x <= b.x2 - margin && z >= b.z1 + margin && z <= b.z2 - margin;
}

export function stairPoint(side: number, t: number, radius: number) {
  const angle = STAIR.start + (STAIR.end - STAIR.start) * t;
  return { x: STAIR.x + side * radius * Math.cos(angle), z: STAIR.z + radius * Math.sin(angle) };
}

export function stairLandingJoin(side: number, edge: "inner" | "outer") {
  const inner = edge === "inner";
  const point = REAR_POINTS[inner ? 1 : 2];
  const next = REAR_POINTS[inner ? 0 : 3];
  const length = Math.hypot(next[0] - point[0], next[1] - point[1]);
  const dx = side * (next[0] - point[0]) / length;
  const dz = (next[1] - point[1]) / length;
  const reach = .55;
  return { x: STAIR.x + side * point[0] + dx * reach, z: point[1] + dz * reach, dx, dz };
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
  if (previous >= ROOF_Y - .3 && within(ROOF, x, z)) return ROOF_Y;
  if (previous >= UPPER - .28 && (within({ ...LIFT_WALK, z2: ROTUNDA.back }, x, z) || within(BALCONY, x, z) || inGallery(x, z) ||
      SUITES.some(room => within(room, x, z)))) return UPPER;
  const stair = stairHeight(x, z);
  return stair !== undefined && Math.abs(stair - previous) <= .48 ? stair : 0;
}

export function estateZone(x: number, z: number, floor: number): EstateZone | null {
  if (floor >= ROOF_Y - .3 && within(ROOF, x, z)) return "roof";
  if (floor >= UPPER - .28 && within(BALCONY, x, z)) return "gallery";
  if (within(CORE, x, z)) {
    if (floor > UPPER - .3) return SUITES.find(b => within(b, x, z))?.id ?? "gallery";
    return "foyer";
  }
  return within(GROUNDS, x, z) ? "grounds" : null;
}
