import { AUDITORIUM as A, MEZZANINE_THICKNESS, TIER_Y } from "./layout";
import { HALL, LISTENING_X } from "./hall-speakers";
import { isSub, LEFT_REAR_OUTER, FRONT_SUB_L, LEFT_TOP } from "./studio/channels";
import { Batch, boxG, cylG, pm, rboxG } from "./prop";

export function buildSpeakers(b: Batch) {
  const m = pm();

  for (const [i, p] of HALL.entries()) {
    const x = p.x - A.x, z = p.z - A.z;
    const sub = isSub(i), top = i >= LEFT_TOP;
    const w = sub ? .83 : .44, h = sub ? .8 : .59, d = sub ? .61 : .31;
    const yaw = Math.atan2(LISTENING_X - p.x, -z);
    const frame = b.frame(x, p.y, z, yaw);
    const tilt = top ? Math.PI / 2 : 0;
    const f = frame.frame(0, 0, 0, 0, tilt);
    f.add(rboxG(w, h, d, .048), m.walnut, [0, 0, 0]);
    f.add(rboxG(w - .072, h - .072, .03, .025), m.black, [0, 0, d / 2]);
    if (sub) {
      f.add(cylG(.29, .29, .06, 32), m.steel, [0, 0, d / 2 + .021], [Math.PI / 2, 0, 0]);
      f.add(cylG(.258, .258, .055, 32), m.black, [0, 0, d / 2 + .032], [Math.PI / 2, 0, 0]);
    } else {
      for (let k = -4; k <= 4; k++) {
        f.add(rboxG(.013, h - .12, .015, .004), m.brass, [k * (w - .12) / 8, 0, d / 2 + .022]);
      }
    }
    if (top) {
      for (const dz of [-.21, .21]) b.rod([x, A.height - .01, z + dz], [x, p.y + .12, z + dz], .015, m.steel);
    } else if (i >= LEFT_REAR_OUTER && i < FRONT_SUB_L) {
      const soffit = TIER_Y - MEZZANINE_THICKNESS;
      b.rod([x, p.y + h / 2, z], [x, soffit, z], .022, m.steel);
    } else if (!sub) {
      frame.add(rboxG(.19, .17, .21, .018), m.steel, [0, 0, -d / 2 - .075]);
    }
  }
}
