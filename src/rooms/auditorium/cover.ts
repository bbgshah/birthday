import * as THREE from "three";

import { bakeFixture } from "../mansion/light-fixtures";
import { CONTROL_ROOMS, COVERS, DECK_Y as H } from "./layout";
import type { Kit } from "./kit";

// Glass covers over the vacated control-room voids and the gallery that leads to the piano: panes in the mansion's vision glass
// (the suite walls) between slim silver posts and rails, dark floors and soffits, and a few warm lights.
export function buildCovers({ parent, box, rbox, slab, mats: m }: Kit, glass: THREE.Material) {
  const height = H - .22, base = .06, thick = .045;
  for (const [x1, z1, x2, z2] of COVERS) {
    const alongX = Math.abs(x2 - x1) >= Math.abs(z2 - z1), len = alongX ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    box(alongX ? len : thick, height, alongX ? thick : len, cx, base + height / 2, cz, glass);
    for (const y of [base - .02, base + height + .02]) rbox(alongX ? len : .07, .05, alongX ? .07 : len, cx, y, cz, m.silver, .012);
    const n = Math.max(1, Math.round(len / 2.2));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      rbox(.06, height + .1, .06, alongX ? Math.min(x1, x2) + len * t : cx, base + height / 2, alongX ? cz : Math.min(z1, z2) + len * t, m.silver, .015);
    }
  }
  const soffit = new THREE.MeshStandardMaterial({ color: 0x1f1e24, roughness: .96 });
  for (const r of CONTROL_ROOMS) {
    slab(r, .004, m.controlFloor);
    slab(r, H, soffit, false);
  }
  const lights: [number, number, number][] = [
    [(CONTROL_ROOMS[0].x1 + CONTROL_ROOMS[0].x2) / 2, 2.6, (CONTROL_ROOMS[0].z1 + CONTROL_ROOMS[0].z2) / 2],
    [(CONTROL_ROOMS[1].x1 + CONTROL_ROOMS[1].x2) / 2, 2.6, (CONTROL_ROOMS[1].z1 + CONTROL_ROOMS[1].z2) / 2],
    [-13.5, 2.5, 6.2], [-20.2, 1.9, 6.6],
  ];
  for (const [x, y, z] of lights) {
    const light = bakeFixture(new THREE.PointLight(0xffdfbd, 9, 7), "fixed");
    light.position.set(x, y, z);
    parent.add(light);
  }
}
