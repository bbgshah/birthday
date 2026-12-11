import * as THREE from "three";

import { CAR_PAINTS, createBmwM3 } from "../../bmw-m3";
import { GARAGE, TUNNEL, WALL, type Bounds } from "./layout";

// Boxes merged into one geometry per material, so the whole garage costs a handful of draw calls.
class Boxes {
  pos: number[] = []; idx: number[] = [];
  box(w: number, h: number, d: number, x: number, y: number, z: number) {
    const x0 = x - w / 2, x1 = x + w / 2, y0 = y - h / 2, y1 = y + h / 2, z0 = z - d / 2, z1 = z + d / 2;
    const c = (i: number, j: number, k: number) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0];
    for (const f of [[c(0,0,0), c(1,0,0), c(1,1,0), c(0,1,0)], [c(0,0,1), c(1,0,1), c(1,1,1), c(0,1,1)],
      [c(0,0,0), c(0,0,1), c(0,1,1), c(0,1,0)], [c(1,0,0), c(1,0,1), c(1,1,1), c(1,1,0)],
      [c(0,1,0), c(1,1,0), c(1,1,1), c(0,1,1)], [c(0,0,0), c(1,0,0), c(1,0,1), c(0,0,1)]]) {
      const i = this.pos.length / 3;
      this.pos.push(...f[0], ...f[1], ...f[2], ...f[3]);
      this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
  }
  mesh(mat: THREE.Material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }
}

const PITCH = 3.4, CAR_X = 1.05, CAR_Z = 2.4;
const cars: Bounds[] = [];
export function garageBlocked(x: number, z: number, margin: number) {
  return cars.some(b => x > b.x1 - margin && x < b.x2 + margin && z > b.z1 - margin && z < b.z2 + margin);
}

// Parking hall behind the door under the screen: two rows of five cars nose-in to the north and south walls,
// a drive aisle between them, bay lines and ceiling light strips. Hidden unless the player can see in (house.ts).
export function buildGarage() {
  const g = new THREE.Group();
  g.name = "Garage";
  g.visible = false;
  cars.length = 0; // rebuilds (hot reload) must not stack collision boxes
  const G = GARAGE, T = TUNNEL, H = G.height, W = WALL, L = G.x2 - G.x1, D = G.z2 - G.z1, xm = (G.x1 + G.x2) / 2, zm = (G.z1 + G.z2) / 2;
  const tz1 = T.z - T.half, tz2 = T.z + T.half, tLen = T.x2 - T.x1, tx = (T.x1 + T.x2) / 2;
  const floor = new Boxes(), walls = new Boxes(), marks = new Boxes(), lamps = new Boxes();

  floor.box(L, .1, D, xm, -.05, zm);
  floor.box(tLen, .1, 2 * T.half, tx, -.046, T.z);
  floor.box(L, .2, D, xm, H + .1, zm);
  floor.box(tLen, .2, 2 * T.half, tx, T.height + .1, T.z);

  walls.box(L + 2 * W, H, W, xm, H / 2, G.z1 - W / 2);
  walls.box(L + 2 * W, H, W, xm, H / 2, G.z2 + W / 2);
  walls.box(W, H, D, G.x1 - W / 2, H / 2, zm);
  const ex = G.x2 + W / 2; // east wall with the tunnel opening
  walls.box(W, H, tz1 - G.z1, ex, H / 2, (G.z1 + tz1) / 2);
  walls.box(W, H, G.z2 - tz2, ex, H / 2, (tz2 + G.z2) / 2);
  walls.box(W, H - T.height, tz2 - tz1, ex, (H + T.height) / 2, T.z);
  for (const s of [-1, 1]) walls.box(tLen, T.height, .15, tx, T.height / 2, T.z + s * (T.half + .075));

  const rows = [{ z: G.z1 + CAR_Z + .5, yaw: Math.PI / 2 }, { z: G.z2 - CAR_Z - .5, yaw: -Math.PI / 2 }];
  const paints = [1, 2, 3, 5, 0, 4, 6, 7, 10, 9].map(i => CAR_PAINTS[i]);
  rows.forEach((row, r) => {
    for (let i = 0; i <= 5; i++) marks.box(.1, .012, 5.4, G.x1 + 3 + i * PITCH, .006, row.z);
    for (let i = 0; i < 5; i++) {
      const x = G.x1 + 3 + (i + .5) * PITCH, car = createBmwM3(paints[r * 5 + i]);
      car.position.set(x, 0, row.z);
      car.rotation.y = row.yaw;
      g.add(car);
      cars.push({ x1: x - CAR_X, x2: x + CAR_X, z1: row.z - CAR_Z, z2: row.z + CAR_Z });
    }
    lamps.box(18, .04, .3, G.x1 + 11, H - .02, row.z);
  });
  lamps.box(18, .04, .3, G.x1 + 11, H - .02, zm);

  const std = (color: number) => new THREE.MeshStandardMaterial({ color, roughness: .92, side: THREE.DoubleSide });
  g.add(floor.mesh(std(0x3a3c40)), walls.mesh(std(0x505359)),
    marks.mesh(new THREE.MeshBasicMaterial({ color: 0xdedacb })), lamps.mesh(new THREE.MeshBasicMaterial({ color: 0xfff1d0 })));
  g.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = false; });
  return g;
}
