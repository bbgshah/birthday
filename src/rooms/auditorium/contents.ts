import * as THREE from "three";

import { DECK_Y, FLIGHT, FOYER, PIANO, SIDE_STAIRS, SIDE_STEPS, STAIR_X, TIER_X, TIER_Y } from "./layout";
import { buildPiano } from "./piano";
import { Batch, OX, OZ, boxG, pm } from "./prop";
import { buildSpeakers } from "./speakers";

// Auditorium hall dressing, positioned relative to the centre of the floor (y up). Static props are batched per material
// by `Batch`.
export function populateAuditorium(contents: THREE.Group): void {
  const m = pm();
  const b = new Batch(undefined, new THREE.Matrix4().makeTranslation(contents.position.x, 0, contents.position.z));

  buildSpeakers(b);
  buildPiano(b.frame(PIANO.x - OX, 0, PIANO.z - OZ));

  // Warm LED strips under the lip of every stair riser
  const run = (FLIGHT.x2 - FLIGHT.x1) / FLIGHT.steps, rise = DECK_Y / FLIGHT.steps;
  for (let i = 0; i < FLIGHT.steps; i++) b.add(boxG(.02, .035, FOYER.z2 - FOYER.z1 - .4), m.step, [FLIGHT.x2 - run * i + .01 - OX, rise * (i + 1) - .04, 0]);
  const n = SIDE_STEPS, sRun = (TIER_X - STAIR_X) / n, sRise = (TIER_Y - DECK_Y) / n;
  for (const s of SIDE_STAIRS) for (let i = 0; i < n; i++) {
    b.add(boxG(.02, .035, s.z2 - s.z1 - .24), m.step, [STAIR_X + sRun * i - .012 - OX, DECK_Y + sRise * (i + 1) - .04, (s.z1 + s.z2) / 2 - OZ]);
  }

  b.flush(contents.parent!, "hall props");
}
