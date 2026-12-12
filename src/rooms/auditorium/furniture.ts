import * as THREE from "three";

import { Batch, cylG, geo, pm, rboxG, rng, sphG, boxG } from "./prop";

export function bistroChair(f: Batch) {
  const m = pm();
  f.add(rboxG(.4, .03, .4, .01), m.steel, [0, .46, 0]);
  for (const x of [-.17, .17]) for (const z of [-.17, .17]) f.rod([x, 0, z], [x, .45, z], .01, m.steel);
  f.add(rboxG(.4, .2, .02, .008), m.steel, [0, .78, -.19]);
  for (const x of [-.17, .17]) f.rod([x, .47, -.19], [x, .88, -.19], .01, m.steel);
}

export function cup(f: Batch) {
  const m = pm();
  f.add(cylG(.034, .027, .11, 14), m.paper, [0, .055, 0]);
  f.add(cylG(.036, .036, .012, 14), m.red, [0, .116, 0]);
  f.rod([.006, .11, 0], [.014, .19, 0], .003, m.red, 4);
}
export function bucket(f: Batch, seed: number) {
  const m = pm(), r = rng(seed);
  f.add(cylG(.1, .075, .2, 20), m.bucket, [0, .1, 0]);
  const k = geo("kern", () => new THREE.IcosahedronGeometry(.03, 0));
  for (let i = 0; i < 14; i++) {
    const a = r() * 6.28, d = r() * .075;
    f.add(k, m.popcorn, [Math.cos(a) * d, .2 + (.075 - d) * .6 + r() * .02, Math.sin(a) * d], [r() * 3, r() * 3, 0], [1 + r() * .4, .85, 1 + r() * .3]);
  }
}
export function gift(f: Batch, which: number) {
  const m = pm();
  f.add(rboxG(.34, .26, .34, .015), [m.giftA, m.giftB, m.giftC][which % 3], [0, .13, 0]);
  f.add(boxG(.355, .265, .05), m.gold, [0, .13, 0]);
  f.add(boxG(.05, .265, .355), m.gold, [0, .13, 0]);
  for (const s of [-1, 1]) f.add(sphG(.05, 8, 6), m.gold, [s * .05, .29, 0], [0, 0, 0], [1.2, .7, .7]);
}
