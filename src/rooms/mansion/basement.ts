import * as THREE from "three";
import { AUDITORIUM_DOOR } from "../auditorium/layout.ts";
import type { Point } from "./layout.ts";

export const BASEMENT_Y = -14;
export const LIFT = { x1: 16.35, x2: 19.65, z1: -6.15, z2: -2.5, center: 18, opening: 2.1 };
export const LIFT_PORTAL = LIFT.z2;
const offset = { x: LIFT.center - AUDITORIUM_DOOR.z, z: LIFT_PORTAL + AUDITORIUM_DOOR.x };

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
