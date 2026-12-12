import {
  AUDITORIUM as a, CTRL_X, DECK_Y, FAN_W, FLIGHT, FOYER, FRONT_X, POCKETS, RAILS, SIDE_STAIRS, STAIR_X, TERRACE, TIER_X, TIER_Y, WALL,
} from "./layout";
import { fence } from "./fence";
import type { Kit } from "./kit";

// Everything above the ground floor: the flight of stairs from the foyer, the levitated deck with its open front edge and
// the wide steps down from it, the side stairs, the terrace tier and the roof terrace. Static boxes on a few shared materials; fences in fence.ts.
export function buildLevels(kit: Kit) {
  const { box, rbox, slab, mats: m } = kit;
  // Deck: one slab with a straight front edge, closed below beside the fan of stairs (see under.ts) that leads down from it.
  const x0 = CTRL_X - WALL, w = a.z2 - a.z1;
  rbox(x0 - FRONT_X, .24, w, (x0 + FRONT_X) / 2, DECK_Y - .12, a.z, m.deck, .07);
  for (const [z1, z2] of [[a.z1, a.z - FAN_W], [a.z + FAN_W, a.z2]]) rbox(.1, DECK_Y - .24, z2 - z1, FRONT_X, (DECK_Y - .24) / 2, (z1 + z2) / 2, m.base, .035);
  for (const p of POCKETS) slab(p, DECK_Y, m.deck);

  // Terrace tier: slab, carpet and a lit lip under its front edge. Closed fascia where it floats over the control-room roofs.
  const zN = a.z1 + (SIDE_STAIRS[0].z2 - SIDE_STAIRS[0].z1), zS = a.z2 - (SIDE_STAIRS[1].z2 - SIDE_STAIRS[1].z1);
  const tier = { x1: TIER_X, x2: a.x2, z1: a.z1, z2: a.z2 };
  rbox(tier.x2 - tier.x1, .2, a.z2 - a.z1, (tier.x1 + tier.x2) / 2, TIER_Y - .1, a.z, m.deck, .06);
  slab(tier, TIER_Y + .004, m.aisle);
  box(.04, .04, zS - zN, TIER_X - .01, TIER_Y - .22, (zN + zS) / 2, m.glow);
  // Closed fascia from the control-room roofs up to the tier, so nothing shows underneath it.
  for (const [z1, z2] of [[zN, FOYER.z1 - .2], [FOYER.z2 + .2, zS]]) rbox(.1, TIER_Y - DECK_Y, z2 - z1, TIER_X, (TIER_Y + DECK_Y) / 2, (z1 + z2) / 2, m.base, .035);

  // Flight from the foyer up to the deck.
  // Stairs are glass: thin treads only, no risers.
  const T = .05;
  const run = (FLIGHT.x2 - FLIGHT.x1) / FLIGHT.steps, rise = DECK_Y / FLIGHT.steps;
  for (let i = 0; i < FLIGHT.steps; i++) {
    rbox(run, T, FOYER.z2 - FOYER.z1, FLIGHT.x2 - run * (i + .5), rise * (i + 1) - T / 2, a.z, m.stairGlass, .018);
  }
  // Long side stairs from the deck up to the tier, at both ends, each with a sloped fence on its inner side.
  const n = 12, sRun = (TIER_X - STAIR_X) / n, sRise = (TIER_Y - DECK_Y) / n;
  for (const s of SIDE_STAIRS) {
    fence(kit, STAIR_X, s.z1 < a.z ? s.z2 : s.z1, DECK_Y, TIER_X, s.z1 < a.z ? s.z2 : s.z1, TIER_Y);
    for (let i = 0; i < n; i++) {
      const cx = STAIR_X + sRun * (i + .5);
      rbox(sRun, T, s.z2 - s.z1, cx, DECK_Y + sRise * (i + 1) - T / 2, (s.z1 + s.z2) / 2, m.stairGlass, .018);
    }
  }

  // Straight fences (steel posts and frosted glass, as on the balcony).
  for (const [x1, z1, x2, z2, y] of RAILS) {
    if (x1 === STAIR_X) continue; // stair fences are drawn with the steps above
    if (x1 === FRONT_X) { // deck front edge: low plain silver bar
      rbox(.06, .5, Math.abs(z2 - z1), x1, y + .25, (z1 + z2) / 2, m.silver, .025);
      continue;
    }
    fence(kit, x1, z1, y, x2, z2, y);
  }

  // Roof terrace behind the glass door.
  rbox(TERRACE.x2 - TERRACE.x1, .15, TERRACE.z2 - TERRACE.z1, (TERRACE.x1 + TERRACE.x2) / 2, TIER_Y - .075, (TERRACE.z1 + TERRACE.z2) / 2, m.deck, .055);
}
