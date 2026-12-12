export type Bounds = { x1: number; x2: number; z1: number; z2: number };
export const CORE: Bounds = { x1: 4, x2: 32, z1: -10, z2: 20 };
export const GROUNDS: Bounds = { x1: -60, x2: 49, z1: -27, z2: 42 };
export const UPPER = 4.2;
export const EYE = 1.6;
export const FRONT = { x: 18, z: CORE.z2, width: 3.4 };
export const STAIR = { x: 18, z: 9.3, inner: 4.1, outer: 6, sweep: 1.1, steps: 24 };
export const GALLERY: Bounds[] = [
  { x1: 4, x2: 32, z1: -1, z2: 5.35 },
  { x1: 11.5, x2: 14, z1: 5.35, z2: 19 },
  { x1: 22, x2: 24.5, z1: 5.35, z2: 19 },
  { x1: 14, x2: 22, z1: 17, z2: 19 },
];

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
  const angle = STAIR.sweep * (1 - 2 * t);
  return { x: STAIR.x + side * radius * Math.cos(angle), z: STAIR.z + radius * Math.sin(angle) };
}

function stairHeight(x: number, z: number, margin = 0) {
  const dx = Math.abs(x - STAIR.x), dz = z - STAIR.z;
  const radius = Math.hypot(dx, dz), angle = Math.atan2(dz, dx);
  if (radius < STAIR.inner + margin || radius > STAIR.outer - margin || Math.abs(angle) > STAIR.sweep) return;
  return Math.ceil(STAIR.steps * (1 - angle / STAIR.sweep) / 2) * UPPER / STAIR.steps;
}

const onUpper = (x: number, z: number) => [...GALLERY, ...SUITES].some(b => within(b, x, z));

export function estateFloor(x: number, z: number, previous: number) {
  // The stair can overlap an upper landing or a ground passage in plan.
  if (previous > UPPER - .28 && onUpper(x, z)) return UPPER;
  const stair = stairHeight(x, z);
  return stair !== undefined && Math.abs(stair - previous) <= .48 ? stair : 0;
}

export function estateZone(x: number, z: number, floor: number): EstateZone | null {
  if (within(CORE, x, z)) {
    if (floor > UPPER - .3) return SUITES.find(b => within(b, x, z))?.id ?? "gallery";
    return "foyer";
  }
  return within(GROUNDS, x, z) ? "grounds" : null;
}
