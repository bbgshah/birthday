import { LIFT } from "./basement";
import * as THREE from "three";
import { Batch, rboxG } from "../auditorium/prop";
import { BALCONY, BALCONY_DOOR, CORE, EYE, FRONT, SUITES, UPPER, type Point } from "./layout";
import type { Interact, Kit } from "./kit";

type Axis = "x" | "z";
type Opening = { center: number; width: number; bottom: number; height: number; glass?: boolean | "frosted"; curtain?: number };

function walls(kit: Kit) {
  const { batch, block, materials: m } = kit;
  const privacyGlass = m.glass.clone();
  privacyGlass.color.setHex(0xc4d5e2);
  privacyGlass.roughness = .49;
  privacyGlass.opacity = .57;
  return (axis: Axis, at: number, from: number, to: number, base: number, height: number, openings: Opening[] = [], exterior = false, glazed: false | "clear" | "frosted" = exterior ? "clear" : false) => {
    const alongX = axis === "x", frame = batch.frame(alongX ? 0 : at, base, alongX ? at : 0, alongX ? 0 : -Math.PI / 2);
    const side = exterior ? m.limestone : m.plaster;
    function strip(start: number, end: number, bottom: number, h: number) {
      if (end <= start || h <= 0) return;
      const w = end - start;
      const center = (start + end) / 2;
      if (!glazed || w < .34 || h < 2.45) {
        frame.add(new THREE.BoxGeometry(w, h, .24), side, [center, bottom + h / 2, 0]);
        return;
      }
      const columns = Math.ceil(w / 1.55);
      const rows = Math.ceil(h / 4.85);
      const material = glazed === "frosted" ? privacyGlass : m.glass;
      for (let col = 0; col < columns; col++) {
        for (let row = 0; row < rows; row++) {
          frame.add(new THREE.PlaneGeometry(w / columns, h / rows), material,
            [start + (col + .5) * w / columns, bottom + (row + .5) * h / rows, 0]);
        }
      }
      for (let col = 0; col <= columns; col++) {
        frame.add(new THREE.BoxGeometry(.065, h, .14), m.steel, [start + col * w / columns, bottom + h / 2, 0]);
      }
      for (let row = 0; row <= rows * 2; row++) {
        frame.add(new THREE.BoxGeometry(w, .10, .15), m.steel, [center, bottom + row * h / (rows * 2), 0]);
      }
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
        frame.add(new THREE.PlaneGeometry(o.width, o.height), o.glass === "frosted" ? privacyGlass : m.glass, [o.center, o.bottom + o.height / 2, 0]);
        for (let ix = 0; ix <= 4; ix += o.curtain ? 4 : 1) {
          frame.add(rboxG(.047, o.height, .09, .012), m.steel, [left + ix * o.width / 4, o.bottom + o.height / 2, 0]);
        }
        for (const y of o.curtain ? [o.bottom, o.bottom + o.height] : [o.bottom, o.bottom + o.height / 2, o.bottom + o.height]) {
          frame.add(rboxG(o.width + .08, .065, .09, .012), m.steel, [o.center, y, 0]);
        }
        if (o.curtain) {
          const cloth = new THREE.MeshPhysicalMaterial({ color: 0xc4c0b8, roughness: .66, sheen: .7, sheenColor: new THREE.Color(0xcdd1d6), side: THREE.DoubleSide });
          const drapeWidth = o.width * .23, drapeHeight = o.height + .15;
          frame.rod([left - .10, o.bottom + drapeHeight, o.curtain * .27], [right + .10, o.bottom + drapeHeight, o.curtain * .27], .025, m.steel);
          for (const sign of [-1, 1]) {
            const panel = new THREE.PlaneGeometry(drapeWidth, drapeHeight, 34, 10);
            const vertices = panel.getAttribute("position");
            for (let i = 0; i < vertices.count; i++) {
              const u = vertices.getX(i) / drapeWidth + .5;
              const y = vertices.getY(i);
              vertices.setZ(i, .075 * Math.sin(u * Math.PI * 12) * (1 + .2 * (1 - y / drapeHeight)));
            }
            panel.computeVertexNormals();
            const edge = o.center + sign * (o.width - drapeWidth) / 2;
            frame.add(panel, cloth, [edge, o.bottom + drapeHeight / 2, o.curtain * .27]);
            frame.rod([edge - drapeWidth * .45, o.bottom + drapeHeight, o.curtain * .33],
              [edge + drapeWidth * .45, o.bottom + drapeHeight, o.curtain * .33], .016, m.steel);
          }
        } else {
          frame.add(rboxG(o.width + .34, .12, .57, .028), m.stone, [o.center, o.bottom - .07, 0]);
        }
      }
      const jambHeight = o.height - .076;
      for (const x of [left, right]) frame.add(rboxG(.14, jambHeight, .35, .035), m.trim, [x, o.bottom + jambHeight / 2, 0]);
      frame.add(rboxG(o.width + .24, .15, .35, .035), m.trim, [o.center, o.bottom + o.height, 0]);
      cursor = right;
    }
    strip(cursor, to, 0, height);
    collision(cursor, to);
  };
}

