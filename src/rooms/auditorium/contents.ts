import * as THREE from "three";

import { buildBalloons } from "./balloons";
import { bistroChair, cup, planterBox } from "./furniture";
import { buildFoyer } from "./foyer";
import { DECK_Y, FLIGHT, FOYER, SIDE_STAIRS, STAIR_X, TIER_X, TIER_Y } from "./layout";
import { buildPiano } from "./piano";
import { Batch, OX, OZ, Sim, blockAt, boxG, cylG, pm, planeG, signMat } from "./prop";
import { buildRig } from "./rig";

// Auditorium hall dressing, positioned relative to the centre of the floor (y up). Static props are batched per material
// by `Batch`; the few moving things (pendulum lamps, balloons, popcorn) are stepped by one `Sim` that only runs while drawn.
export function populateAuditorium(contents: THREE.Group): void {
  const m = pm(), sim = new Sim();
  const b = new Batch(undefined, new THREE.Matrix4().makeTranslation(contents.position.x, 0, contents.position.z));

  buildRig(b, contents, sim);
  buildPiano(b.frame(-20 - OX, 0, 5.5 - OZ));
  buildFoyer(b, contents, sim);
  buildBalloons(b, contents, sim, [
    { x: -5.1 - OX, y: TIER_Y, z: -3.4 - OZ }, { x: -5.1 - OX, y: TIER_Y, z: 14.4 - OZ },
    { x: -14.3 - OX, y: DECK_Y, z: -3.4 - OZ }, { x: -14.3 - OX, y: DECK_Y, z: 14.4 - OZ },
  ]);

  // Warm LED strips under the lip of every stair riser
  const run = (FLIGHT.x2 - FLIGHT.x1) / FLIGHT.steps, rise = DECK_Y / FLIGHT.steps;
  for (let i = 1; i < FLIGHT.steps; i++) b.add(boxG(.02, .035, FOYER.z2 - FOYER.z1 - .4), m.step, [FLIGHT.x2 - run * i + .012 - OX, rise * (i + 1) - .04, 0]);
  const n = 12, sRun = (TIER_X - STAIR_X) / n, sRise = (TIER_Y - DECK_Y) / n;
  for (const s of SIDE_STAIRS) for (let i = 0; i < n; i++) {
    b.add(boxG(.02, .035, s.z2 - s.z1 - .1), m.step, [STAIR_X + sRun * i - .012 - OX, DECK_Y + sRise * (i + 1) - .04, (s.z1 + s.z2) / 2 - OZ]);
  }

  // Planters on the control-room roofs beside the tier front
  for (const z of [-.4, 11.4]) {
    planterBox(b.frame(-8.75 - OX, DECK_Y, z - OZ, Math.PI / 2), 1.6, .45, z > 5 ? 20 : 30);
    blockAt(-8.75, z, .5, 1.6, DECK_Y - .1, DECK_Y + .5);
  }

  // Roof terrace: bistro table and chairs, lantern, planters
  const tx = -3, tz = 5.5, t = b.frame(tx - OX, TIER_Y, tz - OZ);
  t.add(cylG(.38, .38, .03, 24), m.walnut, [0, .72, 0]);
  t.rod([0, 0, 0], [0, .71, 0], .02, m.steel); t.add(cylG(.2, .2, .02, 20), m.steel, [0, .01, 0]);
  t.add(cylG(.045, .045, .12, 12), m.lens, [0, .79, 0]);
  t.add(cylG(.055, .055, .02, 12), m.black, [0, .86, 0]);
  cup(t.frame(.2, .735, .15));
  bistroChair(b.frame(tx - OX, TIER_Y, tz - .9 - OZ));
  bistroChair(b.frame(tx - OX, TIER_Y, tz + .9 - OZ, Math.PI));
  blockAt(tx, tz, .8, 2.2, TIER_Y - .1, 99);
  for (const z of [2.4, 8.6]) { planterBox(b.frame(-2.3 - OX, TIER_Y, z - OZ, Math.PI / 2), 1.5, .45, z > 5 ? 40 : 50); blockAt(-2.3, z, .5, 1.5, TIER_Y - .1, 99); }

  // Birthday marquee signs on the east wall behind the seats, and the terrace exit sign
  for (const z of [-1.35, 12.35]) b.add(planeG(4.6, 1.15), signMat("HAPPY BIRTHDAY ZAINA"), [-4.31 - OX, 7.6, z - OZ], [0, -Math.PI / 2, 0]);
  b.add(boxG(.03, .2, .6), m.exitSign, [-4.31 - OX, 9.4, 5.5 - OZ]);

  // Status LEDs breathe at different rates
  const base = [[m.ledG, 0x37ff7a, 3], [m.ledA, 0xffb340, 1.7], [m.ledR, 0xff3b30, 2.3]] as const;
  sim.add((_dt, time) => { for (const [mat, hex, f] of base) mat.color.setHex(hex).multiplyScalar(.45 + .55 * (.5 + .5 * Math.sin(time * f))); });

  sim.attach(contents);
  b.flush(contents.parent!, "hall props");
}
