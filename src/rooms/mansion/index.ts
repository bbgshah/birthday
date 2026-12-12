import * as THREE from "three";
import { Batch } from "../auditorium/prop";
import { hingedDoor, mansionShell } from "./architecture";
import { dressMansion } from "./furnishings";
import { buildGrounds } from "./grounds";
import { buildKit, finishes, type Block, type Interact, type Seating } from "./kit";
import { CORE, estateFloor, EYE, FRONT, GROUNDS, SUITES, UPPER, within, type Point } from "./layout";
import { buildStairs } from "./stairs";
import { slidingGlassDoor } from "./sliding-door";
import { buildBalcony } from "./balcony";
import { guestDeviceBounds } from "./device-rooms";
import { buildRotunda } from "./rotunda";

export function buildMansion(root: THREE.Group, interact: Interact, sit?: (spot: Seating) => void) {
  const batch = new Batch();
  const blocks: Block[] = guestDeviceBounds().map(b => ({ ...b, bottom: UPPER, top: UPPER + 2.25 }));
  const kit = buildKit(batch, finishes(), blocks);
  const { materials: m } = kit;
  mansionShell(kit);
  buildStairs(kit);
  const exterior = new Batch();
  const outdoorKit = buildKit(exterior, m, blocks);
  buildGrounds(outdoorKit);
  const outside = new THREE.Group();
  outside.name = "Garden";
  root.add(outside);
  exterior.flush(outside, "Garden");
  const furniture = new Batch();
  const animate = dressMansion(root, buildKit(furniture, m, blocks), interact, sit);
  furniture.flush(root, "Mansion furniture");
  const doors = [
    buildBalcony(root, kit, interact),
    slidingGlassDoor(root, kit, interact, FRONT.x, FRONT.z, FRONT.width, "Grand entrance"),
    slidingGlassDoor(root, kit, interact, 18, CORE.z1, 3, "Veranda doors"),
    hingedDoor(root, kit, interact, "z", CORE.x2, 5.5, 2.62, 0, "East garden door"),
    ...SUITES.map(s => hingedDoor(root, kit, interact, s.doorAxis, s.doorAt, s.door, 1.48, UPPER, s.name,
      s.id === "L2" || s.id === "L5" ? -1 : 1)),
  ];
  buildRotunda(kit);
  batch.flush(root, "Mansion architecture");

  return {
    outside,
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