export function mansionShell(kit: Kit) {
  const { box, materials: m, column } = kit;
  const wall = walls(kit);
  const tall = (center: number, width: number): Opening => ({ center, width, bottom: .38, height: 6.8, glass: true });
  const windowAt = (center: number): Opening => ({ center, width: 3.15, bottom: .26, height: 3.45, glass: true });
  const aperture = (center: number, width: number): Opening => ({ center, width, bottom: 0, height: 2.8 });
  const floor = (x1: number, x2: number, z1: number, z2: number) => {
    const x = (x1 + x2) / 2, z = (z1 + z2) / 2;
    const slab = new THREE.BoxGeometry(x2 - x1, .22, z2 - z1);
    const position = slab.getAttribute("position"), normal = slab.getAttribute("normal"), uv = slab.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) {
      if (normal.getY(i) !== 0) uv.setXY(i, (x + position.getX(i) - CORE.x1) / 28, (CORE.z2 - z - position.getZ(i)) / 30);
    }
    kit.batch.add(slab, m.marble, [x, -.11, z]);
  };
  floor(CORE.x1, LIFT.x1, CORE.z1, CORE.z2);
  floor(LIFT.x2, CORE.x2, CORE.z1, CORE.z2);
  floor(LIFT.x1, LIFT.x2, CORE.z1, LIFT.z1);
  floor(LIFT.x1, LIFT.x2, LIFT.z2, CORE.z2);
  wall("x", CORE.z2, 4, BALCONY.x1, 0, 8.7, [tall(9, 3.5)], true);
  wall("x", CORE.z2, BALCONY.x2, 32, 0, 8.7, [tall(27, 3.5)], true);
  wall("x", CORE.z2, BALCONY.x1, BALCONY.x2, 0, UPPER, [aperture(FRONT.x, FRONT.width)], true);
  box(BALCONY.x2 - BALCONY.x1, .22, .25, [FRONT.x, UPPER + BALCONY_DOOR.height + .11, CORE.z2], m.limestone);
  wall("x", CORE.z1, 4, 25.2, 0, 8.7, [tall(8, 3.2), tall(14, 3.4), aperture(18, 3), tall(22, 3.4)], true);
  wall("x", CORE.z1, 25.2, 32, 0, UPPER, [{ ...windowAt(28.6), glass: "frosted" }], true, "frosted");
  wall("x", CORE.z1, 25.2, 32, UPPER, 4.5, [windowAt(28.6)], true);
  for (const x of [CORE.x1, CORE.x2]) {
    const rear = x === CORE.x2 ? "frosted" : "clear";
    wall("z", x, -10, -3, 0, UPPER, [{ ...windowAt(-6), glass: rear === "frosted" ? "frosted" : true }], true, rear);
    wall("z", x, -3, 20, 0, UPPER, [windowAt(.62), aperture(5.5, 2.62), windowAt(14.5)], true);
    wall("z", x, -10, 20, UPPER, 4.5, [-5.7, 13.0].map(center => ({
      center, width: center < 0 ? 6.8 : 10.6, bottom: .055, height: 4.05, glass: true, curtain: x === CORE.x1 ? -1 : 1,
    })), true);
  }
  box(LIFT.opening + .8, .22, -1 - LIFT.z2, [LIFT.center, UPPER - .11, (LIFT.z2 - 1) / 2], m.marble);
  box(28, .2, 30, [18, 8.7, 5], m.plaster);
  // Ground floor rooms open from the foyer and connect to the rear salon.
  for (const x of [10.8, 25.2]) {
    wall("z", x, -10, -3, 0, UPPER, [], false, x < 18 ? "clear" : "frosted");
    wall("z", x, -3, 19.85, 0, UPPER, [aperture(1.2, 2.2), aperture(9.6, 2.0), aperture(16.6, 2.1)], false, "clear");
  }
  for (const [left, right] of [[4.15, 10.8], [25.2, 31.85]]) {
    wall("x", 11.7, left, right, 0, UPPER, [aperture((left + right) / 2, 1.6)], false, "clear");
    wall("x", -3, left, right, 0, UPPER, [aperture((left + right) / 2, 1.65)], false, left > 18 ? "frosted" : "clear");
  }

  for (const b of SUITES) {
    box(b.x2 - b.x1, .25, b.z2 - b.z1, [(b.x1 + b.x2) / 2, UPPER - .125, (b.z1 + b.z2) / 2], m.marble);
  }
  for (const b of SUITES) {
    const rear = b.z1 < 0;
    wall("x", b.doorAt, b.x1, b.x2, UPPER, 4.5, [aperture(b.door, 1.48)], false, "frosted");
    wall("z", b.x1 === CORE.x1 ? b.x2 : b.x1, b.z1, b.z2, UPPER, 4.5, [], false, "frosted");
    if (!rear) wall("x", b.z2, b.x1, b.x2, UPPER, 4.5, [], false, "frosted");
  }
  for (const x of [7, 10.3, 25.7, 29]) column(x, 20.18, 0, 8.1);
  for (const x of [15.3, 20.7]) {
    column(x, 21.4, 0, 3.85, .33);
    column(x, -10.9, 0, 4.1, .28);
  }
  box(29, .31, 31.2, [18, 8.94, 5], m.steel);
  box(28.4, .14, 30.6, [18, 9.16, 5], m.stone);
  box(12.8, .44, 29.8, [18, 9.43, 5], m.steel);
}

