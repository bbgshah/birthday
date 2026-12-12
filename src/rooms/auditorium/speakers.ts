import { Batch, cylG, pm, rboxG } from "./prop";

// Line arrays beside the screen and surround speakers on the side walls.
export function buildSpeakers(b: Batch) {
  const m = pm();
  for (const [x, z, face] of [[-3.8, -8.9, 1], [-3.8, 8.9, -1]] as const) {      // line arrays beside the screen
    for (let k = 0; k < 6; k++) {
      const f = b.frame(x, 9.1 - k * .27, z);
      f.add(rboxG(.5, .26, .75, .02), m.black, [0, 0, 0], [0, 0, -.02 * k]);
      for (const dz of [-.18, .18]) f.add(cylG(.07, .07, .02, 14), m.chrome, [.255, 0, dz], [0, 0, Math.PI / 2]);
    }
    b.rod([x, 10, z - face * .3], [x, 9.25, z - face * .3], .01, m.steel);
  }
  for (const side of [-1, 1]) for (const x of [-2.7, .3, 3.3, 5.8]) {              // surrounds on the side walls
    const f = b.frame(x, 8, side * 9.3, side > 0 ? Math.PI : 0);
    f.add(rboxG(.5, .36, .3, .03), m.black, [0, 0, .15], [.2, 0, 0]);
    f.add(cylG(.12, .12, .02, 16), m.chrome, [0, -.02, .31], [Math.PI / 2 + .2, 0, 0]);
  }
}
