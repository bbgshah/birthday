export type Bounds = { x1: number; x2: number; z1: number; z2: number };
export const CORE: Bounds = { x1: 4, x2: 32, z1: -10, z2: 20 };
export const GROUNDS: Bounds = { x1: -60, x2: 49, z1: -27, z2: 42 };
export const UPPER = 4.2;
export const EYE = 1.6;
export const FRONT = { x: 18, z: CORE.z2, width: 3.4 };
export const BALCONY = { x1: 11.5, x2: 24.5, z1: 19, z2: 23.1 };
export const BALCONY_DOOR = { z: FRONT.z, height: 4.28 };
export const STAIR = { x: 18, z: 9.3, inner: 3.12, outer: 5.02, start: 1.1, end: -.87, steps: 24 };
export const ROTUNDA = { left: 12.75, right: 23.25, front: 16.7, back: -1 };
export const rearEdge = (x: number) => 3.65 + .045 * (x - STAIR.x) ** 2;
export const frontEdge = (x: number) => ROTUNDA.front - .055 * (x - STAIR.x) ** 2;
export const stairLanding = (side: number) => {
  const a = stairPoint(side, 1, STAIR.inner), b = stairPoint(side, 1, STAIR.outer);
  const [left, right] = a.x < b.x ? [a, b] : [b, a];
  return { left, right };
};

export const SUITES = [
  { id: "L2", name: "Garden suite", x1: 4, x2: 11.5, z1: -10, z2: -1, doorAxis: "x", doorAt: -1, door: 8.6, tint: 0x708479 },
  { id: "L3", name: "Silk suite", x1: 24.5, x2: 32, z1: -10, z2: -1, doorAxis: "x", doorAt: -1, door: 27.4, tint: 0xb38d77 },
  { id: "L4", name: "West guest suite", x1: 4, x2: 11.5, z1: 5.35, z2: 19, doorAxis: "z", doorAt: 11.5, door: 9.5, tint: 0x798596 },
  { id: "L5", name: "East guest suite", x1: 24.5, x2: 32, z1: 5.35, z2: 19, doorAxis: "z", doorAt: 24.5, door: 9.5, tint: 0x9683a2 },
] as const;
export type Suite = typeof SUITES[number];
export type EstateZone = Suite["id"] | "foyer" | "gallery" | "grounds";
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

export const inGallery = (x: number, z: number) =>
  within({ x1: CORE.x1, x2: CORE.x2, z1: ROTUNDA.back, z2: 19 }, x, z) &&
  (z <= rearEdge(x) || z >= frontEdge(x) || x <= ROTUNDA.left || x >= ROTUNDA.right) &&
  !SUITES.some(room => within(room, x, z, .0001));

export function onLanding(x: number, z: number) {
  const { left, right } = stairLanding(x < STAIR.x ? -1 : 1);
  if (x < left.x || x > right.x || z < rearEdge(x) - .01) return false;
  const t = (x - left.x) / (right.x - left.x);
  return z <= left.z + (right.z - left.z) * t + .01;
}

export function estateFloor(x: number, z: number, previous: number) {
  if (previous >= UPPER - .28 && (within(BALCONY, x, z) || inGallery(x, z) || onLanding(x, z) ||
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
