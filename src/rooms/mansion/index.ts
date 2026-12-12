import * as THREE from "three";
import { Batch, rboxG } from "../auditorium/prop";
import { hingedDoor, mansionShell } from "./architecture";
import { dressMansion } from "./furnishings";
import { buildGrounds } from "./grounds";
import { buildKit, finishes, type Block, type Interact, type Seating } from "./kit";
import { CORE, estateFloor, EYE, FRONT, GROUNDS, STAIR, stairPoint, SUITES, UPPER, within, type Point } from "./layout";
import { buildStairs } from "./stairs";
import { buildPavilion } from "./pavilion";

export function buildMansion(root: THREE.Group, interact: Interact, sit?: (spot: Seating) => void) {
  const batch = new Batch();
  const blocks: Block[] = [];
  const kit = buildKit(batch, finishes(), blocks);
  const { materials: m } = kit;
  mansionShell(kit);
  buildStairs(kit);
  const exterior = new Batch();
  const outdoorKit = buildKit(exterior, m, blocks);
  buildPavilion(outdoorKit);
  buildGrounds(outdoorKit);
  exterior.flush(root, "Garden and cinema exterior");
  const furniture = new Batch();
  const animate = dressMansion(root, buildKit(furniture, m, blocks), interact, sit);
  furniture.flush(root, "Mansion furniture");
  const doors = [
    hingedDoor(root, kit, interact, "x", FRONT.z, FRONT.x, FRONT.width, 0, "Grand entrance", -1),
    hingedDoor(root, kit, interact, "x", CORE.z1, 18, 3, 0, "Veranda doors"),
    hingedDoor(root, kit, interact, "z", CORE.x2, 5.5, 2.62, 0, "East garden door"),
    ...SUITES.map(s => hingedDoor(root, kit, interact, s.doorAxis, s.doorAt, s.door, 1.48, UPPER, s.name,
      s.id === "L2" || s.id === "L5" ? -1 : 1)),
  ];
  const rail = (x1: number, z1: number, x2: number, z2: number) => {
    const length = Math.hypot(x2 - x1, z2 - z1);
    batch.rod([x1, UPPER + 1.04, z1], [x2, UPPER + 1.04, z2], .055, m.walnut, 12);
    batch.rod([x1, UPPER + .18, z1], [x2, UPPER + .18, z2], .025, m.brass, 8);
    const n = Math.ceil(length / .25);
    for (let i = 0; i <= n; i++) {
      const x = x1 + (x2 - x1) * i / n, z = z1 + (z2 - z1) * i / n;
      batch.add(rboxG(.03, .99, .03, .012), m.iron, [x, UPPER + .53, z], [0, Math.PI / 4, 0]);
    }
  };
  rail(14, 5.35, 14, 17);
  rail(22, 5.35, 22, 17);
  rail(14, 17, 22, 17);
  for (const side of [-1, 1]) {
    const inner = stairPoint(side, 1, STAIR.inner), outer = stairPoint(side, 1, STAIR.outer);
    const edge = side < 0 ? 14 : 22;
    const gapNear = Math.min(inner.x, outer.x) - .24;
    const gapFar = Math.max(inner.x, outer.x) + .24;
    rail(side < 0 ? edge : 18, 5.35, gapNear, 5.35);
    rail(gapFar, 5.35, side < 0 ? 18 : edge, 5.35);
  }
  batch.flush(root, "Mansion architecture");

  return {
    step(p: Point, dt: number) {
      for (const update of doors) update(p, dt);
      animate(dt);
    },
    walkable(x: number, z: number, from: Point, margin: number) {
      if (!within(GROUNDS, x, z, margin)) return false;
      const floor = from.y - EYE;
      const next = estateFloor(x, z, floor);
      if (Math.abs(next - floor) > .52) return false;
      return !blocks.some(b => floor + .34 >= b.bottom && floor + .06 < b.top &&
        within(b, x, z, -margin) && !b.open?.());
    },
  };
}