export function hingedDoor(parent: THREE.Group, kit: Kit, interact: Interact, axis: Axis, at: number,
  center: number, width: number, floor: number, label: string, sign = 1, frosted = floor > 0) {
  const { block, materials: m } = kit;
  const alongX = axis === "x";
  const x = alongX ? center : at, z = alongX ? at : center;
  const pivot = new THREE.Group();
  pivot.position.set(alongX ? x - width / 2 : x, floor, alongX ? z : z - width / 2);
  const base = alongX ? 0 : -Math.PI / 2;
  pivot.rotation.y = base;
  parent.add(pivot);
  const door = new Batch();
  const pane = frosted ? m.glass.clone() : m.glass;
  if (frosted) {
    pane.roughness = .46;
    pane.opacity = .57;
  }
  door.add(new THREE.PlaneGeometry(width - .105, 2.62), pane, [width / 2, 1.37, 0]);
  for (const x of [.04, width - .04]) door.add(rboxG(.065, 2.72, .105, .012), m.steel, [x, 1.39, 0]);
  for (const y of [.06, 2.72]) door.add(rboxG(width - .03, .07, .105, .012), m.steel, [width / 2, y, 0]);
  for (const face of [-1, 1]) {
    door.rod([width - .19, 1.02, face * .09], [width - .19, 1.40, face * .09], .023, m.brass, 10);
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
