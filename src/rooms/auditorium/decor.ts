import { bakeFixture } from "../mansion/baked-lighting";
import { SpotLight } from "three";
import { AUDITORIUM, AUDITORIUM_DOOR, BACKDROP, CENTER, CONTROL_ROOMS, WALL, WALL_FROM } from "./layout";
import type { Kit } from "./kit";

// Cinema dressing: slat backdrop and plinth curved around the screen, acoustic wall panels,
// concentric light rings and speaker grills on the ceiling, sconces and exit sign.
// All static, with a few shared materials, so the house batches them into a handful of draws.
export function buildDecor({ box, rbox, ring, band, disc, parent, mats: m }: Kit) {
  const a = AUDITORIUM, H = a.height, C = CENTER;
  const controlX = CONTROL_ROOMS[0].x1 - WALL - .2; // side-wall dressing stops at the control rooms

  band(C, BACKDROP.radius, H, H / 2, -Math.PI / 2 - BACKDROP.half, BACKDROP.half * 2, m.slats);

  // Acoustic panels on the north and south walls, from where the backdrop ends
  const span = controlX - WALL_FROM;
  const count = Math.floor(span / 1.3), pitch = span / count;
  for (const wall of [a.z1 + .04, a.z2 - .04]) {
    const toward = wall < a.z ? 1 : -1;
    rbox(span, .7, .08, WALL_FROM + span / 2, .35, wall, m.base, .035);
    rbox(span, .16, .14, WALL_FROM + span / 2, 6.7, wall + toward * .03, m.base, .035);
    for (let i = 0; i < count; i++) {
      rbox(pitch - .1, 5.8, .08, WALL_FROM + pitch * (i + .5), 3.6, wall, i % 2 ? m.wood : m.fabric, .045);
      if (i % 3 === 1) rbox(.14, .5, .06, WALL_FROM + pitch * (i + .5), 3.0, wall + toward * .07, m.lamp, .025); // sconce
    }
  }

  // Ceiling: light rings and round speaker grills, all concentric with the screen's curve. In front of the
  // backdrop only what fits inside it is drawn; behind the audience the rings run on to the walls.
  const zHalf = (a.z2 - a.z1) / 2 - .5, xMin = WALL_FROM + .3, xMax = a.x2 - .4, west = BACKDROP.radius - .7;
  const inside = (x: number, z: number, pad = 0) =>
    Math.abs(z - C.z) <= zHalf - pad && x >= xMin + pad && x <= xMax - pad && (x >= C.x || Math.hypot(x - C.x, z - C.z) <= west - pad);
  for (const r of [4, 8, 12]) {
    let start = -1;
    for (let d = 0; d <= 360; d++) {
      const t = (d * Math.PI) / 180, ok = d < 360 && inside(C.x + r * Math.cos(t), C.z + r * Math.sin(t));
      if (ok && start < 0) start = d;
      if (!ok && start >= 0) { ring(C, r - .12, r + .12, H - .02, (start * Math.PI) / 180, ((d - start) * Math.PI) / 180, m.lamp, true); start = -1; }
    }
  }
  for (const dx of [-8, -4, 4, 8]) {
    const x = C.x + dx;
    if (!inside(x, C.z)) continue;
    disc(x, H - .026, C.z, .23, m.lamp);
    const downlight = new SpotLight(0xffcf94, 405, 21, .83, .78, 2);
    downlight.position.set(x, H - .075, C.z);
    downlight.target.position.set(x, .2, C.z);
    parent.add(bakeFixture(downlight, "fixed"), downlight.target);
  }
  for (const r of [6, 10, 14]) {
    const n = Math.round((2 * Math.PI * r) / 4.6), t0 = r * .37;
    for (let k = 0; k < n; k++) {
      const t = t0 + (2 * Math.PI * k) / n, x = C.x + r * Math.cos(t), z = C.z + r * Math.sin(t);
      if (inside(x, z, .6)) disc(x, H - .012, z, .42, m.grill);
    }
  }

  // Exit sign over the entrance door
  box(.03, .22, .8, AUDITORIUM_DOOR.x - WALL / 2 - .02, AUDITORIUM_DOOR.height + .35, AUDITORIUM_DOOR.z, m.exit);
}
