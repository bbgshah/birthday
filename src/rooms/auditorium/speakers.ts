import * as THREE from "three";
import { AUDITORIUM, CENTER, DECK_Y, HEIGHT_SPEAKERS, SCREEN } from "./layout";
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
  const centerX = SCREEN.apex - AUDITORIUM.x + 1;
  b.add(rboxG(.24, .38, 1.32, .035), m.black, [centerX, SCREEN.bottom - .4, 0]);
  for (const side of [-1, 1]) {
    const z = side * 8.3;
    b.add(rboxG(.85, .8, 1, .045), m.black, [-4.7, .45, z]);
    b.add(cylG(.29, .29, .025, 24), m.chrome, [-4.26, .44, z], [0, 0, Math.PI / 2]);
    b.add(cylG(.24, .24, .028, 24), m.black, [-4.24, .44, z], [0, 0, Math.PI / 2]);
  }
  for (const h of HEIGHT_SPEAKERS) {                                                  // ceiling height speakers, aimed at the seats
    const x = h.x - AUDITORIUM.x, z = h.z - AUDITORIUM.z;
    const aim = new THREE.Vector3(CENTER.x - .4 - h.x, DECK_Y + 1.12 - h.y, -z).normalize();
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), aim));
    const tilt: [number, number, number] = [e.x, e.y, e.z];
    const at = (d: number): [number, number, number] => [x + aim.x * d, h.y + aim.y * d, z + aim.z * d];
    b.rod([x, 12, z], [x, h.y, z], .03, m.steel);
    b.add(cylG(.34, .28, .36, 28), m.black, at(0), tilt);
    b.add(cylG(.25, .25, .02, 28), m.chrome, at(.19), tilt);
    b.add(cylG(.09, .09, .03, 20), m.black, at(.2), tilt);
  }
  for (const side of [-1, 1]) for (const x of [-2.7, .3, 3.3, 5.8]) {              // surrounds on the side walls
    const f = b.frame(x, 8, side * 9.3, side > 0 ? Math.PI : 0);
    f.add(rboxG(.5, .36, .3, .03), m.black, [0, 0, .15], [.2, 0, 0]);
    f.add(cylG(.12, .12, .02, 16), m.chrome, [0, -.02, .31], [Math.PI / 2 + .2, 0, 0]);
  }
}
