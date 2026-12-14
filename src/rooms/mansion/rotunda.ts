import * as THREE from "three";
import { LIFT_WALK, ROTUNDA, STAIR, UPPER, frontEdge, rearEdge, REAR_POINTS, stairLandingJoin } from "./layout";
import type { Kit } from "./kit";

type PlanPoint = [number, number];
const rim = (from: number, to: number, edge: (x: number) => number, steps = 24): PlanPoint[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const x = from + (to - from) * i / steps;
    return [x, edge(x)];
  });

export function buildRotunda({ batch, box, materials: m }: Kit) {
  const { left, right, back } = ROTUNDA;
  function floor(points: PlanPoint[]) {
    const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const slab = new THREE.ExtrudeGeometry(shape, { depth: .2, bevelEnabled: false });
    slab.rotateX(-Math.PI / 2);
    const surface = slab.getAttribute("uv") as THREE.BufferAttribute;
    for (let i = 0; i < surface.count; i++) surface.setXY(i, surface.getX(i) / 22, surface.getY(i) / 22);
    batch.add(slab, m.marble, [0, UPPER - .2, 0]);
    const soffit = new THREE.ShapeGeometry(new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z))));
    batch.add(soffit, m.polishedSteel, [0, UPPER - .201, 0], [Math.PI / 2, 0, 0]);
    soffit.dispose();
  }
  function line(points: PlanPoint[], y: number, radius: number, material: THREE.Material) {
    const path = new THREE.CurvePath<THREE.Vector3>();
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1], [bx, bz] = points[i];
      path.add(new THREE.LineCurve3(new THREE.Vector3(ax, y, az), new THREE.Vector3(bx, y, bz)));
    }
    batch.add(new THREE.TubeGeometry(path, Math.max(12, points.length * 3), radius, 10, false), material, [0, 0, 0]);
  }
  function rail(points: PlanPoint[]) {
    // Frameless glass balustrade: a slim steel cap and base channel, no posts.
    line(points, UPPER + 1.0, .011, m.steel);
    line(points, UPPER + .045, .017, m.steel);
    for (let i = 1; i < points.length; i++) {
      const [a, z] = points[i - 1], [b, w] = points[i];
      const length = Math.hypot(b - a, w - z);
      const pane = new THREE.PlaneGeometry(length - .004, .94);
      batch.add(pane, m.visionGlass, [(a + b) / 2, UPPER + .52, (z + w) / 2], [0, -Math.atan2(w - z, b - a), 0]);
    }
  }

  const [, inner, outer, side] = REAR_POINTS;
  const at = ([d, z]: PlanPoint, sign: number): PlanPoint => [STAIR.x + sign * d, z];
  floor([[left, back], [right, back], at(side, 1), at(outer, 1), at(inner, 1), at(inner, -1), at(outer, -1), at(side, -1)]);
  floor([...rim(left, right, frontEdge), [right, 19], [left, 19]]);
  for (const [a, b] of [[11.5, left], [right, 24.5]]) {
    box(b - a, .2, 20, [(a + b) / 2, UPPER - .1, 9], m.marble);
    box(b - a, .014, 20, [(a + b) / 2, UPPER - .207, 9], m.polishedSteel);
  }
  for (const [a, b] of [[4, 11.5], [24.5, 32]]) {
    box(b - a, .2, 6.35, [(a + b) / 2, UPPER - .1, 2.175], m.marble);
    box(b - a, .014, 6.35, [(a + b) / 2, UPPER - .207, 2.175], m.polishedSteel);
  }
  const { x1, x2, z1 } = LIFT_WALK;
  floor([[x1, z1], [x2, z1], ...rim(x2, x1, () => back)]);
  rail(rim(x1, x2, frontEdge, 4));
  const leftJoin = stairLandingJoin(-1, "inner"), rightJoin = stairLandingJoin(1, "inner");
  rail([[leftJoin.x, leftJoin.z], [rightJoin.x, rightJoin.z]]);
  for (const sign of [-1, 1]) {
    const join = stairLandingJoin(sign, "outer");
    rail([[join.x, join.z], at(side, sign)]);
  }
  rail(rim(left, x1, frontEdge));
  rail(rim(x2, right, frontEdge));
  for (const x of [left, right]) rail([[x, rearEdge(x)], [x, frontEdge(x)]]);

  // Concentric stone and bronze inlays ground the stairs and echo the glass gallery.
  for (const [radius, width] of [[2.26, .017], [2.6, .048], [2.74, .022]]) {
    batch.add(new THREE.RingGeometry(radius - width, radius + width, 96), m.brass,
      [STAIR.x, .012, STAIR.z], [-Math.PI / 2, 0, 0]);
  }
}
