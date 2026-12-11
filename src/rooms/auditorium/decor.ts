import { AUDITORIUM, AUDITORIUM_DOOR, BACKDROP, CENTER, CONTROL_ROOMS, PLINTH, WALL, WALL_FROM } from "./layout";
import type { Kit } from "./kit";

// Cinema dressing: slat backdrop and plinth curved around the screen, aisle carpet, acoustic wall panels,
// concentric light rings and speaker grills on the ceiling, sconces and exit sign.
// All static, with a few shared materials, so the house batches them into a handful of draws.
export function buildDecor({ box, slab, ring, band, disc, mats: m }: Kit) {
  const a = AUDITORIUM, H = a.height, C = CENTER;
  const controlX = CONTROL_ROOMS[0].x1 - WALL - .2; // side-wall dressing stops at the control rooms

  // Curved backdrop behind the screen, and the plinth in front of it with a lit lip
  band(C, BACKDROP.radius, H, H / 2, -Math.PI / 2 - BACKDROP.half, 2 * BACKDROP.half, m.slats);
  const len = 2 * PLINTH.half, t0 = -Math.PI / 2 - PLINTH.half;
  ring(C, PLINTH.r1, PLINTH.r2, PLINTH.height, Math.PI - PLINTH.half, len, m.stage, false);
  band(C, PLINTH.r1, PLINTH.height, PLINTH.height / 2, t0, len, m.stageBack);
  band(C, PLINTH.r1 - .01, .05, PLINTH.height - .09, t0, len, m.glow);

  // Aisle runners
  for (const side of [-1, 1]) {
    const dz = 4.6, x1 = C.x - Math.sqrt(PLINTH.r1 ** 2 - dz ** 2);
    slab({ x1, x2: controlX, z1: a.z + side * dz - .6, z2: a.z + side * dz + .6 }, .004, m.aisle);
  }
  slab({ x1: C.x - PLINTH.r1, x2: a.x2, z1: a.z - .6, z2: a.z + .6 }, .004, m.aisle);

  // Acoustic panels on the north and south walls, from where the backdrop ends
  const span = controlX - WALL_FROM;
  const count = Math.floor(span / 1.3), pitch = span / count;
  for (const wall of [a.z1 + .04, a.z2 - .04]) {
    const toward = wall < a.z ? 1 : -1;
    box(span, .7, .08, WALL_FROM + span / 2, .35, wall, m.base);
    box(span, .16, .14, WALL_FROM + span / 2, 6.7, wall + toward * .03, m.base);
    for (let i = 0; i < count; i++) {
      box(pitch - .1, 5.8, .08, WALL_FROM + pitch * (i + .5), 3.6, wall, i % 2 ? m.wood : m.fabric);
      if (i % 3 === 1) box(.14, .5, .06, WALL_FROM + pitch * (i + .5), 3.0, wall + toward * .07, m.lamp); // sconce
    }
    for (let x = WALL_FROM + 1.5; x < controlX - .5; x += 2.4) box(.3, .02, .06, x, .14, wall + toward * .04, m.lamp); // step lights
  }

  // Ceiling: light rings and round speaker grills, all concentric with the screen's curve. In front of the
  // backdrop only what fits inside it is drawn; behind the audience the rings run on to the walls.
  const zHalf = (a.z2 - a.z1) / 2 - .5, xMin = WALL_FROM + .3, xMax = a.x2 - .4, west = BACKDROP.radius - .7;
  const inside = (x: number, z: number, pad = 0) =>
    Math.abs(z - C.z) <= zHalf - pad && x >= xMin + pad && x <= xMax - pad && (x >= C.x || Math.hypot(x - C.x, z - C.z) <= west - pad);
  for (const r of [4, 8, 12, 16, 20]) {
    let start = -1;
    for (let d = 0; d <= 360; d++) {
      const t = (d * Math.PI) / 180, ok = d < 360 && inside(C.x + r * Math.cos(t), C.z + r * Math.sin(t));
      if (ok && start < 0) start = d;
      if (!ok && start >= 0) { ring(C, r - .12, r + .12, H - .02, (start * Math.PI) / 180, ((d - start) * Math.PI) / 180, m.lamp, true); start = -1; }
    }
  }
  for (const r of [6, 10, 14, 18]) {
    const n = Math.round((2 * Math.PI * r) / 4.6), t0 = r * .37;
    for (let k = 0; k < n; k++) {
      const t = t0 + (2 * Math.PI * k) / n, x = C.x + r * Math.cos(t), z = C.z + r * Math.sin(t);
      if (inside(x, z, .6)) disc(x, H - .012, z, .42, m.grill);
    }
  }

  // Exit sign over the entrance door
  box(.03, .22, .8, AUDITORIUM_DOOR.x - WALL / 2 - .02, AUDITORIUM_DOOR.height + .35, AUDITORIUM_DOOR.z, m.exit);
}
