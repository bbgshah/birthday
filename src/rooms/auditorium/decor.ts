import { CylinderGeometry, LatheGeometry, PointLight, Vector2 } from "three";
import { bakeFixture, type LightLayer } from "../mansion/light-fixtures";
import { AUDITORIUM as hall, BACKDROP, CENTER, DECK_Y, MEZZANINE_THICKNESS, TIER_X, TIER_Y } from "./layout";
import type { Kit } from "./kit";

export function buildDecor({ box, band, add, parent, mats: m }: Kit) {
  const H = hall.height;
  band(CENTER, BACKDROP.radius, H, H / 2, -Math.PI / 2 - BACKDROP.half, BACKDROP.half * 2, m.backdrop);

  function wash(x: number, y: number, z: number, intensity: number, distance: number, layer: LightLayer = "fixed") {
    const lamp = bakeFixture(new PointLight(0xffc28a, intensity, distance, 2), layer);
    lamp.position.set(x, y, z);
    parent.add(lamp);
  }

  // Broad timber faces with shadow joints and a single concealed cove on each wall.
  const start = hall.x1 + 4.2, length = hall.x2 - start;
  const bays = 6, pitch = length / bays;
  for (const side of [-1, 1]) {
    const wall = side < 0 ? hall.z1 : hall.z2;
    const inside = (distance: number) => wall - side * distance;
    for (let i = 0; i < bays; i++) {
      box(pitch - .022, H - .54, .046, start + (i + .5) * pitch, (H - .54) / 2, inside(.026), m.wood);
    }
    box(length, .23, .26, start + length / 2, H - .48, inside(.13), m.base);
    box(length - .08, .034, .12, start + length / 2, H - .347, inside(.12), m.lamp);
    for (const fraction of [.06, .3, .55, .72, .93]) {
      wash(start + length * fraction, H - .90, inside(1.28), 25, 8);
    }
    wash(CENTER.x + .2, DECK_Y + 2.3, inside(1.6), 18, 8);

    // Recessed guide lights illuminate the circulation below and beside the control level.
    const soffit = TIER_Y - MEZZANINE_THICKNESS;
    const z = hall.z + side * 4;
    box(5.4, .024, .048, TIER_X + 3.3, soffit - .01, z, m.lamp);
    for (const dx of [1.3, 3.9, 7.4]) wash(TIER_X + dx, soffit - .21, z, 13, 6);
    for (const dx of [.7, 5.2, 9.2]) wash(TIER_X + dx, TIER_Y + 2.3, inside(.95), 10, 5.8);
    wash(hall.x2 - 1.45, 2.05, hall.z + side * 1.9, 10, 5);
  }

  // The ceiling vase is an opal diffuser with a bronze stem and a warm downward pool.
  const x = CENTER.x + 1.7, z = hall.z, shadeY = H - 1.50;
  add(new CylinderGeometry(.31, .31, .07, 32), m.brass, x, H - .035, z);
  add(new CylinderGeometry(.029, .029, .83, 16), m.brass, x, H - .45, z);
  const profile = [[0, 0], [.25, .015], [.53, .12], [.61, .23], [.59, .35], [.45, .52], [.19, .66], [0, .66]];
  const shade = add(new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 48), m.lamp, x, shadeY, z);
  shade.name = "Warm opal vase pendant";
  add(new CylinderGeometry(.18, .18, .055, 24), m.brass, x, shadeY + .66, z);
  wash(x, shadeY - .16, z, 67, 13, "hallPendant");
  wash(x, shadeY + .46, z, 8, 5, "hallPendant");
}
