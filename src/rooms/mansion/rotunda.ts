import * as THREE from "three";
import { LIFT_WALK, ROTUNDA, STAIR, UPPER, frontEdge, rearEdge, stairLanding } from "./layout";
import { rboxG } from "../auditorium/prop";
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
    line(points, UPPER + 1.04, .048, m.steel);
    line(points, UPPER + .11, .028, m.steel);
    for (let i = 1; i < points.length; i++) {
      const [a, z] = points[i - 1], [b, w] = points[i];
      const length = Math.hypot(b - a, w - z), count = Math.ceil(length / .7);
      for (let j = 0; j < count; j++) {
        const t = (j + .5) / count;
        batch.add(rboxG(.035, 1.02, .035, .009), m.steel, [a + (b - a) * t, UPPER + .52, z + (w - z) * t]);
      }
      const pane = new THREE.PlaneGeometry(length - .004, .88);
      batch.add(pane, m.glass, [(a + b) / 2, UPPER + .57, (z + w) / 2], [0, -Math.atan2(w - z, b - a), 0]);
    }
  }

  floor([[left, back], [right, back], ...rim(right, left, rearEdge)]);
  floor([...rim(left, right, frontEdge), [right, 19], [left, 19]]);
  for (const [a, b] of [[11.5, left], [right, 24.5]]) {
    box(b - a, .2, 20, [(a + b) / 2, UPPER - .1, 9], m.marble);
  }
  for (const [a, b] of [[4, 11.5], [24.5, 32]]) {
    box(b - a, .2, 6.35, [(a + b) / 2, UPPER - .1, 2.175], m.marble);
  }
  const { x1, x2, z1 } = LIFT_WALK;
  floor([[x1, z1], [x2, z1], ...rim(x2, x1, () => back)]);
  floor([...rim(x1, x2, rearEdge), ...rim(x2, x1, frontEdge)]);
  for (const x of [x1, x2]) rail([[x, rearEdge(x)], [x, frontEdge(x)]]);
  const west = stairLanding(-1), east = stairLanding(1);
  for (const { left: a, right: b } of [west, east]) {
    floor([...rim(a.x, b.x, rearEdge, 12), [b.x, b.z], [a.x, a.z]]);
    rail([[a.x, rearEdge(a.x)], [a.x, a.z]]);
    rail([[b.x, rearEdge(b.x)], [b.x, b.z]]);
  }
  for (const [a, b] of [[left, west.left.x], [west.right.x, x1], [x2, east.left.x], [east.right.x, right]]) {
    rail(rim(a, b, rearEdge, Math.ceil((b - a) * 2)));
  }
  rail(rim(left, x1, frontEdge));
  rail(rim(x2, right, frontEdge));
  for (const x of [left, right]) rail([[x, rearEdge(x)], [x, frontEdge(x)]]);

  // Concentric stone and bronze inlays ground the stairs and echo the glass gallery.
  for (const [radius, width] of [[2.26, .017], [2.6, .048], [2.74, .022]]) {
    batch.add(new THREE.RingGeometry(radius - width, radius + width, 96), m.brass,
      [STAIR.x, .012, STAIR.z], [-Math.PI / 2, 0, 0]);
  }
  for (const [r, y] of [[2.8, 8.58], [3.35, 8.52], [3.85, 8.61]]) {
    batch.add(new THREE.TorusGeometry(r, .063, 10, 96), m.trim, [STAIR.x, y, STAIR.z], [-Math.PI / 2, 0, 0]);
  }
}
