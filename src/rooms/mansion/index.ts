import { buildKitchen } from "./rooms/kitchen";
import { buildBathroom } from "./rooms/bathroom";
import { buildBilliards } from "./rooms/billiards";
import { buildTableTennis } from "./rooms/table-tennis";
import * as THREE from "three";
import { Batch } from "../auditorium/prop";
import { hingedDoor, mansionShell } from "./architecture";
import { dressMansion } from "./furnishings";
import { buildGardenDetails } from "./garden-details";
import { buildGrounds } from "./grounds";
import { buildKit, finishes, type Block, type Interact, type Seating } from "./kit";
import { CORE, estateFloor, EYE, FRONT, GROUNDS, ROOF, ROOF_Y, SUITES, UPPER, within, type Point } from "./layout";
import { buildStairs } from "./stairs";
import { slidingGlassDoor } from "./sliding-door";
import { buildBalcony } from "./balcony";
import { guestDeviceBounds } from "./device-rooms";
import { suiteCurtains } from "./curtains";

import { buildEstateDetails } from "./detailing";
import { buildRoof } from "./roof";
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
  const updateGarden = buildGardenDetails(outside, outdoorKit);

  const furniture = new Batch();
  const interiors = buildKit(furniture, m, blocks);
  const { animate } = dressMansion(root, interiors, interact, sit);
  buildKitchen(interiors);
  buildBathroom(root, interiors, interact);
  const billiards = buildBilliards(root, interiors, interact);
  const tableTennis = buildTableTennis(root, interiors, interact);
  furniture.flush(root, "Mansion furniture", 14);
  const doors = [
    buildBalcony(root, kit, interact),
    slidingGlassDoor(root, kit, interact, FRONT.x, FRONT.z, FRONT.width, "Grand entrance"),
    slidingGlassDoor(root, kit, interact, 14, CORE.z1, 2.6, "Veranda doors"),
    hingedDoor(root, kit, interact, "z", CORE.x2, 5.5, 2.62, 0, "East garden door"),
    hingedDoor(root, kit, interact, "z", 10.8, 1.2, 2.2, 0, "Billiards door"),
    hingedDoor(root, kit, interact, "x", -3, 28.525, 1.65, 0, "Bathroom door", -1, true),
    ...SUITES.map(s => hingedDoor(root, kit, interact, s.doorAxis, s.doorAt, s.door, 1.48, UPPER, s.name,
      s.z1 < 0 ? 1 : -1)),
  ];
  buildRotunda(kit);
  buildRoof(root, kit);
  const curtains = SUITES.map(suite => suiteCurtains(root, m, interact, suite));
  buildEstateDetails(kit, outdoorKit, root);
  exterior.flush(outside, "Garden", 18);
  batch.flush(root, "Mansion architecture", 14);

  return {
    materials: m,
    bakeOccluders: blocks,
    updateGarden,
    step(p: Point, dt: number) {
      for (const update of doors) update(p, dt);
      for (const update of curtains) update(dt);
      animate(dt);
      billiards(dt);
      tableTennis(dt);
    },
    walkable(x: number, z: number, from: Point, margin: number) {
      if (!within(GROUNDS, x, z, margin)) return false;
      const floor = from.y - EYE;
      if (floor >= ROOF_Y - .3 && !within(ROOF, x, z, margin + .15)) return false;
      const next = estateFloor(x, z, floor);
      if (Math.abs(next - floor) > .52) return false;
      return !blocks.some(b => floor + .34 >= b.bottom && floor + .06 < b.top &&
        within(b, x, z, -margin) && !b.open?.());
    },
  };
}
