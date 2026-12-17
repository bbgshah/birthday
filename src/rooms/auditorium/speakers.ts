import { AUDITORIUM, SCREEN } from "./layout";
import { Batch, cylG, pm, rboxG } from "./prop";
import { buildChandelier } from "../mansion/chandelier";

// Line arrays beside the screen and surround speakers on the side walls.
export function buildSpeakers(b: Batch) {
  const m = pm();
  // The foyer chandelier again, hung from the middle of the hall ceiling (its mount tops out at 8.615).
  buildChandelier(b, { hardware: m.chrome, trim: m.paper }, { x: 0, y: AUDITORIUM.height - 8.615, z: 0 }, "auditorium");
  for (const [x, z, face] of [[-3.8, -8.9, 1], [-3.8, 8.9, -1]] as const) {      // line arrays beside the screen
    for (let k = 0; k < 6; k++) {
      const f = b.frame(x, 9.1 - k * .27, z);
      f.add(rboxG(.5, .26, .75, .02), m.black, [0, 0, 0], [0, 0, -.02 * k]);
      for (const dz of [-.18, .18]) f.add(cylG(.07, .07, .02, 14), m.chrome, [.255, 0, dz], [0, 0, Math.PI / 2]);
    }
    b.rod([x, 10, z - face * .3], [x, 9.25, z - face * .3], .01, m.steel);
  }
  const centerX = SCREEN.apex - AUDITORIUM.x + 1;
  b.add(rboxG(.24, .38, 1.32, .035), m.black, [centerX, SCREEN.bottom - .4, 0]);
  for (const side of [-1, 1]) {
    const z = side * 8.3;
    b.add(rboxG(.85, .8, 1, .045), m.black, [-4.7, .45, z]);
    b.add(cylG(.29, .29, .025, 24), m.chrome, [-4.26, .44, z], [0, 0, Math.PI / 2]);
    b.add(cylG(.24, .24, .028, 24), m.black, [-4.24, .44, z], [0, 0, Math.PI / 2]);
  }
  for (const side of [-1, 1]) for (const x of [-2.7, .3, 3.3, 5.8]) {              // surrounds on the side walls
    const f = b.frame(x, 8, side * 9.3, side > 0 ? Math.PI : 0);          // walnut cabinet, cream grille, brass trim
    const tilt: [number, number, number] = [.2, 0, 0];
    f.add(rboxG(.52, .68, .26, .07), m.walnut, [0, 0, .15], tilt);
    f.add(rboxG(.44, .6, .02, .01), m.brass, [0, -.027, .283], tilt);
    f.add(rboxG(.41, .57, .024, .01), m.paper, [0, -.028, .29], tilt);
  }
}
