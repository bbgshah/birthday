import * as THREE from "three";

import { CONTROL_DOOR, CONTROL_HEIGHT as H, WALL, controlDoorZ, type ControlRoom } from "./layout";
import type { Kit } from "./kit";

// One control room: floor, ceiling, wood facade with a doorway (silver sliding door, see door.ts) onto the foyer, and a tinted window
// onto the auditorium. Returns an empty `contents` group centred on the floor for later props.
export function buildControlRoom({ box, slab, parent, mats: m }: Kit, r: ControlRoom) {
  const door = CONTROL_DOOR;
  slab(r, .004, m.controlFloor);
  slab(r, H, m.ceiling, false);

  // Foyer-side wall with the doorway
  const wz = controlDoorZ(r);
  const x0 = r.x1 - WALL, left = r.doorX - door.width / 2, right = r.doorX + door.width / 2;
  box(left - x0, H, WALL, (x0 + left) / 2, H / 2, wz, m.wood);
  box(r.x2 - right, H, WALL, (right + r.x2) / 2, H / 2, wz, m.wood);
  box(door.width, H - door.height, WALL, r.doorX, (H + door.height) / 2, wz, m.wood);
  for (const x of [left + .03, right - .03]) box(.06, door.height, WALL + .04, x, door.height / 2, wz, m.silver);

  // Auditorium-side wall with a long window
  const wx = r.x1 - WALL / 2;
  const zs = r.side < 0 ? r.z1 : r.z1 - WALL, ze = r.side < 0 ? r.z2 + WALL : r.z2;
  const zA = r.z1 + 1.15, zB = r.z2 - 1.15, y0 = 1.1, y1 = 2.6;
  box(WALL, y0, ze - zs, wx, y0 / 2, (zs + ze) / 2, m.wood);
  box(WALL, H - y1, ze - zs, wx, (H + y1) / 2, (zs + ze) / 2, m.wood);
  box(WALL, y1 - y0, zA - zs, wx, (y0 + y1) / 2, (zs + zA) / 2, m.wood);
  box(WALL, y1 - y0, ze - zB, wx, (y0 + y1) / 2, (zB + ze) / 2, m.wood);
  box(.03, y1 - y0, zB - zA, wx, (y0 + y1) / 2, (zA + zB) / 2, m.tint);
  box(.07, .05, zB - zA, wx, y0 + .025, (zA + zB) / 2, m.silver);
  box(.07, .05, zB - zA, wx, y1 - .025, (zA + zB) / 2, m.silver);

  const contents = new THREE.Group();
  contents.name = `${r.id} contents`;
  contents.position.set((r.x1 + r.x2) / 2, 0, (r.z1 + r.z2) / 2);
  parent.add(contents);
  return contents;
}
