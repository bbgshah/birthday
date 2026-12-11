import { AUDITORIUM, AUDITORIUM_DOOR, CONTROL_ROOMS, STAGE, WALL } from "./layout";
import type { Kit } from "./kit";

// Cinema dressing: stage, aisle carpet, acoustic wall panels, coffered ceiling, sconces and exit sign.
// All static boxes with shared materials, so the house batches them into a handful of draws.
export function buildDecor({ box, slab, mats: m }: Kit) {
  const a = AUDITORIUM, H = a.height;
  const controlX = CONTROL_ROOMS[0].x1 - WALL - .2; // side-wall dressing stops at the control rooms

  // Stage and aisle runners
  box(STAGE.x2 - STAGE.x1, STAGE.height, STAGE.z2 - STAGE.z1, (STAGE.x1 + STAGE.x2) / 2, STAGE.height / 2, a.z, m.stage);
  box(.05, .06, STAGE.z2 - STAGE.z1, STAGE.x2 + .02, STAGE.height - .03, a.z, m.silver);
  for (const side of [-1, 1]) {
    slab({ x1: STAGE.x2, x2: controlX, z1: a.z + side * 4.6 - .6, z2: a.z + side * 4.6 + .6 }, .004, m.aisle);
  }
  slab({ x1: STAGE.x2, x2: a.x2, z1: a.z - .6, z2: a.z + .6 }, .004, m.aisle);

  // Acoustic panels on the north and south walls
  const span = controlX - a.x1;
  const count = Math.floor(span / 1.3), pitch = span / count;
  for (const wall of [a.z1 + .04, a.z2 - .04]) {
    const toward = wall < a.z ? 1 : -1;
    box(span, .7, .08, a.x1 + span / 2, .35, wall, m.base);
    box(span, .16, .14, a.x1 + span / 2, 6.7, wall + toward * .03, m.base);
    for (let i = 0; i < count; i++) {
      box(pitch - .1, 5.8, .08, a.x1 + pitch * (i + .5), 3.6, wall, i % 2 ? m.wood : m.fabric);
      if (i % 3 === 1) box(.14, .5, .06, a.x1 + pitch * (i + .5), 3.0, wall + toward * .07, m.lamp); // sconce
    }
    for (let x = a.x1 + 1.5; x < controlX - .5; x += 2.4) box(.3, .02, .06, x, .14, wall + toward * .04, m.lamp); // step lights
  }

  // Coffered ceiling: beams across the room with warm light strips between them
  const zLen = a.z2 - a.z1;
  for (let x = a.x1 + 3; x < a.x2 - .5; x += 4.4) {
    box(.35, .55, zLen, x, H - .275, a.z, m.base);
    box(.5, .03, zLen - 2, x + 2.2, H - .02, a.z, m.lamp);
  }

  // Exit sign over the entrance door
  box(.03, .22, .8, AUDITORIUM_DOOR.x - WALL / 2 - .02, AUDITORIUM_DOOR.height + .35, AUDITORIUM_DOOR.z, m.exit);
}
