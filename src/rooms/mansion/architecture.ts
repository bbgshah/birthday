import * as THREE from "three";
import { Batch, rboxG } from "../auditorium/prop";
import { CORE, EYE, FRONT, GALLERY, SUITES, UPPER, type Point } from "./layout";
import type { Interact, Kit } from "./kit";

type Axis = "x" | "z";
type Opening = { center: number; width: number; bottom: number; height: number; glass?: boolean };

export function walls(kit: Kit) {
  const { batch, block, materials: m } = kit;
  return (axis: Axis, at: number, from: number, to: number, base: number, height: number, openings: Opening[] = [], exterior = false) => {
    const alongX = axis === "x", frame = batch.frame(alongX ? 0 : at, base, alongX ? at : 0, alongX ? 0 : -Math.PI / 2);
    const side = exterior ? m.limestone : m.plaster;
    function strip(start: number, end: number, bottom: number, h: number) {
      if (end <= start || h <= 0) return;
      frame.add(new THREE.BoxGeometry(end - start, h, .24), side, [(start + end) / 2, bottom + h / 2, 0]);
    }
    function collision(start: number, end: number) {
      if (end <= start) return;
      const center = (start + end) / 2;
      block(alongX ? center : at, alongX ? at : center, alongX ? end - start : .24,
        alongX ? .24 : end - start, base, base + height);
      for (const [y, h, depth] of [[.105, .18, .31], [height - .13, .17, .34], [height - .24, .064, .29]]) {
        frame.add(rboxG(end - start, h, depth, .023), m.trim, [center, y, 0]);
      }
    }
    let cursor = from;
    for (const o of [...openings].sort((a, b) => a.center - b.center)) {
      const left = o.center - o.width / 2, right = o.center + o.width / 2;
      strip(cursor, left, 0, height);
      collision(cursor, left);
      strip(left, right, 0, o.bottom);
      strip(left, right, o.bottom + o.height, height - o.bottom - o.height);
      if (o.glass) {
        collision(left, right);
        frame.add(new THREE.PlaneGeometry(o.width, o.height), m.glass, [o.center, o.bottom + o.height / 2, 0]);
        for (let ix = 0; ix <= 4; ix++) {
          frame.add(rboxG(.047, o.height, .09, .012), m.iron, [left + ix * o.width / 4, o.bottom + o.height / 2, 0]);
        }
        for (const y of [o.bottom, o.bottom + o.height / 2, o.bottom + o.height]) {
          frame.add(rboxG(o.width + .08, .065, .09, .012), m.iron, [o.center, y, 0]);
        }
        frame.add(rboxG(o.width + .34, .12, .57, .028), m.stone, [o.center, o.bottom - .07, 0]);
      }
      for (const x of [left, right]) frame.add(rboxG(.14, o.height, .35, .035), m.trim, [x, o.bottom + o.height / 2, 0]);
      frame.add(rboxG(o.width + .24, .15, .35, .035), m.trim, [o.center, o.bottom + o.height, 0]);
      cursor = right;
    }
    strip(cursor, to, 0, height);
    collision(cursor, to);
  };
}

