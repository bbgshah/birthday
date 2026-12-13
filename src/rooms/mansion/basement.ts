import * as THREE from "three";
import { AUDITORIUM_DOOR } from "../auditorium/layout";
import type { Point } from "./layout";

export const BASEMENT_Y = -14;
export const LIFT = { x1: 21.15, x2: 24.45, z1: -2.65, z2: 1, center: 22.8, opening: 2.1 };
export const LIFT_UPPER = { z: LIFT.z1, normal: -1 };
export const LIFT_LOWER = { z: LIFT.z2, normal: 1 };
const offset = { x: LIFT.center - AUDITORIUM_DOOR.z, z: LIFT_LOWER.z + AUDITORIUM_DOOR.x };

export function cinemaLocal(p: Point): Point {
  return { x: offset.z - p.z, y: p.y - BASEMENT_Y, z: p.x - offset.x };
}
export function cinemaWorld(p: Point): Point {
  return { x: offset.x + p.z, y: p.y + BASEMENT_Y, z: offset.z - p.x };
}
export function placeCinema(group: THREE.Group) {
  group.position.set(offset.x, BASEMENT_Y, offset.z);
  group.rotation.y = Math.PI / 2;
}

// Keep the same local room, seat and heading for saves made at the old site.
export function convertOldCinemaSave(x: number, floor: number, z: number) {
  const oldX = 18 + AUDITORIUM_DOOR.z;
  const oldZ = -33 - AUDITORIUM_DOOR.x;
  return cinemaWorld({ x: z - oldZ, y: floor - BASEMENT_Y, z: oldX - x });
}
