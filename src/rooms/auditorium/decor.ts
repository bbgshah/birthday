import { PointLight } from "three";
import { bakeFixture, type LightLayer } from "../mansion/light-fixtures";
import { AUDITORIUM as hall, BACKDROP, CENTER, DECK_Y, MEZZANINE_THICKNESS, TIER_X, TIER_Y } from "./layout";
import type { Kit } from "./kit";
import { buildSpeakerCove } from "./speakers";
import { COVE } from "./hall-speakers";

export function buildDecor(kit: Kit) {
  const { box, band, ring, parent, mats: m } = kit;
  const H = hall.height;
  band(CENTER, BACKDROP.radius, H, H / 2, -Math.PI / 2 - BACKDROP.half, BACKDROP.half * 2, m.backdrop);
  buildSpeakerCove(kit);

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
      box(pitch - .022, COVE.bottom, .046, start + (i + .5) * pitch, COVE.bottom / 2, inside(.026), m.wood);
    }
    box(length, .11, .26, start + length / 2, COVE.bottom - .10, inside(.13), m.base);
    box(length - .08, .024, .12, start + length / 2, COVE.bottom - .037, inside(.16), m.lamp);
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

  // Suspended concentric chandelier at the centre of the ceiling: three brass rings with hanging lamp blades.
  for (const radius of [1.1, 1.85, 2.6]) {
    const count = Math.round(radius * 19), y = H - 2.3 + radius * .59;
    ring(CENTER, radius - .095, radius + .095, y, m.brass);
    for (let i = 0; i < count; i++) {
      const t = i * Math.PI * 2 / count;
      const x = CENTER.x + radius * Math.cos(t), z = CENTER.z + radius * Math.sin(t);
      const h = .42 + .22 * Math.cos(6 * t);
      box(.08, h, .08, x, y - h / 2, z, m.lamp).rotation.y = -t;
      box(.09, .08, .09, x, y - h, z, m.brass).rotation.y = -t;
      if (i % 7 === 0) box(.02, H - y, .02, x, (H + y) / 2, z, m.brass);
    }
  }
  wash(CENTER.x, H - 2.3, CENTER.z, 67, 13, "hallPendant");
  wash(CENTER.x, H - 1.2, CENTER.z, 8, 5, "hallPendant");
}
