
import * as THREE from "three";

import { AUDITORIUM as A } from "./layout";
import { Batch, OX, OZ, Sim, boxG, cylG, pm, rboxG, rng, type V3 } from "./prop";

const Y = 9.2, HALF = 8.9;                 // truss height and half-length (local z)
const TRUSS_X = [4.6, -.8];                // local x of the two trusses

function truss(b: Batch, x: number) {
  const m = pm(), c = .16, n = Math.floor((2 * HALF) / .5);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) b.rod([x + sx * c, Y + sy * c, -HALF], [x + sx * c, Y + sy * c, HALF], .022, m.chrome);
  for (let i = 0; i < n; i++) {
    const z0 = -HALF + i * .5, z1 = z0 + .5, f = i % 2 ? -1 : 1;
    b.rod([x - f * c, Y - c, z0], [x + f * c, Y - c, z1], .01, m.chrome, 4);
    for (const sx of [-1, 1]) b.rod([x + sx * c, Y - f * c, z0], [x + sx * c, Y + f * c, z1], .01, m.chrome, 4);
  }
  for (const z of [-7.5, -2.5, 2.5, 7.5]) b.rod([x, Y + c, z], [x, A.height, z], .02, m.steel);
  for (let z = -7.5; z <= 7.6; z += 2.5) {            // moving heads
    const f = b.frame(x, Y - c - .04, z);
    f.add(boxG(.12, .05, .1), m.black, [0, 0, 0]);
    f.add(boxG(.03, .22, .04), m.black, [-.12, -.12, 0]); f.add(boxG(.03, .22, .04), m.black, [.12, -.12, 0]);
    f.add(rboxG(.2, .3, .2, .05), m.black, [0, -.22, 0], [0, 0, -.45]);
    f.add(cylG(.07, .07, .02, 14), m.lens, [-.06, -.35, 0], [0, 0, -.45]);
  }
}

// Swinging par cans: damped pendulums nudged by the player walking underneath and a slow draught.
function pendulums(parent: THREE.Object3D, sim: Sim) {
  const m = pm(), r = rng(8);
  const body = cylG(.1, .11, .26, 14), cable = cylG(.005, .005, 1, 4), lens = new THREE.CircleGeometry(.095, 14);
  type P = { g: THREE.Group; x: number; z: number; ph: number; ax: number; az: number; vx: number; vz: number; k: number };
  const list: P[] = [];
  for (const x of TRUSS_X) for (const z of [-4.9, .4, 5.9]) {
    const L = .8 + r() * .5, g = new THREE.Group();
    g.position.set(x, Y - .2, z);
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, p: V3, rx = 0, sy = 1) => {
      const mesh = new THREE.Mesh(geo, mat); mesh.position.set(p[0], p[1], p[2]); mesh.rotation.x = rx; mesh.scale.y = sy; g.add(mesh);
    };
    add(cable, m.black, [0, -L / 2, 0], 0, L);
    add(body, m.black, [0, -L - .13, 0]);
    add(lens, m.lens, [0, -L - .262, 0], Math.PI / 2);
    contentsAdd(parent, g);
    list.push({ g, x, z, ph: r() * 6, ax: 0, az: 0, vx: 0, vz: 0, k: 9.81 / L });
  }
  sim.add((dt, t, cam, vel) => {
    const n = Math.max(1, Math.ceil(dt / .0125)), h = dt / n;
    for (const p of list) {
      const prox = Math.max(0, 1 - Math.hypot(cam.x - OX - p.x, cam.z - OZ - p.z) / 3.2) * Math.max(0, 1 - Math.abs(Y - cam.y) / 7);
      const bx = Math.sin(t * .45 + p.ph) * .5, bz = Math.cos(t * .37 + p.ph * 1.7) * .4;
      for (let i = 0; i < n; i++) {
        p.vx += (-p.k * Math.sin(p.ax) - 2 * p.vx + vel.z * prox * 1.2 + bx) * h;
        p.vz += (-p.k * Math.sin(p.az) - 2 * p.vz - vel.x * prox * 1.2 + bz) * h;
        p.ax = Math.max(-.35, Math.min(.35, p.ax + p.vx * h));
        p.az = Math.max(-.35, Math.min(.35, p.az + p.vz * h));
      }
      p.g.rotation.set(p.ax, 0, p.az);
    }
  });
}
const contentsAdd = (parent: THREE.Object3D, g: THREE.Object3D) => { parent.add(g); };

function speakers(b: Batch) {
  const m = pm();
  for (const [x, z, face] of [[-3.8, -8.9, 1], [-3.8, 8.9, -1]] as const) {      // line arrays beside the screen
    for (let k = 0; k < 6; k++) {
      const f = b.frame(x, 9.1 - k * .27, z, 0, 0);
      f.add(rboxG(.5, .26, .75, .02), m.black, [0, 0, 0], [0, 0, -.02 * k]);
      for (const dz of [-.18, .18]) f.add(cylG(.07, .07, .02, 14), m.chrome, [.255, 0, dz], [0, 0, Math.PI / 2]);
    }
    b.rod([x, 10, z - face * .3], [x, 9.25, z - face * .3], .01, m.steel);
  }
  for (const side of [-1, 1]) for (const x of [-2.7, .3, 3.3, 5.8]) {              // surrounds on the side walls
    const f = b.frame(x, 8, side * 9.3, side > 0 ? Math.PI : 0);
    f.add(rboxG(.5, .36, .3, .03), m.black, [0, 0, .15], [.2, 0, 0]);
    f.add(cylG(.12, .12, .02, 16), m.chrome, [0, -.02, .31], [Math.PI / 2 + .2, 0, 0]);
  }
}

export function buildRig(b: Batch, parent: THREE.Object3D, sim: Sim) {
  for (const x of TRUSS_X) truss(b, x);
  pendulums(parent, sim);
  speakers(b);
}
