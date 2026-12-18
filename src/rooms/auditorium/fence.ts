import * as THREE from "three";

import { GUARD_H } from "./layout";
import type { Kit } from "./kit";

// Frameless glass guard from (x1, y1, z1) to (x2, y2, z2): a single clear two-sided pane `height` tall, upright on a
// slope, so it also guards the side stairs. A static mesh.
export function fence({ add, mats: m }: Kit, x1: number, z1: number, y1: number, x2: number, z2: number, y2: number, height = GUARD_H) {
  const dx = x2 - x1, dz = z2 - z1, dy = y2 - y1, flat = Math.hypot(dx, dz);
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(flat, dy); s.lineTo(flat, dy + height); s.lineTo(0, height); s.closePath();
  add(new THREE.ShapeGeometry(s), m.glass, x1, y1, z1).rotation.y = Math.atan2(-dz, dx);
}
