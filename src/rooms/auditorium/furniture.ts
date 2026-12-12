import * as THREE from "three";

import { Batch, boxG, cylG, geo, planeG, pm, rboxG, rng, sphG } from "./prop";

export function rack(f: Batch, seed: number) {
  const m = pm(), r = rng(seed);
  f.add(rboxG(.62, 1.9, .82, .015), m.black, [0, .95, 0]);
  for (let u = 0; u < 12; u++) {
    const y = .22 + u * .14;
    f.add(boxG(.54, .055, .02), m.steel, [0, y, .42]);
    f.add(boxG(.5, .02, .022), m.plastic, [0, y, .425]);
    for (let k = 0; k < 4; k++) f.add(boxG(.012, .012, .006), r() > .5 ? m.ledG : r() > .5 ? m.ledA : m.ledR, [-.2 + k * .022, y + .012, .437]);
  }
  f.add(boxG(.64, .03, .84), m.steel, [0, 1.915, 0]);
}

// Office chair, front = +z.
export function officeChair(f: Batch) {
  const m = pm();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2, x = Math.sin(a), z = Math.cos(a);
    f.rod([0, .1, 0], [x * .28, .07, z * .28], .018, m.black);
    f.add(cylG(.025, .025, .03, 8), m.rubber, [x * .29, .03, z * .29]);
  }
  f.add(cylG(.03, .03, .3, 10), m.chrome, [0, .26, 0]);
  f.add(rboxG(.48, .09, .5, .035), m.fabricDark, [0, .45, 0]);
  f.add(rboxG(.44, .52, .07, .03), m.fabricDark, [0, .78, -.24], [-.12, 0, 0]);
  for (const s of [-1, 1]) { f.add(boxG(.04, .02, .3), m.black, [s * .26, .62, 0]); f.add(boxG(.02, .17, .02), m.black, [s * .26, .53, .02]); }
}

// Desk of width w (x) and depth d (z), front = +z.
export function desk(f: Batch, w: number, d: number) {
  const m = pm();
  f.add(rboxG(w, .04, d, .012), m.oak, [0, .74, 0]);
  for (const s of [-1, 1]) f.add(boxG(.04, .72, d - .06), m.black, [s * (w / 2 - .05), .36, 0]);
  f.add(boxG(w - .12, .4, .02), m.black, [0, .5, -(d / 2 - .04)]);
}

export function monitor(f: Batch, screen: THREE.Material) {
  const m = pm();
  f.add(rboxG(.56, .34, .025, .008), m.black, [0, .2, 0]);
  f.add(planeG(.53, .31), screen, [0, .2, .014]);
  f.add(cylG(.012, .012, .14, 8), m.steel, [0, .06, -.02]);
  f.add(rboxG(.2, .012, .14, .004), m.steel, [0, .006, 0]);
}

const leafG = () => geo("leaf", () => {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.bezierCurveTo(.09, .05, .09, .22, 0, .36); s.bezierCurveTo(-.09, .22, -.09, .05, 0, 0);
  return new THREE.ShapeGeometry(s, 4);
});
export function foliage(f: Batch, seed: number, h: number, y0 = .3) {
  const m = pm(), r = rng(seed);
  f.rod([0, y0, 0], [0, y0 + h * .8, 0], .022, m.walnut);
  for (let i = 0; i < 26; i++) {
    const t = i / 26, a = i * 2.4;
    f.add(leafG(), i % 3 ? m.leaf : m.leaf2, [Math.sin(a) * .03, y0 + .15 + t * h * .8, Math.cos(a) * .03], [.5 + r() * .7 + (1 - t) * .4, a, 0], .8 + r() * .5);
  }
}
export function plant(f: Batch, seed: number, h = 1.1) {
  const m = pm();
  f.add(cylG(.2, .15, .32, 20), m.pot, [0, .16, 0]);
  f.add(cylG(.19, .19, .02, 20), m.soil, [0, .31, 0]);
  foliage(f, seed, h);
}
// Long planter along x.
export function planterBox(f: Batch, w: number, d: number, seed: number) {
  const m = pm();
  f.add(rboxG(w, .5, d, .02), m.walnut, [0, .25, 0]);
  f.add(boxG(w - .06, .02, d - .06), m.soil, [0, .5, 0]);
  const n = Math.max(1, Math.round(w / .7));
  for (let i = 0; i < n; i++) foliage(f.frame((i + .5) * (w / n) - w / 2, .2, 0), seed + i, .9, .3);
}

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
