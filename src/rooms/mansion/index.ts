import {buildKitchenControls} from "./rooms/kitchen-controls.ts";
import {estateStandingClear} from "../resume-position.ts";
import { buildKitchen } from "./rooms/kitchen";
import { buildBathroom } from "./rooms/bathroom";
import { buildBilliards } from "./rooms/billiards";
import { buildTableTennis } from "./rooms/table-tennis";
import * as THREE from "three";
import {mountCityExterior} from "../../nyc/estate-exterior.ts";
import { Batch } from "../auditorium/prop";
import { createCollisionGrid } from "../collision-grid";
import { hingedDoor, mansionShell } from "./architecture";
import { dressMansion } from "./furnishings";
import { buildKit, finishes, type Block, type Interact, type Seating } from "./kit";
import { CORE, EYE, FRONT, SUITES, UPPER, type Point } from "./layout";
import { buildStairs } from "./stairs";
import { slidingGlassDoor } from "./sliding-door";
import { buildBalcony } from "./balcony";
import { guestDeviceBounds } from "./device-rooms";
import { suiteCurtains } from "./curtains";

import { buildEstateDetails } from "./detailing";
import { buildRotunda } from "./rotunda";

export function buildMansion(root: THREE.Group, interact: Interact, sit?: (spot: Seating) => void) {
  const batch = new Batch();
  const blocks: Block[] = guestDeviceBounds().map(b => ({ ...b, bottom: UPPER, top: UPPER + 2.25 }));
  const kit = buildKit(batch, finishes(), blocks);
  const { materials: m } = kit;
  mansionShell(kit);
  buildStairs(kit);
  const cityExterior=mountCityExterior(root,interact);

  const furniture = new Batch();
  const interiors = buildKit(furniture, m, blocks);
  const { animate } = dressMansion(root, interiors, interact, sit);
  buildKitchen(interiors);
  const kitchenControls=buildKitchenControls(root,interact);
  buildBathroom(root, interiors, interact);
  const billiards = buildBilliards(root, interiors, interact);
  const tableTennis = buildTableTennis(root, interiors, interact);
  furniture.flush(root, "Mansion furniture", 14);
  const doors = [
    buildBalcony(root, kit, interact),
    slidingGlassDoor(root, kit, interact, FRONT.x, FRONT.z, FRONT.width, "Grand entrance"),
    slidingGlassDoor(root, kit, interact, 14, CORE.z1, 2.6, "Veranda doors"),
    hingedDoor(root, kit, interact, "z", CORE.x2, 5.5, 2.62, 0, "East exterior door", 1, false, true),
    hingedDoor(root, kit, interact, "z", 10.8, 1.2, 2.2, 0, "Billiards door"),
    hingedDoor(root, kit, interact, "x", -3, 28.6, 1.65, 0, "Bathroom door", -1, true),
    ...SUITES.map(s => hingedDoor(root, kit, interact, s.doorAxis, s.doorAt, s.door, 1.48, UPPER, s.name,
      s.z1 < 0 ? 1 : -1)),
    hingedDoor(root, kit, interact, "z", CORE.x1, 5.5, 2.62, 0, "West exterior door", -1, false, true),
    hingedDoor(root, kit, interact, "x", -3, 7.4, 1.65, 0, "Kitchen door"),
    ...[7.4,28.6].map(x=>hingedDoor(root,kit,interact,"x",11.7,x,1.6,0,x<18?"West lounge":"East lounge")),
    ...[10.8,25.2].flatMap(x=>[1.2,9.6,16.6].flatMap((z,i)=>
      x===10.8 && i===0 ? [] : [hingedDoor(root,kit,interact,"z",x,z,[2.2,2,2.1][i],0,
        (x<18?"West ":"East ")+(i===2?"lounge doors":"games doors"),x<18?1:-1)])),
  ];
  buildRotunda(kit);
  const curtains = SUITES.map(suite => suiteCurtains(root, m, interact, suite));
  buildEstateDetails(kit, root);
  batch.flush(root, "Mansion architecture", 14);
  const collision=createCollisionGrid(blocks);

  return {
    materials: m,
    bakeOccluders: blocks,
    updateCityExterior:cityExterior.update,
    disposeCityExterior:cityExterior.dispose,
    step(p: Point, dt: number) {
      for (const update of doors) update(p, dt);
      for (const update of curtains) update(dt);
      kitchenControls(p);
      animate(dt);
      billiards(dt);
      tableTennis(dt);
    },
    walkable(x: number, z: number, from: Point, margin: number) {
      return estateStandingClear(x,z,from.y-EYE,margin,()=>collision.candidates(x,z,margin));
    },
  };
}
