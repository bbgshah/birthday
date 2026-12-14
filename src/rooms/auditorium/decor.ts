import { Batch } from "./prop";
import { downlights } from "../mansion/downlights";
import { bakeFixture } from "../mansion/light-fixtures";
import { PointLight } from "three";
import { AUDITORIUM, AUDITORIUM_DOOR, BACKDROP, CENTER, CONTROL_ROOMS, DECK_Y, FLIGHT, FOYER, TIER_X, TIER_Y, WALL, WALL_FROM } from "./layout";
import type { Kit } from "./kit";

// Cinema dressing: slat backdrop curved around the screen, acoustic wall panels,
// concentric light rings and speaker grills on the ceiling, sconces and exit sign.
// All static, with a few shared materials, so the house batches them into a handful of draws.
export function buildDecor({ box, rbox, ring, band, disc, parent, mats: m }: Kit) {
  const a = AUDITORIUM, H = a.height, C = CENTER;
  const controlX = CONTROL_ROOMS[0].x1 - WALL - .2; // side-wall dressing stops at the control rooms

  band(C, BACKDROP.radius, H, H / 2, -Math.PI / 2 - BACKDROP.half, BACKDROP.half * 2, m.slats);

  // Bake the wall washes, reflected ceiling light and foyer separately from studio switches.
  function wash(x: number, y: number, z: number, power: number, range: number) {
    const light = new PointLight(0xffddab, power, range, 2);
    light.position.set(x, y, z);
    parent.add(bakeFixture(light, "fixed"));
  }

  // Full-height fabric bays framed by fluted walnut and inset brass fillets.
  const pitch = (controlX - WALL_FROM) / 4;
  for (const wall of [a.z1, a.z2]) {
    const toward = wall < a.z ? 1 : -1;
    const z = (d: number) => wall + toward * d;
    for (let i = 0; i < 6; i++) {
      const x = WALL_FROM + pitch * (i + .5);
      const bottom = i < 4 ? .05 : DECK_Y + .06; // clear both control rooms
      const h = H - bottom - .38, y = bottom + h / 2;
      box(pitch, h, .04, x, y, z(.02), m.wood);
      rbox(pitch - .48, h - .52, .07, x, y, z(.07), m.fabric, .034);
      for (const side of [-1, 1]) {
        for (const d of [.07, .17]) box(.055, h, .1, x + side * (pitch / 2 - d), y, z(.085), m.base);
        box(.027, h - .7, .02, x + side * (pitch / 2 - .36), y, z(.11), m.brass);
      }
      // Stepped alabaster sconces on a narrow stone spine.
      const sy = i < 4 ? 6.05 : 8.55;
      box(.76, 4.7, .038, x, sy, z(.126), m.stone);
      for (let k = -2; k <= 2; k++) {
        const length = 2.8 - Math.abs(k) * .62;
        box(.095, length, .07, x + k * .124, sy, z(.18), m.lamp);
        for (const side of [-1, 1]) box(.1, .13, .08, x + k * .124, sy + side * length / 2, z(.18), m.brass);
      }
      wash(x, sy, z(1.85), 6, 6);
      wash(x, H - 1.55, z(1.9), 9, 5);
      if (i < 4) wash(x, 2, z(1.6), 7, 5);
    }
    const width = a.x2 - WALL_FROM;
    box(width, .36, .22, a.x2 - width / 2, H - .18, z(.11), m.wood);
    box(width, .045, .24, a.x2 - width / 2, H - .36, z(.12), m.lamp);
  }

  // Frame the upper glass doors in stone and continue the rhythm over the landing.
  for (const side of [-1, 1]) {
    const z = a.z + side * 6.7;
    box(.08, 5.4, 5.23, a.x2 - .04, 9.2, z, m.stone);
    for (let i = -4; i <= 4; i++) {
      box(.1, 4.7 - Math.abs(i) * .73, .09, a.x2 - .125, 9.2, z + i * .41, m.brass);
    }
    wash(a.x2 - 2.2, 9.6, z, 17, 6);
    // Recessed stone panels on the balcony apron, clear of the stair openings.
    const apronZ = a.z + side * 5.55;
    box(.08, 2.56, 4.35, TIER_X - .07, 4.89, apronZ, m.stone);
    for (let i = -5; i <= 5; i++) {
      box(.075, 2.35 - Math.abs(i) * .34, .055, TIER_X - .14, 4.89, apronZ + i * .36, m.brass);
    }
    wash(TIER_X - 1.95, 5.35, apronZ, 9, 5);
    const edge = side < 0 ? FOYER.z1 : FOYER.z2;
    // Walnut wainscot and brass handrail along the entry flight.
    const run = FLIGHT.x2 - FLIGHT.x1, length = Math.hypot(run, DECK_Y);
    for (const lift of [.16, 1.02]) {
      box(length, .045, .055, (FLIGHT.x1 + FLIGHT.x2) / 2, DECK_Y / 2 + lift,
        edge - side * .045, m.brass).rotation.z = -Math.atan2(DECK_Y, run);
    }
    box(3.9, .085, .09, a.x2 - 2, TIER_Y - .26, edge - side * .16, m.lamp);
    wash(a.x2 - 2.1, 4.35, edge - side * 1.2, 14, 6);
  }
  wash(a.x2 - 2.1, 9.8, a.z, 14, 6);
  wash(a.x2 - 1.6, 2.3, a.z, 5, 4);

  // Concealed warm light strips following the curved projection wall.
  for (const y of [3.19, H - .15]) {
    band(C, BACKDROP.radius - .04, .22, y, -Math.PI / 2 - BACKDROP.half, BACKDROP.half * 2, m.glow);
  }
  for (const dz of [-6, 0, 6]) wash(C.x - 8, 2.6, C.z + dz, 11, 6);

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
      if (!ok && start >= 0) {
        const angle = start * Math.PI / 180, arc = (d - start) * Math.PI / 180;
        ring(C, r - .29, r + .29, H - .02, angle, arc, m.brass, true);
        ring(C, r - .16, r + .16, H - .03, angle, arc, m.wood, true);
        ring(C, r - .06, r + .06, H - .04, angle, arc, m.lamp, true);
        start = -1;
      }
    }
  }
  const lightBatch = new Batch();
  const ceilingLights = downlights(parent, lightBatch, m.silver);
  for (const dx of [-8, -4, 4, 8]) {
    const x = C.x + dx;
    if (!inside(x, C.z)) continue;
    ceilingLights.place(x, H - .025, C.z, DECK_Y + .35, "auditorium",
      { radius: .29, intensity: 157, angle: .68, range: 15, beam: dx > 0 });
  }
  lightBatch.flush(parent, "Auditorium optical downlights");
  for (const r of [6, 10, 14]) {
    const n = Math.round((2 * Math.PI * r) / 4.6), t0 = r * .37;
    for (let k = 0; k < n; k++) {
      const t = t0 + (2 * Math.PI * k) / n, x = C.x + r * Math.cos(t), z = C.z + r * Math.sin(t);
      if (inside(x, z, .6)) disc(x, H - .055, z, .42, m.grill);
    }
  }

  // Suspended concentric chandelier, high above the sightline of the rear tier.
  for (const radius of [1.1, 1.85, 2.6]) {
    const count = Math.round(radius * 19), y = H - 2.3 + radius * .59;
    ring(C, radius - .095, radius + .095, y, 0, Math.PI * 2, m.brass, true);
    for (let i = 0; i < count; i++) {
      const t = i * Math.PI * 2 / count;
      const x = C.x + radius * Math.cos(t), z = C.z + radius * Math.sin(t);
      const h = .42 + .22 * Math.cos(6 * t);
      box(.08, h, .08, x, y - h / 2, z, m.lamp).rotation.y = -t;
      box(.09, .08, .09, x, y - h, z, m.brass).rotation.y = -t;
      if (i % 7 === 0) box(.02, H - y, .02, x, (H + y) / 2, z, m.brass);
    }
  }
  wash(C.x, H - 2.3, C.z, 27, 8);
  for (const dx of [-6, 6]) for (const dz of [-3, 3]) wash(C.x + dx, H - 2.4, C.z + dz, 17, 7);

  // Overlapping pools on the entrance floor, lower aisle and rear tier.
  for (const side of [-1, 1]) {
    wash(a.x2 - 1.55, 1.66, a.z + side * 1.8, 7.5, 4.5);
    wash(TIER_X - .65, TIER_Y + 1.35, a.z + side * 3.75, 7, 5.1);
    wash(C.x - 2.2, DECK_Y + 1.15, a.z + side * 6.55, 6, 4.7);
  }

  // Exit sign over the entrance door
  box(.03, .22, .8, AUDITORIUM_DOOR.x - WALL / 2 - .02, AUDITORIUM_DOOR.height + .35, AUDITORIUM_DOOR.z, m.exit);
}
