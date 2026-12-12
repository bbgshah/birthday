
import * as THREE from "three";

import { gift } from "./furniture";
import { Batch, OX, OZ, Sim, blockAt, mergeGeometries, rng } from "./prop";

const COLORS = [0xff5d73, 0xffc83d, 0x2ec4b6, 0x8e6bff, 0x4da3ff, 0xff8a3d];
const PER = 4, DOWN = new THREE.Vector3(0, -1, 0);

// Helium bouquets tied to gift boxes. One instanced mesh and one line set for all of them; each balloon is a
// buoyant particle on an elastic tether that drifts in a draught, bumps its neighbours and is pushed by the player.
export function buildBalloons(b: Batch, parent: THREE.Object3D, sim: Sim, spots: { x: number; y: number; z: number }[]) {
  const r = rng(42), total = spots.length * PER;
  const body = new THREE.SphereGeometry(.19, 20, 16); body.scale(1, 1.18, 1);
  const knot = new THREE.ConeGeometry(.032, .05, 10); knot.rotateX(Math.PI); knot.translate(0, -.235, 0);
  const mesh = new THREE.InstancedMesh(mergeGeometries([body, knot]), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .22, metalness: .05 }), total);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; mesh.name = "balloons";
  const line = new THREE.BufferGeometry(), lp = new Float32Array(total * 12);
  line.setAttribute("position", new THREE.BufferAttribute(lp, 3));
  const strings = new THREE.LineSegments(line, new THREE.LineBasicMaterial({ color: 0xe9e4d8 }));
  strings.frustumCulled = false;
  parent.add(mesh, strings);

  type B = { p: THREE.Vector3; v: THREE.Vector3; a: THREE.Vector3; L: number; ph: number; g: number };
  const S: B[] = [];
  spots.forEach((s, g) => {
    gift(b.frame(s.x, s.y, s.z, r() * 3), g);
    blockAt(s.x + OX, s.z + OZ, .4, .4, s.y - .1, s.y + .5);
    for (let i = 0; i < PER; i++) {
      const a = new THREE.Vector3(s.x, s.y + .27, s.z), L = 1.3 + r() * .7;
      S.push({ a, L, ph: r() * 6, g, p: new THREE.Vector3(a.x + (r() - .5) * .3, a.y + L * .9, a.z + (r() - .5) * .3), v: new THREE.Vector3() });
      mesh.setColorAt(S.length - 1, new THREE.Color(COLORS[(S.length * 5 + g) % COLORS.length]));
    }
  });

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1), dir = new THREE.Vector3(), kn = new THREE.Vector3();
  const paint = () => {
    S.forEach((s, i) => {
      dir.copy(s.a).sub(s.p).normalize();
      q.setFromUnitVectors(DOWN, dir);
      mesh.setMatrixAt(i, m4.compose(s.p, q, one));
      kn.copy(s.p).addScaledVector(dir, .245);
      const slack = Math.max(0, s.L - kn.distanceTo(s.a)), o = i * 12;
      const mx = (kn.x + s.a.x) / 2, my = (kn.y + s.a.y) / 2 - slack * .4, mz = (kn.z + s.a.z) / 2;
      lp.set([s.a.x, s.a.y, s.a.z, mx, my, mz, mx, my, mz, kn.x, kn.y, kn.z], o);
    });
    mesh.instanceMatrix.needsUpdate = true;
    line.attributes.position.needsUpdate = true;
  };
  paint();

  sim.add((dt, t, cam, vel) => {
    const cx = cam.x - OX, cz = cam.z - OZ;
    if (Math.hypot(cx - S[0].a.x, cz - S[0].a.z) > 60) return;
    const n = Math.max(1, Math.ceil(dt / .01)), h = dt / n;
    for (let k = 0; k < n; k++) for (let i = 0; i < S.length; i++) {
      const s = S[i];
      let ax = Math.sin(t * .6 + s.ph) * .35 - s.v.x * 1.1, ay = 1.5 - s.v.y * 1.1, az = Math.cos(t * .5 + s.ph * 1.3) * .35 - s.v.z * 1.1;
      const dx = s.p.x - s.a.x, dy = s.p.y - s.a.y, dz = s.p.z - s.a.z, d = Math.hypot(dx, dy, dz);
      if (d > s.L) {
        const f = 70 * (d - s.L), vr = (s.v.x * dx + s.v.y * dy + s.v.z * dz) / d;
        ax -= (dx / d) * (f + vr * 6); ay -= (dy / d) * (f + vr * 6); az -= (dz / d) * (f + vr * 6);
      }
      for (let j = Math.floor(i / PER) * PER; j < Math.floor(i / PER) * PER + PER; j++) {
        if (j === i) continue;
        const ex = s.p.x - S[j].p.x, ey = s.p.y - S[j].p.y, ez = s.p.z - S[j].p.z, e = Math.hypot(ex, ey, ez);
        if (e < .4 && e > .001) { const f = (.4 - e) * 25 / e; ax += ex * f; ay += ey * f; az += ez * f; }
      }
      const px = s.p.x - cx, pz = s.p.z - cz, pd = Math.hypot(px, pz);
      if (pd < .9 && pd > .001 && Math.abs(s.p.y - cam.y) < 1.5) {
        const f = (.9 - pd) * 25 / pd; ax += px * f + vel.x * (.9 - pd); az += pz * f + vel.z * (.9 - pd);
      }
      s.v.x += ax * h; s.v.y += ay * h; s.v.z += az * h;
      s.p.addScaledVector(s.v, h);
      if (s.p.y < s.a.y + .25) { s.p.y = s.a.y + .25; s.v.y = Math.max(0, s.v.y); }
      if (s.p.y > 9.6) { s.p.y = 9.6; s.v.y = Math.min(0, s.v.y); }
    }
    paint();
  });
}
