import {
  AUDITORIUM as a, CTRL_X, DECK_Y, FAN_W, FLIGHT, FOYER, FRONT_X, MEZZANINE, MEZZANINE_POSTS,
  MEZZANINE_THICKNESS, POCKETS, RAILS, SIDE_STAIRS, SIDE_STEPS, STAIR_X, TIER_X, TIER_Y,
} from "./layout";
import { fence } from "./fence";
import type { Kit } from "./kit";

export function buildLevels(kit: Kit) {
  const { box, mats: m } = kit;
  const w = a.z2 - a.z1;
  box(CTRL_X - FRONT_X, .24, w, (CTRL_X + FRONT_X) / 2, DECK_Y - .12, a.z, m.deck);
  for (const [z1, z2] of [[a.z1, a.z - FAN_W], [a.z + FAN_W, a.z2]]) {
    box(.10, DECK_Y - .24, z2 - z1, FRONT_X, (DECK_Y - .24) / 2, (z1 + z2) / 2, m.base);
  }
  for (const p of POCKETS) {
    box(p.x2 - p.x1, .24, p.z2 - p.z1, (p.x1 + p.x2) / 2, DECK_Y - .12, (p.z1 + p.z2) / 2, m.deck);
  }

  // One enclosed volume forms the mezzanine floor, front fascia and soffit.
  const soffit = TIER_Y - MEZZANINE_THICKNESS;
  // The timber top sits 16 mm proud of the base so the two top faces never share a plane.
  box(MEZZANINE.x2 - MEZZANINE.x1, MEZZANINE_THICKNESS - .016, w,
    (MEZZANINE.x1 + MEZZANINE.x2) / 2, TIER_Y - .016 - (MEZZANINE_THICKNESS - .016) / 2, a.z, m.base);
  box(MEZZANINE.x2 - MEZZANINE.x1 - .012, .016, w - .012,
    (MEZZANINE.x1 + MEZZANINE.x2) / 2, TIER_Y - .008, a.z, m.deck);
  // Layered balcony fascia, soffit ribs and metal collars at the load-bearing posts.
  for (const dy of [.055,.32]) {
    box(.075,.085,w-.18,TIER_X-.035,soffit+dy,a.z,m.wood);
    box(.012,.018,w-.2,TIER_X-.078,soffit+dy,a.z,m.brass);
  }
  for (let i=0;i<9;i++) {
    const x = FRONT_X + .68 + i*1.35;
    box(.16,.13,w-.14,x,DECK_Y-.30,a.z,m.wood);
    box(.08,.024,w-.18,x,DECK_Y-.375,a.z,m.base);
  }
  for (const { x, z, width, depth } of MEZZANINE_POSTS) {
    for (const y of [DECK_Y+.12,soffit-.12]) {
      box(width+.075,.24,depth+.075,x,y,z,m.base);
      box(width+.09,.027,depth+.09,x,y,z,m.brass);
    }
    box(width, soffit, depth, x, soffit / 2, z, m.wood);
  }

  // Closed timber risers give both flights a continuous surface from tread to tread.
  const run = (FLIGHT.x2 - FLIGHT.x1) / FLIGHT.steps;
  for (let i = 0; i < FLIGHT.steps; i++) {
    const top = DECK_Y * (i + 1) / FLIGHT.steps;
    box(.055,.018,FOYER.z2-FOYER.z1-.06,FLIGHT.x2-run*i-.028,top+.008,a.z,m.brass);
    box(run, top, FOYER.z2 - FOYER.z1, FLIGHT.x2 - run * (i + .5), top / 2, a.z, m.wood);
  }
  const sideRun = (TIER_X - STAIR_X) / SIDE_STEPS;
  for (const side of SIDE_STAIRS) {
    const inside = side.z1 < a.z ? side.z2 : side.z1;
    fence(kit, STAIR_X, inside, DECK_Y, TIER_X, inside, TIER_Y);
    const run = TIER_X - STAIR_X, climb = TIER_Y - DECK_Y;
    const shoeZ = inside + (inside < a.z ? -.055 : .055);
    box(Math.hypot(run, climb), .32, .088, STAIR_X + run / 2,
      DECK_Y + climb / 2 + .065, shoeZ, m.base).rotation.z = Math.atan2(climb, run);
    for (let i = 0; i < SIDE_STEPS; i++) {
      const rise = (TIER_Y - DECK_Y) * (i + 1) / SIDE_STEPS;
      box(.052,.018,side.z2-side.z1-.18,STAIR_X+sideRun*i+.027,DECK_Y+rise+.008,(side.z1+side.z2)/2,m.brass);
      box(sideRun, rise, side.z2 - side.z1 - .14,
        STAIR_X + sideRun * (i + .5), DECK_Y + rise / 2, (side.z1 + side.z2) / 2, m.wood);
    }
  }
  for (const [x1, z1, x2, z2, y, h] of RAILS) fence(kit, x1, z1, y, x2, z2, y, h);
}
