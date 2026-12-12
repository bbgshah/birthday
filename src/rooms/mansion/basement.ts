import * as THREE from "three";
import { AUDITORIUM, AUDITORIUM_DOOR, TERRACE } from "../auditorium/layout";
import type { Kit } from "./kit";
import type { Point } from "./layout";

export const BASEMENT_Y = -14;
export const BASEMENT_STAIR = { x1: 16.3, x2: 19.7, z1: -33, z2: -12 };
export const BASEMENT_STEPS = 72;
const offset = { x: 18 + AUDITORIUM_DOOR.z, z: BASEMENT_STAIR.z1 - AUDITORIUM_DOOR.x };

export function cinemaLocal(p: Point): Point {
  return { x: p.z - offset.z, y: p.y - BASEMENT_Y, z: offset.x - p.x };
}
export function cinemaWorld(p: Point): Point {
  return { x: offset.x - p.z, y: p.y + BASEMENT_Y, z: offset.z + p.x };
}
export function placeCinema(group: THREE.Group) {
  group.position.set(offset.x, BASEMENT_Y, offset.z);
  group.rotation.y = -Math.PI / 2;
}
export function cinemaBounds() {
  return {
    x1: offset.x - AUDITORIUM.z2, x2: offset.x - AUDITORIUM.z1,
    z1: offset.z + AUDITORIUM.x1, z2: offset.z + TERRACE.x2,
    y1: BASEMENT_Y, y2: BASEMENT_Y + AUDITORIUM.height,
  };
}

const run = (BASEMENT_STAIR.z2 - BASEMENT_STAIR.z1) / BASEMENT_STEPS;
const rise = -BASEMENT_Y / BASEMENT_STEPS;
export function basementStairHeight(z: number) {
  return -Math.max(0, Math.min(BASEMENT_STEPS, Math.ceil((BASEMENT_STAIR.z2 - z) / run))) * rise;
}

export function buildBasementStairs({ box, batch, materials: m }: Kit) {
  const { x1, x2, z1, z2 } = BASEMENT_STAIR;
  const x = (x1 + x2) / 2, width = x2 - x1;
  for (let i = 0; i < BASEMENT_STEPS; i++) {
    const y = -(i + 1) * rise, z = z2 - (i + .5) * run;
    box(width, rise + .055, run + .009, [x, y - (rise + .055) / 2, z], m.stone);
    box(width - .14, .02, .026, [x, y + .012, z + run * .41], m.brass);
  }
  for (const side of [-1, 1]) {
    const wallX = x + side * (width / 2 + .095);
    box(.18, 15.6, z2 - z1, [wallX, -7, (z1 + z2) / 2], m.limestone);
    batch.rod([wallX - side * .16, .94, z2], [wallX - side * .16, BASEMENT_Y + .94, z1], .042, m.iron);
  }
  // Landing joins the original cinema door at the foot of the flight.
  box(width, .15, 1.55, [x, BASEMENT_Y - .075, z1 - .08], m.stone);
  box(width, .12, .48, [x, -.06, z2 + .21], m.stone);
}
