import * as THREE from "three";

import { desk, monitor, officeChair, plant, rack } from "./furniture";
import { CONTROL_HEIGHT as H } from "./layout";
import { Batch, blockAt, boxG, cylG, planeG, pm, rboxG, rng } from "./prop";

// Control room props. Authored with +z' toward the door and +x toward the east wall; the south room mirrors z.
export function buildBooth(contents: THREE.Group, side: -1 | 1, kind: "projection" | "sound") {
  const m = pm(), r = rng(side + 5), mir = side < 0 ? 1 : -1;
  const cx = contents.position.x, cz = contents.position.z;
  const b = new Batch(undefined, new THREE.Matrix4().makeTranslation(cx, 0, cz));
  const at = (x: number, z: number, yaw = 0) => b.frame(x, 0, mir * z, mir < 0 ? Math.PI - yaw : yaw);
  const solid = (x: number, z: number, w: number, d: number) => blockAt(cx + x, cz + mir * z, w, d);

  for (const x of [-1.2, 1]) for (const z of [-1.1, 1.1]) b.add(boxG(1.2, .02, .5), m.panelLight, [x, H - .012, mir * z]);
  for (const [x, z, seed] of [[-.3, -2.65, 1], [.4, -2.65, 2]] as const) { rack(at(x, z), seed); solid(x, z, .66, .86); }
  plant(at(2.6, -2.65), 7, 1.1); solid(2.6, -2.65, .45, .45);

  if (kind === "projection") {
    const p = at(-2.1, 0);
    p.add(rboxG(.55, .85, .6, .03), m.black, [0, .425, 0]);
    p.add(rboxG(.9, .45, .5, .05), m.gloss, [0, 1.07, 0]);
    for (let i = 0; i < 6; i++) p.add(boxG(.3, .01, .04), m.plastic, [.1, 1.3, -.15 + i * .06]);
    p.add(cylG(.12, .12, .3, 18), m.chrome, [-.6, 1.07, 0], [0, 0, Math.PI / 2]);
    p.add(cylG(.1, .1, .01, 18), m.glassTint, [-.76, 1.07, 0], [0, 0, Math.PI / 2]);
    p.add(boxG(.03, .03, .03), m.ledG, [.4, 1.2, .26]);
    p.add(cylG(.1, .1, H - 1.3, 14), m.steel, [.25, 1.3 + (H - 1.3) / 2, 0]);
    solid(-2.1, 0, .95, .65);
    desk(at(2.55, -.7), .7, 1.8); solid(2.55, -.7, .7, 1.8);
    monitor(at(2.55, -.7, -Math.PI / 2).frame(0, .76, -.2), m.scr[2]);
    officeChair(at(1.7, -.7, Math.PI / 2));
    const sh = at(1.7, -3.05);                       // film-can shelf
    for (let l = 0; l < 4; l++) {
      sh.add(boxG(1.2, .03, .3), m.oak, [0, .5 + l * .5, 0]);
      for (let i = 0; i < 5; i++) sh.add(cylG(.14, .14, .07, 16), m.steel, [-.45 + i * .22, .57 + l * .5, 0]);
    }
    solid(1.7, -3.05, 1.2, .3);
  } else {
    const c = at(-1.9, 0), cn = 3.2;
    c.add(rboxG(.85, .75, cn, .03), m.black, [0, .375, 0]);
    const top = planeG(3, .78).clone(); top.rotateX(-Math.PI / 2); top.rotateY(Math.PI / 2);
    c.add(top, m.desk, [0, .77, 0]);
    c.add(rboxG(.2, .14, cn - .1, .02), m.black, [-.35, .86, 0]);
    for (let i = 0; i < 24; i++) c.add(boxG(.02, .02, .02), r() > .4 ? m.ledG : r() > .5 ? m.ledA : m.ledR, [-.25, .94, -1.5 + i * .13]);
    [-1.05, 0, 1.05].forEach((z, i) => monitor(c.frame(-.3, .86, z, Math.PI / 2), m.scr[i]));
    solid(-1.9, 0, .9, cn);
    officeChair(at(-.8, 0, -Math.PI / 2));
    for (const z of [-2.55, 2.55]) {
      const s = at(-2.4, z, Math.PI / 2);
      s.rod([0, 0, 0], [0, 1.05, 0], .015, m.steel);
      s.add(rboxG(.3, .44, .3, .03), m.black, [0, 1.2, 0]);
      s.add(cylG(.1, .1, .02, 16), m.chrome, [0, 1.12, .155], [Math.PI / 2, 0, 0]);
      s.add(cylG(.03, .03, .02, 12), m.chrome, [0, 1.3, .155], [Math.PI / 2, 0, 0]);
      s.add(cylG(.15, .15, .02, 14), m.steel, [0, .01, 0]);
    }
    desk(at(2.55, -.7), .7, 1.8); solid(2.55, -.7, .7, 1.8);
    monitor(at(2.55, -.7, -Math.PI / 2).frame(0, .76, -.2), m.scr[0]);
    officeChair(at(1.7, -.7, Math.PI / 2));
  }
  b.flush(contents.parent!, `${kind} booth`);
}
