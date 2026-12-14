import * as THREE from "three";
import { STAIR, UPPER, stairLandingJoin, stairPoint } from "./layout";
import { createContactShadows } from "./contact-shadows";
import type { Kit } from "./kit";

// Continue the helical guard into a level return that meets the landing glass tangentially.
function silverGuard(side: number, radius: number, edge: "inner" | "outer") {
  const half = .024, bevel = .009, bottom = -.075, top = 1.025;
  const helixSegments = 68, returnSegments = 20, blendFrom = .95;
  const segments = helixSegments + returnSegments;
  const profile: [number, number][] = [];
  for (const [corner, x, y] of [
    [0,half-bevel,top-bevel], [1,-half+bevel,top-bevel],
    [2,-half+bevel,bottom+bevel], [3,half-bevel,bottom+bevel],
  ]) {
    for (let k = 0; k <= 3; k++) {
      const angle = (corner + k / 3) * Math.PI / 2;
      profile.push([x + bevel * Math.cos(angle), y + bevel * Math.sin(angle)]);
    }
  }
  const count = profile.length;
  const vertices: number[] = [], indices: number[] = [], uv: number[] = [];
  const triangle = (a: number, b: number, c: number) => indices.push(a, side > 0 ? b : c, side > 0 ? c : b);
  const start = stairPoint(side, blendFrom, radius);
  const join = stairLandingJoin(side, edge);
  const begin = new THREE.Vector3(start.x, UPPER * blendFrom, start.z);
  const finish = new THREE.Vector3(join.x, UPPER, join.z);
  const angle = THREE.MathUtils.lerp(STAIR.start, STAIR.end, blendFrom);
  const sweep = STAIR.end - STAIR.start;
  const tangent = new THREE.Vector3(-side * radius * sweep * Math.sin(angle), UPPER, radius * sweep * Math.cos(angle));
  const curve = new THREE.CubicBezierCurve3(
    begin,
    begin.clone().addScaledVector(tangent.normalize(), .23),
    finish.clone().add(new THREE.Vector3(-join.dx * .2, 0, -join.dz * .2)),
    finish,
  );
  function section(index: number) {
    const t = Math.min(index / helixSegments, 1) * blendFrom;
    const u = (index - helixSegments) / returnSegments;
    let x: number, y: number, z: number, nx: number, nz: number;
    if (u > 0) {
      ({ x, y, z } = curve.getPoint(u));
      const direction = curve.getTangent(u);
      const length = Math.hypot(direction.x, direction.z);
      nx = -side * direction.z / length;
      nz = side * direction.x / length;
    } else {
      ({ x, z } = stairPoint(side, t, radius));
      y = UPPER * t;
      const angle = THREE.MathUtils.lerp(STAIR.start, STAIR.end, t);
      nx = side * Math.cos(angle);
      nz = Math.sin(angle);
    }
    const taper = THREE.MathUtils.smoothstep(u, 0, 1);
    for (const [radial, height] of profile) {
      const endHeight = THREE.MathUtils.mapLinear(height, bottom, top, .025, 1.011);
      vertices.push(x + nx * radial, y + THREE.MathUtils.lerp(height, endHeight, taper), z + nz * radial);
      uv.push(index / segments, (height - bottom) / (top - bottom));
    }
  }
  for (let i = 0; i <= segments; i++) {
    section(i);
    if (i === segments) break;
    for (let j = 0; j < count; j++) {
      const a = i * count + j, b = a + count;
      const next = i * count + (j+1)%count;
      triangle(a,b,next+count);
      triangle(a,next+count,next);
    }
  }
  // End caps have separate normals, so their highlights stay crisp.
  for (const end of [0, 1]) {
    const cap = vertices.length / 3;
    section(end * segments);
    for (let j = 1; j < count-1; j++)
      if (end) triangle(cap,cap+j+1,cap+j); else triangle(cap,cap+j,cap+j+1);
  }
  const guard = new THREE.BufferGeometry();
  guard.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  guard.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
  guard.setIndex(indices);
  guard.computeVertexNormals();
  return guard;
}

export function buildStairs({ batch, materials: m }: Kit) {
  // The stairs and the underside of the first-floor walkways share this finish.
  const railing = m.polishedSteel;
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
    for (const edge of ["inner", "outer"] as const) {
      const radius = STAIR[edge] + (edge === "inner" ? .04 : -.04);
      const guard = silverGuard(side, radius, edge);
      batch.add(guard,railing,[0,0,0]);
      guard.dispose();
      const stringer = new THREE.BufferGeometry();
      const positions: number[] = [], uv: number[] = [], indices: number[] = [];
      for (let i = 0; i <= 72; i++) {
        const t = i / 72;
        const p = stairPoint(side,t,radius);
        const y = UPPER * t - .14;
        positions.push(p.x, y + .09, p.z, p.x, Math.max(.012, y - .29), p.z);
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
      stringer.dispose();
    }
  }
}
