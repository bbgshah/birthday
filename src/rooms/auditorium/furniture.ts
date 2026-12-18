import * as THREE from "three";

import { Batch, cylG, geo, pm, rng } from "./prop";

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
