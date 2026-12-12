import * as THREE from "three";

import { CTRL_X, DECK_Y, FLIGHT, FOYER } from "./layout";
import { Batch, OX, OZ, Sim, blockAt, boxG, cylG, planeG, pm, posterMat, rboxG, rng, signMat, sphG } from "./prop";

// Entrance foyer: popcorn machine with live popping kernels, a drinks fridge and framed posters stepping up the stairwell.
export function buildFoyer(b: Batch, parent: THREE.Object3D, sim: Sim) {
  const m = pm(), r = rng(77);
  const px = -4.7, pz = 3.3;
  const f = b.frame(px - OX, 0, pz - OZ, Math.PI);   // local +x = front, facing into the foyer
  f.add(rboxG(.56, .8, .8, .02), m.red, [0, .4, 0]);
  f.add(rboxG(.02, .5, .62, .01), m.black, [.285, .42, 0]);
  f.add(cylG(.025, .025, .015, 10), m.ledG, [.3, .55, -.15], [0, 0, Math.PI / 2]);
  f.add(cylG(.025, .025, .015, 10), m.ledA, [.3, .55, .15], [0, 0, Math.PI / 2]);
  for (const z of [-.3, .3]) for (const x of [-.2, .2]) f.add(cylG(.045, .045, .04, 10), m.rubber, [x, .05, z], [Math.PI / 2, 0, 0]);
  f.add(boxG(.54, .02, .78), m.steel, [0, .84, 0]);
  f.add(boxG(.54, .78, .78), m.glass, [0, 1.23, 0]);
  for (const x of [-.27, .27]) for (const z of [-.39, .39]) f.rod([x, .84, z], [x, 1.62, z], .012, m.chrome);
  f.add(rboxG(.58, .08, .82, .02), m.red, [0, 1.62, 0]);
  f.add(rboxG(.3, .22, .8, .02), m.red, [-.05, 1.78, 0]);
  f.add(planeG(.78, .2), signMat("POPCORN"), [.101, 1.78, 0], [0, Math.PI / 2, 0]);
  f.add(cylG(.14, .1, .08, 16), m.chrome, [0, 1.5, 0]);
  f.add(sphG(.2, 12, 8), m.popcorn, [0, .85, 0], [0, 0, 0], [1.1, .4, 1.7]);
  blockAt(px, pz, .62, .86, -.1, .6);

  // Popping kernels: ballistic particles with bounce and wall collisions; they rest, shrink away and re-pop.
  const N = 64, FLOOR = .9, X = .23, Z = .36;
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.03, 0), m.popcorn, N);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false;
  const grp = new THREE.Group(); grp.position.set(px - OX, 0, pz - OZ); grp.rotation.y = Math.PI; grp.add(mesh); parent.add(grp);
  type K = { x: number; y: number; z: number; vx: number; vy: number; vz: number; age: number; life: number; wait: number; s: number; rot: number };
  const kernels: K[] = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 1, wait: r() * 3, s: .8 + r() * .6, rot: r() * 6 }));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  const pop = (k: K) => {
    k.x = (r() - .5) * .1; k.y = 1.5; k.z = (r() - .5) * .1;
    k.vx = (r() - .5) * .9; k.vy = 1.4 + r() * 1.3; k.vz = (r() - .5) * 1.3; k.age = 0; k.life = 1.5 + r() * 2; k.wait = 0; k.rot = r() * 6;
  };
  sim.add((dt, _t, cam) => {
    if (Math.hypot(cam.x - px, cam.z - pz) > 14) return;
    kernels.forEach((k, i) => {
      if (k.wait > 0) { k.wait -= dt; if (k.wait <= 0) pop(k); else { mesh.setMatrixAt(i, m4.makeScale(0, 0, 0)); return; } }
      k.vy -= 9.8 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt;
      if (k.x > X || k.x < -X) { k.x = Math.sign(k.x) * X; k.vx *= -.5; }
      if (k.z > Z || k.z < -Z) { k.z = Math.sign(k.z) * Z; k.vz *= -.5; }
      if (k.y > 1.58) { k.y = 1.58; k.vy = -Math.abs(k.vy) * .3; }
      const floor = FLOOR + .05 * (1 - Math.hypot(k.x / X, k.z / Z) * .6);
      if (k.y < floor) {
        k.y = floor;
        if (Math.abs(k.vy) > .4) { k.vy *= -.38; k.vx *= .7; k.vz *= .7; } else { k.vy = 0; k.vx *= .8; k.vz *= .8; k.age += dt; }
      }
      let s = k.s;
      if (k.age > k.life) { s *= Math.max(0, 1 - (k.age - k.life) * 2); if (s <= 0) k.wait = .2 + r() * 1.2; }
      k.rot += dt;
      mesh.setMatrixAt(i, m4.compose(p.set(k.x, k.y, k.z), q.setFromEuler(e.set(k.rot, k.rot * .7, 0)), sc.set(s, s * .85, s)));
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  // Drinks fridge
  const fx = -4.72, fz = 7.7, fr = b.frame(fx - OX, 0, fz - OZ, Math.PI);
  fr.add(rboxG(.6, 1.9, .72, .02), m.black, [0, .95, 0]);
  fr.add(boxG(.02, 1.5, .62), m.panelLight, [-.2, 1.05, 0]);
  for (let s = 0; s < 4; s++) {
    const y = .35 + s * .36;
    fr.add(boxG(.46, .015, .6), m.chrome, [.02, y, 0]);
    for (let i = 0; i < 6; i++) {
      const mat = [m.bottleG, m.bottleA, m.bottleB, m.bottleR][(i + s) % 4], z = -.25 + i * .1;
      fr.add(cylG(.03, .03, .18, 10), mat, [.05, y + .1, z]);
      fr.add(cylG(.012, .015, .06, 8), mat, [.05, y + .22, z]);
    }
  }
  fr.add(boxG(.02, 1.5, .64), m.glassTint, [.31, 1.05, 0]);
  fr.add(boxG(.03, 1.5, .03), m.chrome, [.32, 1.05, .31]);
  fr.add(planeG(.6, .15), signMat("COLD DRINKS"), [.301, 1.82, 0], [0, Math.PI / 2, 0]);
  blockAt(fx, fz, .64, .76, -.1, .6);

  // Posters stepping up the stairs, with a wall light between each pair.
  const h = (x: number) => (DECK_Y * (FLIGHT.x2 - x)) / (FLIGHT.x2 - CTRL_X);
  [-7, -7.9].forEach((x, i) => {
    for (const side of [0, 1]) {
      const z = side ? FOYER.z2 - .02 : FOYER.z1 + .02, w = b.frame(x - OX, h(x) + 1.7, z - OZ, side ? Math.PI : 0);
      w.add(rboxG(.58, .83, .03, .01), m.black, [0, 0, .015]);
      w.add(planeG(.5, .75), posterMat(i + side * 2), [0, 0, .035]);
    }
  });
  for (const side of [0, 1]) b.add(boxG(.06, .4, .03), m.panelLight, [-7.45 - OX, h(-7.45) + 1.7, (side ? FOYER.z2 - .03 : FOYER.z1 + .03) - OZ]);
}
