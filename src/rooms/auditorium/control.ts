import * as THREE from "three";
import { CONTROL_DOOR, DECK_Y as H, WALL, controlDoorZ, type ControlRoom } from "./layout";
import type { Kit } from "./kit";

// One control room, free-standing on the roof terrace: floor, ceiling and flat roof, wood walls with a doorway (silver sliding door, see
// door.ts) onto the lift landing, and a long window onto the terrace.
export function buildControlRoom({ box, rbox, slab, mats: m }: Kit, r: ControlRoom) {
  const door = CONTROL_DOOR;
  slab(r, .004, m.controlFloor);
  slab(r, H, new THREE.MeshStandardMaterial({ color: 0x1f1e24, roughness: .96 }), false);

  // Foyer-side wall with the doorway
  const wz = controlDoorZ(r);
  const x0 = r.x1 - WALL, left = r.doorX - door.width / 2, right = r.doorX + door.width / 2;
  box(left - x0, H, WALL, (x0 + left) / 2, H / 2, wz, m.wood);
  box(r.x2 - right, H, WALL, (right + r.x2) / 2, H / 2, wz, m.wood);
  box(door.width, H - door.height, WALL, r.doorX, (H + door.height) / 2, wz, m.wood);
  for (const x of [left + .03, right - .03]) rbox(.06, door.height, WALL + .04, x, door.height / 2, wz, m.silver, .025);

  // Auditorium-side wall with a long window
  const wx = r.x1 - WALL / 2;
  const zs = r.side < 0 ? r.z1 : r.z1 - WALL, ze = r.side < 0 ? r.z2 + WALL : r.z2;
  const zA = r.z1 + 1.15, zB = r.z2 - 1.15, y0 = 1.1, y1 = 2.6;
  box(WALL, y0, ze - zs, wx, y0 / 2, (zs + ze) / 2, m.wood);
  box(WALL, H - y1, ze - zs, wx, (H + y1) / 2, (zs + ze) / 2, m.wood);
  box(WALL, y1 - y0, zA - zs, wx, (y0 + y1) / 2, (zs + zA) / 2, m.wood);
  box(WALL, y1 - y0, ze - zB, wx, (y0 + y1) / 2, (zB + ze) / 2, m.wood);
  box(.03, y1 - y0, zB - zA, wx, (y0 + y1) / 2, (zA + zB) / 2, m.glass);
  rbox(.07, .05, zB - zA, wx, y0 + .025, (zA + zB) / 2, m.silver, .02);
  rbox(.07, .05, zB - zA, wx, y1 - .025, (zA + zB) / 2, m.silver, .02);

  // Outer end wall, east wall and a flat roof close the room (in the hall these were the hall's own walls).
  const zOut = r.side < 0 ? r.z1 - WALL / 2 : r.z2 + WALL / 2, zA2 = Math.min(zs, zOut - WALL / 2), zB2 = Math.max(ze, zOut + WALL / 2);
  box(r.x2 - x0 + WALL, H, WALL, (x0 + r.x2 + WALL) / 2, H / 2, zOut, m.wood);
  box(WALL, H, zB2 - zA2, r.x2 + WALL / 2, H / 2, (zA2 + zB2) / 2, m.wood);
  box(r.x2 - x0 + WALL + .1, .1, zB2 - zA2 + .1, (x0 + r.x2 + WALL) / 2, H + .05, (zA2 + zB2) / 2, new THREE.MeshStandardMaterial({ color: 0x2a2a30, roughness: .8 }));
}
