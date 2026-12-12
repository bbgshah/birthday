import * as THREE from "three";

import type { Kit } from "./kit";

const TOP = 1.08, PITCH = 1.3, UP = new THREE.Vector3(0, 1, 0);

// Balcony-style fence from (x1, y1, z1) to (x2, y2, z2): round steel posts on discs, a round handrail, a base bar and frosted glass
// panels clamped between the posts. Slopes follow the line, so it also rails the side stairs. All static meshes.
export function fence({ add, mats: m }: Kit, x1: number, z1: number, y1: number, x2: number, z2: number, y2: number) {
  const dx = x2 - x1, dz = z2 - z1, dy = y2 - y1, flat = Math.hypot(dx, dz), len = Math.hypot(flat, dy);
  const n = Math.max(1, Math.ceil(len / PITCH)), yaw = Math.atan2(-dz, dx), pitch = Math.atan2(dy, flat);
  const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, mz = (z1 + z2) / 2, hw = flat / n;
  const at = (t: number) => [x1 + dx * t, y1 + dy * t, z1 + dz * t];
  const turn = (mesh: THREE.Mesh, p = pitch) => { mesh.rotation.order = "YXZ"; mesh.rotation.set(0, yaw, p); return mesh; };

  add(new THREE.CylinderGeometry(.024, .024, len + .05, 14), m.silver, mx, my + TOP, mz).quaternion.setFromUnitVectors(UP, new THREE.Vector3(dx, dy, dz).normalize());
  turn(add(new THREE.BoxGeometry(len, .09, .07), m.silver, mx, my + .045, mz));
  for (let k = 0; k <= n; k++) {
    const [x, y, z] = at(k / n);
    add(new THREE.CylinderGeometry(.026, .026, 1.04, 12), m.silver, x, y + .56, z);
    add(new THREE.CylinderGeometry(.04, .045, .012, 12), m.silver, x, y + .096, z);
    add(new THREE.SphereGeometry(.03, 10, 8), m.silver, x, y + TOP, z);
  }
  // Glass: a parallelogram prism per bay, so it stays upright on a slope.
  for (let k = 0; k < n; k++) {
    const u0 = hw * k + .04, u1 = hw * (k + 1) - .04, h = (u: number) => (dy * u) / flat;
    const s = new THREE.Shape();
    s.moveTo(u0, h(u0) + .11); s.lineTo(u1, h(u1) + .11); s.lineTo(u1, h(u1) + 1.01); s.lineTo(u0, h(u0) + 1.01); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: .012, bevelEnabled: false });
    g.translate(0, 0, -.006);
    add(g, m.glass, x1, y1, z1).rotation.y = yaw;
    for (const u of [u0 + .03, u1 - .03]) for (const v of [.3, .82]) {
      const t = u / flat, [x, y, z] = at(t);
      add(new THREE.BoxGeometry(.05, .04, .035), m.silver, x, y + v, z).rotation.y = yaw;
    }
  }
}
