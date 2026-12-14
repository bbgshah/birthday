import { circuitAt, housePower } from "./power";
import { bakeFixture } from "./light-fixtures";
import * as THREE from "three";
import { rboxG } from "../auditorium/prop";
import { STAIR, UPPER, stairPoint } from "./layout";
import { createContactShadows } from "./contact-shadows";
import type { Kit } from "./kit";

export function buildStairs({ batch, materials: m }: Kit) {
  const railing = m.steel.clone();
  // A static reflection keeps the silver readable under baked diffuse lighting.
  railing.roughness = .23;
  railing.metalness = .78;
  railing.envMapIntensity = 1.1;
  delete railing.userData.estateReflection;
  const cladding = m.iron.clone();
  const laminated = m.glass.clone();
  laminated.opacity = .55;
  laminated.roughness = .19;
  cladding.side = THREE.DoubleSide;
  const warm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb35c).multiplyScalar(2.1) });
  const shadow = createContactShadows(batch);
  for (const side of [-1, 1]) {
    const start = stairPoint(side, 0, (STAIR.inner + STAIR.outer) / 2);
    shadow(start.x, 0, start.z, 2.5, 2.2);
  }
  for (const side of [-1, 1]) {
    // Each tread is an extruded annular wedge with a steel nosing.
    for (let i = 0; i < STAIR.steps; i++) {
      const outline = new THREE.Shape();
      const points: THREE.Vector2[] = [];
      for (const radius of [STAIR.inner, STAIR.outer]) {
        for (let j = 0; j <= 4; j++) {
          const t = (i + (radius === STAIR.inner ? j : 4 - j) / 4) / STAIR.steps;
          const p = stairPoint(side, t, radius);
          points.push(new THREE.Vector2(p.x - STAIR.x, STAIR.z - p.z));
        }
      }
      outline.setFromPoints(points);
      const tread = new THREE.ExtrudeGeometry(outline, { depth: .13, bevelEnabled: true, bevelSegments: 2, bevelSize: .013, bevelThickness: .014 });
      tread.rotateX(-Math.PI / 2);
      const y = (i + 1) * UPPER / STAIR.steps;
      batch.add(tread, laminated, [STAIR.x, y - .144, STAIR.z]);
      const end = stairPoint(side, i / STAIR.steps, STAIR.inner + .09), outer = stairPoint(side, i / STAIR.steps, STAIR.outer - .09);
      batch.rod([end.x, y - .09, end.z], [outer.x, y - .09, outer.z], .018, m.brass, 6);
      // Warm light strip tucked under the leading edge of each tread.
      const lo = stairPoint(side, (i + .05) / STAIR.steps, STAIR.inner + .14), lp = stairPoint(side, (i + .05) / STAIR.steps, STAIR.outer - .14);
      batch.rod([lo.x, y - .175, lo.z], [lp.x, y - .175, lp.z], .016, warm, 6);
    }
    for (const radius of [STAIR.inner + .04, STAIR.outer - .04]) {
      const path = (lift: number) => new THREE.CatmullRomCurve3(Array.from({ length: 37 }, (_, i) => {
        const t = i / 36, p = stairPoint(side, t, radius);
        return new THREE.Vector3(p.x, UPPER * t + lift, p.z);
      }));
      batch.add(new THREE.TubeGeometry(path(1), 72, .016, 12, false), railing, [0, 0, 0]);
      const curve = path(-.14);
      batch.add(new THREE.TubeGeometry(curve, 72, .035, 12, false), railing, [0, 0, 0]);
      const stringer = new THREE.BufferGeometry();
      const positions: number[] = [], uv: number[] = [], indices: number[] = [];
      for (let i = 0; i <= 72; i++) {
        const t = i / 72;
        const p = curve.getPoint(t);
        positions.push(p.x, p.y + .09, p.z, p.x, Math.max(.012, p.y - .29), p.z);
        uv.push(t * 3, 1, t * 3, 0);
        if (i) {
          const a = i * 2 - 2, b = a + 2;
          indices.push(a, a + 1, b, b, a + 1, b + 1);
        }
      }
      stringer.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      stringer.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      stringer.setIndex(indices);
      stringer.computeVertexNormals();
      batch.add(stringer, cladding, [0, 0, 0]);
      for (let i = 0; i <= STAIR.steps; i += 3) {
        const t = i / STAIR.steps, p = stairPoint(side, t, radius);
        if (i === STAIR.steps) continue;
        const end = (i + 3) / STAIR.steps, next = stairPoint(side, end, radius);
        const panel = new THREE.BufferGeometry();
        panel.setAttribute("position", new THREE.Float32BufferAttribute([
          p.x, t * UPPER + .02, p.z, next.x, end * UPPER + .02, next.z,
          next.x, end * UPPER + .99, next.z, p.x, t * UPPER + .99, p.z,
        ], 3));
        panel.setIndex([0, 1, 2, 0, 2, 3]);
        panel.computeVertexNormals();
        batch.add(panel, m.visionGlass, [0, 0, 0]);
      }
    }
  }
}

export function chandelier(parent: THREE.Group, { batch, materials: m }: Kit, x: number, z: number, y: number, size: number) {
  const bulb = m.glow.clone();
  const color = bulb.color.clone().multiplyScalar(size > 1 ? 2.35 : 1.48);
  bulb.color.copy(color);
  const light = new THREE.PointLight(0xffdcad, size > 1 ? 175 : 52, size > 1 ? 15 : 9, 2);
  const power = light.intensity;
  const circuit = circuitAt({ x, y, z });
  let setting = 1;
  const updateBulbs = () => {
    bulb.color.copy(color).multiplyScalar(housePower.on(circuit) ? .07 + .93 * setting : .015);
  };
  housePower.listen(updateBulbs);
  light.position.set(x, y - .46 * size, z);
  parent.add(bakeFixture(light, size > 1 ? "fixed" : "bedroom"));
  batch.rod([x, y + size * .9, z], [x, y - size * .78, z], size * .038, m.brass, 12);
  const crystal = new THREE.OctahedronGeometry(size * .09);
  for (let tier = 0; tier < 3; tier++) {
    const radius = size * (.32 + tier * .235), base = y - tier * size * .32, count = 8 + tier * 6;
    batch.add(new THREE.TorusGeometry(radius, size * .018, 10, 48), m.brass, [x, base, z], [-Math.PI / 2, 0, 0]);
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2, px = x + Math.cos(a) * radius, pz = z + Math.sin(a) * radius;
      const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, base + .27, z),
        new THREE.Vector3(px, base - .28, pz), new THREE.Vector3(px, base + .14, pz));
      batch.add(new THREE.TubeGeometry(curve, 9, size * .014, 6, false), m.brass, [0, 0, 0]);
      batch.add(rboxG(size * .054, size * .17, size * .054, size * .025), bulb, [px, base + size * .18, pz]);
      batch.add(crystal, m.stone, [px, base - size * .2, pz], [0, a, 0], [1, 2.4, 1]);
    }
  }
  return (strength: number) => {
    light.intensity = power * strength;
    setting = strength;
    updateBulbs();
  };
}
