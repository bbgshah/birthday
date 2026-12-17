import { AUDITORIUM, SCREEN, SUBS } from "./layout";
import { Batch, cylG, pm, rboxG } from "./prop";
import { buildChandelier } from "../mansion/chandelier";

// Line arrays beside the screen and surround speakers on the side walls.
export function buildSpeakers(b: Batch) {
  const m = pm();
  // The foyer chandelier again, hung from the middle of the hall ceiling (its mount tops out at 8.615).
  buildChandelier(b, { hardware: m.chrome, trim: m.paper }, { x: 0, y: AUDITORIUM.height - 8.615, z: 0 }, "auditorium");
  for (const [x, z, face] of [[-3.8, -8.9, 1], [-3.8, 8.9, -1]] as const) {      // line arrays beside the screen
    for (let k = 0; k < 6; k++) {
      const f = b.frame(x, 9.1 - k * .27, z), tilt: [number, number, number] = [0, 0, -.02 * k];
      f.add(rboxG(.5, .26, .75, .05), m.walnut, [0, 0, 0], tilt);
      f.add(rboxG(.02, .22, .69, .008), m.brass, [.247, 0, 0], tilt);
      f.add(rboxG(.024, .2, .67, .008), m.paper, [.253, 0, 0], tilt);
    }
    b.rod([x, 10, z - face * .3], [x, 9.25, z - face * .3], .012, m.brass);
  }
  const centerX = SCREEN.apex - AUDITORIUM.x + 1;
  b.add(rboxG(.24, .38, 1.32, .035), m.black, [centerX, SCREEN.bottom - .4, 0]);
  for (const s of SUBS) {                                                              // subwoofer towers
    const f = b.frame(s.x - AUDITORIUM.x, s.y, s.z - AUDITORIUM.z, s.phi);
    const flat: [number, number, number] = [0, 0, Math.PI / 2];
    f.add(rboxG(.4, 8.1, 1.12, .06), m.walnut, [0, 0, 0]);
    f.add(rboxG(.03, 7.96, .98, .01), m.paper, [.205, 0, 0]);
    for (let k = 0; k < 7; k++) {
      const y = (k - 3) * 1.1;
      f.add(cylG(.45, .45, .03, 32), m.brass, [.225, y, 0], flat);
      f.add(cylG(.41, .41, .036, 32), m.black, [.23, y, 0], flat);
      f.add(cylG(.13, .13, .08, 24), m.brass, [.24, y, 0], flat);
    }
  }
  for (const side of [-1, 1]) for (const x of [-2.7, .3, 3.3, 5.8]) {              // surrounds on the side walls
    const f = b.frame(x, 8, side * 9.3, side > 0 ? Math.PI : 0);          // walnut cabinet, cream grille, brass trim
    const tilt: [number, number, number] = [.2, 0, 0];
    f.add(rboxG(.52, .68, .26, .07), m.walnut, [0, 0, .15], tilt);
    f.add(rboxG(.44, .6, .02, .01), m.brass, [0, -.027, .283], tilt);
    f.add(rboxG(.41, .57, .024, .01), m.paper, [0, -.028, .29], tilt);
  }
}
