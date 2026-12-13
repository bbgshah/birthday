import * as THREE from "three";
import { AUDITORIUM_DOOR } from "../auditorium/layout";
import type { Point } from "./layout";

export const BASEMENT_Y = -14;
export const LIFT = { x1: 16.35, x2: 19.65, z1: -33, z2: -29.35, center: 18, opening: 2.1 };
const offset = { x: 18 + AUDITORIUM_DOOR.z, z: LIFT.z1 - AUDITORIUM_DOOR.x };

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
