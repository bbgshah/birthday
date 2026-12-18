import * as THREE from "three";

import { score } from "./finishes";
import { Batch, boxG, cylG, pm, rboxG } from "./prop";

// Concert grand: keyboard end at +x, curved tail at -x, lid propped open on a stick.
function outline(p: THREE.Path, k: number) {
  p.moveTo(.97 * k, -.75 * k); p.lineTo(.97 * k, .75 * k); p.lineTo(-.75 * k, .75 * k);
  p.bezierCurveTo(-1.2 * k, .75 * k, -1.45 * k, .35 * k, -1.4 * k, 0);
  p.bezierCurveTo(-1.35 * k, -.45 * k, -.7 * k, -.35 * k, -.25 * k, -.55 * k);
  p.bezierCurveTo(.1 * k, -.7 * k, .35 * k, -.75 * k, .6 * k, -.75 * k);
  p.closePath();
}
export function buildPiano(b: Batch) {
  const m = pm();
  const s = new THREE.Shape(), hole = new THREE.Path();
  outline(s, 1); outline(hole, .93); s.holes.push(hole);
  const rim = new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: true, bevelThickness: .018, bevelSize: .014, bevelSegments: 3, curveSegments: 18 });
  rim.rotateX(-Math.PI / 2);
  b.add(rim, m.gloss, [0, .62, 0]);
  const plate = new THREE.Shape(); outline(plate, .93);
  const harp = new THREE.ShapeGeometry(plate, 12); harp.rotateX(-Math.PI / 2);
  b.add(harp, m.harp, [0, .84, 0]);
  // Lid hinged on the straight side (z = -.75).
  const lid = new THREE.Shape(); outline(lid, 1);
  const lg = new THREE.ExtrudeGeometry(lid, { depth: .03, bevelEnabled: true, bevelThickness: .008, bevelSize: .01, bevelSegments: 2, curveSegments: 18 });
  lg.rotateX(-Math.PI / 2); lg.translate(0, 0, .75); lg.rotateX(-.62); lg.translate(0, .92, -.75);
  b.add(lg, m.gloss, [0, 0, 0]);
  b.rod([-.1, .92, .35], [-.1, 1.68, .35], .012, m.black);
  for (const [x, z] of [[1.12, -.62], [1.12, .62], [-1.1, 0]]) {
    b.add(rboxG(.15,.07,.15,.012),m.gloss,[x,.591,z]);
    b.add(cylG(.054,.054,.023,16),m.brass,[x,.544,z]);
    b.add(cylG(.05, .07, .62, 12), m.gloss, [x, .31, z]);
    b.add(cylG(.065, .065, .03, 12), m.brass, [x, .03, z]);
  }
  // Keyboard, fallboard, music desk, pedals
  b.add(rboxG(.34, .09, 1.26, .01), m.black, [1.15, .62, 0]);
  // Felt rail, cheek blocks and brass key slip. Moving keys are instanced separately.
  b.add(boxG(.018, .016, 1.23), new THREE.MeshStandardMaterial({color:0x92232a}), [1.044,.706,0]);
  b.add(boxG(.01, .008, 1.25), m.brass, [1.322,.652,0]);
  for (let i = 0; i < 76; i++) {
    const z = -.61 + i * .013;
    const tail = -.92 + Math.max(0, z + .17) * 1.7;
    b.rod([tail,.857,z], [.85,.857,z], i < 18 ? .0022 : .0011, i < 18 ? m.brass : m.chrome);
    b.add(cylG(.004,.004,.022,6),m.steel,[.86,.86,z]);
  }
  for (const z of [-.54,-.23,.05,.31]) b.rod([-.65 + Math.max(0,z)*2,.88,z],[.87,.88,z],.017,m.brass);
  for (const x of [-.58,.08,.74]) b.add(boxG(.13,.025,.045),m.brass,[x,.932,-.746]);
  for (const z of [-.64, .64]) b.add(rboxG(.3, .1, .04, .015), m.gloss, [1.15, .67, z]);
  b.add(rboxG(.03, .14, 1.26, .012), m.gloss, [1.0, .75, 0]);
  b.add(rboxG(.02, .26, .8, .008), m.gloss, [.98, .98, 0], [0, 0, .3]);
  const sheet = new THREE.PlaneGeometry(.5,.22);
  sheet.rotateY(Math.PI/2);
  b.add(sheet, new THREE.MeshStandardMaterial({map:score()}), [.997,.99,0], [0,0,.3]);
  b.add(boxG(.046,.014,.72),m.gloss,[1.037,.877,0]);
  b.add(boxG(.008,.006,1.19),m.brass,[1.017,.805,0]);
  b.rod([.95, 0, -.08], [.95, .5, -.08], .01, m.brass); b.rod([.95, 0, .08], [.95, .5, .08], .01, m.brass);
  for (const z of [-.06, 0, .06]) b.add(boxG(.1, .012, .035), m.brass, [.98, .08, z]);
  b.add(rboxG(.08,.05,.28,.012),m.gloss,[.95,.045,0]);
  b.add(boxG(.055,.15,.15),m.gloss,[.95,.49,0]);
  // Bench
  b.add(rboxG(.38, .1, 1, .03), m.leatherBlack, [1.85, .5, 0]);
  for (const z of [-.42, .42]) for (const x of [1.72, 1.98]) b.rod([x, 0, z], [x, .46, z], .018, m.gloss);
}
