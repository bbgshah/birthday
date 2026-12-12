import type * as THREE from "three";
import { Batch } from "../auditorium/prop";
import { hingedDoor, mansionShell } from "./architecture";
import { dressMansion } from "./furnishings";
import { buildGrounds } from "./grounds";
import { buildKit, finishes, type Block, type Interact, type Seating } from "./kit";
import { CORE, estateFloor, EYE, FRONT, GROUNDS, SUITES, UPPER, within, type Point } from "./layout";
import { buildStairs } from "./stairs";
import { buildBalcony } from "./balcony";
import { buildRotunda } from "./rotunda";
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
    buildBalcony(root, kit, interact),
    hingedDoor(root, kit, interact, "x", FRONT.z, FRONT.x, FRONT.width, 0, "Grand entrance", -1),
    hingedDoor(root, kit, interact, "x", CORE.z1, 18, 3, 0, "Veranda doors"),
    hingedDoor(root, kit, interact, "z", CORE.x2, 5.5, 2.62, 0, "East garden door"),
    ...SUITES.map(s => hingedDoor(root, kit, interact, s.doorAxis, s.doorAt, s.door, 1.48, UPPER, s.name,
      s.id === "L2" || s.id === "L5" ? -1 : 1)),
  ];
  buildRotunda(kit);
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
