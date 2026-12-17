import { MeshStandardMaterial } from "three";
import { AUDITORIUM, SCREEN, SUBS, REAR_SUBS } from "./layout";
import { Batch, cylG, pm, rboxG } from "./prop";
import { buildChandelier } from "../mansion/chandelier";

// Line arrays beside the screen and surround speakers on the side walls.
export function buildSpeakers(b: Batch) {
  const m = pm();
  const matte = new MeshStandardMaterial({ color: 0x0b0b0c, roughness: 1, metalness: 0 });   // subwoofers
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
    f.add(rboxG(.4, 8.1, 1.12, .06), matte, [0, 0, 0]);
    f.add(rboxG(.03, 7.96, .98, .01), matte, [.205, 0, 0]);
    for (let k = 0; k < 7; k++) {
      const y = (k - 3) * 1.1;
      f.add(cylG(.45, .45, .03, 32), matte, [.225, y, 0], flat);
      f.add(cylG(.41, .41, .036, 32), matte, [.23, y, 0], flat);
      f.add(cylG(.13, .13, .08, 24), matte, [.24, y, 0], flat);
    }
  }
  // Sleek grille: black baffle behind slim brass slats.
  const grille = (f: ReturnType<Batch["frame"]>, w: number, h: number, y: number, z: number) => {
    f.add(rboxG(w, h, .02, .008), matte, [0, y, z]);
    for (let k = 0; k < 9; k++) f.add(rboxG(.012, h - .06, .014, .004), m.brass, [(k - 4) * (w - .08) / 8, y, z + .016]);
  };
  for (const s of REAR_SUBS) {                                                         // rear subwoofers in walnut
    const x = s.x - AUDITORIUM.x, z = s.z - AUDITORIUM.z, f = b.frame(x, s.y, z, z > 0 ? Math.PI : 0);
    f.add(rboxG(1.1, 1.1, .44, .05), m.walnut, [0, 0, 0]);
    grille(f, .84, .84, 0, .23);
  }
  const top = AUDITORIUM.height - .38;
  for (const side of [-1, 1]) for (const x of [-2.7, .3, 3.3, 5.8]) {              // surrounds built into walnut columns
    const f = b.frame(x, 8, side * 9.3, side > 0 ? Math.PI : 0);
    f.add(rboxG(.8, top, .4, .04), m.walnut, [0, top / 2 - 8, 0]);
    for (const edge of [-.36, .36]) f.add(rboxG(.022, top - .3, .02, .006), m.brass, [edge, top / 2 - 8, .205]);
    grille(f, .56, 1.3, 0, .21);
  }
}