export function mansionShell(kit: Kit) {
  const { batch, box, materials: m, column } = kit;
  const wall = walls(kit);
  const tall = (center: number, width: number): Opening => ({ center, width, bottom: .38, height: 6.8, glass: true });
  const windowAt = (center: number): Opening => ({ center, width: 2.1, bottom: .68, height: 2.45, glass: true });
  const aperture = (center: number, width: number): Opening => ({ center, width, bottom: 0, height: 2.8 });
  box(28, .22, 30, [18, -.11, 5], m.marble);
  wall("x", CORE.z2, 4, 32, 0, 8.7, [tall(9, 3.5), aperture(FRONT.x, FRONT.width), tall(27, 3.5)], true);
  wall("x", CORE.z1, 4, 32, 0, 8.7, [tall(8, 3.2), tall(14, 3.4), aperture(18, 3), tall(22, 3.4), tall(28, 3.2)], true);
  for (const x of [CORE.x1, CORE.x2]) {
    wall("z", x, -10, 20, 0, 4.2, [windowAt(-6), aperture(5.5, 2.62), windowAt(13.5)], true);
    wall("z", x, -10, 20, UPPER, 4.5, [-6, 1, 10, 16].map(windowAt), true);
  }
  box(28, .2, 30, [18, 8.7, 5], m.plaster);
  // Ground floor rooms open from the foyer and connect to the rear salon.
  for (const x of [10.8, 25.2]) wall("z", x, -5, 19.85, 0, UPPER, [aperture(1.2, 2.2), aperture(9.6, 2.0), aperture(16.6, 2.1)]);
  for (const [left, right] of [[4.15, 10.8], [25.2, 31.85]]) {
    wall("x", 11.7, left, right, 0, UPPER, [aperture((left + right) / 2, 1.6)]);
    wall("x", -3, left, right, 0, UPPER, [aperture((left + right) / 2, 1.65)]);
  }

  for (const b of [...GALLERY, ...SUITES]) {
    box(b.x2 - b.x1, .25, b.z2 - b.z1, [(b.x1 + b.x2) / 2, UPPER - .125, (b.z1 + b.z2) / 2], m.marble);
  }
  for (const b of SUITES) {
    if (b.doorAxis === "x") {
      wall("x", b.z2, b.x1, b.x2, UPPER, 4.5, [aperture(b.door, 1.48)]);
      wall("z", b.x1 === CORE.x1 ? b.x2 : b.x1, b.z1, b.z2, UPPER, 4.5);
    } else {
      wall("z", b.doorAt, b.z1, b.z2, UPPER, 4.5, [aperture(b.door, 1.48)]);
      wall("x", b.z1, b.x1, b.x2, UPPER, 4.5);
      wall("x", b.z2, b.x1, b.x2, UPPER, 4.5);
    }
  }
  for (const x of [7, 10.3, 25.7, 29]) column(x, 20.18, 0, 8.1);
  for (const x of [15.3, 20.7]) {
    column(x, 21.4, 0, 5.35, .33);
    column(x, -10.9, 0, 4.1, .28);
  }
  box(7.1, .25, 3.2, [18, 5.34, 20.8], m.stone);
  box(7.45, .22, 3.55, [18, 5.56, 20.8], m.trim);

  // Curved portico header, shaped slate roof and moulded eaves.
  const arch: THREE.Vector3[] = [];
  for (let i = 0; i <= 32; i++) {
    const a = Math.PI * i / 32;
    arch.push(new THREE.Vector3(18 + 2.68 * Math.cos(a), 4.1 + 2.68 * Math.sin(a), 21.48));
  }
  batch.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arch), 40, .19, 10, false), m.trim, [0, 0, 0]);
  const roof = (x: number, z: number, w: number, d: number, y: number, rise: number) => {
    const a = w / 2, b = d / 2, ridge = b * .58;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([
      -a, 0, -b, a, 0, -b, a, 0, b, -a, 0, b, 0, rise, -ridge, 0, rise, ridge,
    ], 3));
    g.setIndex([0, 4, 1, 1, 4, 5, 1, 5, 2, 2, 5, 3, 3, 5, 4, 3, 4, 0]);
    const facets = g.toNonIndexed();
    facets.computeVertexNormals();
    batch.add(facets, m.slate, [x, y, z]);
    box(w + .1, .18, d + .12, [x, y - .06, z], m.trim);
    for (const sign of [-1, 1]) {
      for (let row = 1; row <= 8; row++) {
        const t = row / 9;
        batch.rod([x + sign * a * (1 - t), y + rise * t, z - (b + (ridge - b) * t)],
          [x + sign * a * (1 - t), y + rise * t, z + b + (ridge - b) * t], .025, m.iron);
      }
    }
  };
  roof(9.5, 5, 11.8, 31.5, 8.8, 2.4);
  roof(26.5, 5, 11.8, 31.5, 8.8, 2.4);
  roof(18, 5, 8, 31.5, 8.8, 3.4);
}

export function hingedDoor(parent: THREE.Group, kit: Kit, interact: Interact, axis: Axis, at: number,
  center: number, width: number, floor: number, label: string, sign = 1) {
  const { block, materials: m } = kit;
  const alongX = axis === "x";
  const x = alongX ? center : at, z = alongX ? at : center;
  const pivot = new THREE.Group();
  pivot.position.set(alongX ? x - width / 2 : x, floor, alongX ? z : z - width / 2);
  const base = alongX ? 0 : -Math.PI / 2;
  pivot.rotation.y = base;
  parent.add(pivot);
  const door = new Batch();
  door.add(rboxG(width - .06, 2.72, .105, .032), m.walnut, [width / 2, 1.39, 0]);
  for (const face of [-1, 1]) {
    for (const y of [.68, 1.92]) {
      door.add(rboxG(width - .24, .86, .047, .023), m.walnut, [width / 2, y, face * .065]);
    }
    door.rod([width - .33, 1.06, face * .09], [width - .15, 1.06, face * .09], .024, m.brass, 10);
  }
  door.flush(pivot, label);
  let angle = 0, open = false;
  block(x, z, alongX ? width : .14, alongX ? .14 : width, floor, floor + 2.7, () => angle > 1.42);
  interact(alongX ? [width, 2.35, .4] : [.4, 2.35, width], { x, y: floor + 1.15, z }, label, 3,
    p => Math.abs(p.y - floor - EYE) < .48, () => { open = !open; });
  return (p: Point, dt: number) => {
    const crossing = Math.abs(p.x - x) < (alongX ? width / 2 : .65) &&
      Math.abs(p.z - z) < (alongX ? .65 : width / 2) &&
      Math.abs(p.y - floor - EYE) < .5;
    const target = open || (crossing && angle > 1.42) ? 1.65 : 0;
    angle = THREE.MathUtils.damp(angle, target, 9, dt);
    pivot.rotation.y = base + angle * sign;
  };
}
