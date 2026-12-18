import { AUDITORIUM as A, BACKDROP, CENTER, MEZZANINE_THICKNESS, SCREEN, TIER_X, TIER_Y, UNDER } from "./layout";
import { HALL, LISTENING_X } from "./hall-speakers";
import { isSub, LEFT_REAR_OUTER, LEFT_TOP, RIGHT_SIDE, LEFT_SIDE } from "./studio/channels";
import { Batch, boxG, cylG, pm, rboxG } from "./prop";

// Everything except the subs is built in: only a slim grill shows, flush with the surface it sits in (timber side wall,
// mezzanine soffit, ceiling, under-screen wall, screen backdrop). Audio positions in hall-speakers.ts are unchanged.
const WOOD_FACE = .049;                                                 // side wall timber face, in front of the wall
const ARC_HALF = SCREEN.panelWidth / SCREEN.radius / 2;
const WIDE_PHI = (ARC_HALF + BACKDROP.half) / 2;                        // backdrop margin beside the screen panel

function grill(f: Batch, m: ReturnType<typeof pm>, w: number, h: number) {
  f.add(boxG(w + .06, h + .06, .016), m.steel, [0, 0, .008]);
  f.add(boxG(w, h, .024), m.black, [0, 0, .012]);
  for (let k = -4; k <= 4; k++) f.add(boxG(.013, h - .12, .012), m.brass, [k * (w - .12) / 8, 0, .027]);
}

export function buildSpeakers(b: Batch) {
  const m = pm();

  for (const [i, p] of HALL.entries()) {
    const x = p.x - A.x, z = p.z - A.z;

    if (isSub(i)) {
      const w = .83, h = .8, d = .61;
      const f = b.frame(x, p.y, z, Math.atan2(LISTENING_X - p.x, -z));
      f.add(rboxG(w, h, d, .048), m.walnut, [0, 0, 0]);
      f.add(rboxG(w - .072, h - .072, .03, .025), m.black, [0, 0, d / 2]);
      f.add(cylG(.29, .29, .06, 32), m.steel, [0, 0, d / 2 + .021], [Math.PI / 2, 0, 0]);
      f.add(cylG(.258, .258, .055, 32), m.black, [0, 0, d / 2 + .032], [Math.PI / 2, 0, 0]);
      continue;
    }

    const w = .44, h = .59;
    if (i >= LEFT_TOP) {
      grill(b.frame(x, A.height, z, 0, Math.PI / 2), m, w, h);            // ceiling, facing down
    } else if (i >= LEFT_REAR_OUTER) {
      grill(b.frame(TIER_X + .4 - A.x, TIER_Y - MEZZANINE_THICKNESS, z, 0, Math.PI / 2), m, w, h); // mezzanine soffit
    } else if (i >= LEFT_SIDE) {
      const side = i < RIGHT_SIDE ? 1 : -1;                               // side walls, facing into the room
      grill(b.frame(x, p.y, side * ((A.z2 - A.z1) / 2 - WOOD_FACE), side > 0 ? Math.PI : 0), m, w, h);
    } else {
      const edge = i === 0 || i === 4;                                    // L/R on the backdrop, the rest in the under-screen wall
      const r = edge ? BACKDROP.radius : UNDER.rDoor;
      const phi = edge ? Math.sign(z) * WIDE_PHI : Math.asin(z / r);
      const fx = CENTER.x - A.x - r * Math.cos(phi), fz = CENTER.z - A.z + r * Math.sin(phi);
      grill(b.frame(fx, edge ? p.y : 2.85, fz, Math.atan2(Math.cos(phi), -Math.sin(phi))), m, w, h);
    }
  }
}
