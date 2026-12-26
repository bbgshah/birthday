import {buildScreening} from "./screening.ts";
import {buildMusicPavilion} from "./music-pavilion";
import {buildGreenhouse} from "./greenhouse";
import {buildChessLounge} from "./chess-lounge";
import {buildKoiGarden} from "./koi-garden";
import { buildKitchen } from "./rooms/kitchen";
import { buildBathroom } from "./rooms/bathroom";
import { buildBilliards } from "./rooms/billiards";
import { buildTableTennis } from "./rooms/table-tennis";
import * as THREE from "three";
import { Batch } from "../auditorium/prop";
import { createCollisionGrid } from "../collision-grid";
import { hingedDoor, mansionShell } from "./architecture";
import { dressMansion } from "./furnishings";
import { buildGardenDetails } from "./garden-details";
import { buildConservatory } from "./conservatory";
import { buildObservatory } from "./observatory";
import { buildWellness } from "./wellness";
import { buildAtelier } from "./atelier";
import { buildCourt } from "./court";
import { buildLibrary } from "./library";
import { buildGrounds } from "./grounds";
import { buildKit, finishes, type Block, type Interact, type Seating } from "./kit";
import { CORE, estateFloor, EYE, FRONT, GROUNDS, SUITES, UPPER, within, type Point } from "./layout";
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
  const exterior = new Batch();
  const outdoorKit = buildKit(exterior, m, blocks);
  const outside = new THREE.Group();
  outside.name = "Garden";
  root.add(outside);
  const {setTreeDetail,updateFountain}=buildGrounds(outdoorKit,outside,interact);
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
    hingedDoor(root, kit, interact, "z", CORE.x2, 5.5, 2.62, 0, "East garden door", 1, false, true),
    hingedDoor(root, kit, interact, "z", 10.8, 1.2, 2.2, 0, "Billiards door"),
    hingedDoor(root, kit, interact, "x", -3, 28.6, 1.65, 0, "Bathroom door", -1, true),
    ...SUITES.map(s => hingedDoor(root, kit, interact, s.doorAxis, s.doorAt, s.door, 1.48, UPPER, s.name,
      s.z1 < 0 ? 1 : -1)),
    hingedDoor(root, kit, interact, "z", CORE.x1, 5.5, 2.62, 0, "West garden door", -1, false, true),
    hingedDoor(root, kit, interact, "x", -3, 7.4, 1.65, 0, "Kitchen door"),
    ...[7.4,28.6].map(x=>hingedDoor(root,kit,interact,"x",11.7,x,1.6,0,x<18?"West lounge":"East lounge")),
    ...[10.8,25.2].flatMap(x=>[1.2,9.6,16.6].flatMap((z,i)=>
      x===10.8 && i===0 ? [] : [hingedDoor(root,kit,interact,"z",x,z,[2.2,2,2.1][i],0,
        (x<18?"West ":"East ")+(i===2?"lounge doors":"games doors"),x<18?1:-1)])),
  ];
  doors.push(buildConservatory(outside,outdoorKit,interact,sit),buildWellness(outside,outdoorKit,interact,sit),buildObservatory(outside,outdoorKit,interact,sit),buildAtelier(outside,outdoorKit,interact,sit),buildCourt(outside,outdoorKit,interact,sit),buildLibrary(outside,outdoorKit,interact,sit),buildKoiGarden(outside,outdoorKit,interact,sit),buildGreenhouse(outside,outdoorKit,interact,sit),buildChessLounge(outside,outdoorKit,interact,sit));
  doors.push(buildMusicPavilion(outside,outdoorKit,interact,sit));
  const screening=buildScreening(outside,outdoorKit,interact,sit);  buildRotunda(kit);
  const curtains = SUITES.map(suite => suiteCurtains(root, m, interact, suite));
  buildEstateDetails(kit, outdoorKit, root);
  exterior.flush(outside, "Garden", 18);
  batch.flush(root, "Mansion architecture", 14);
  const collision=createCollisionGrid(blocks);

  return {
    materials: m,
    setTreeDetail,
    bakeOccluders: blocks,
    updateGarden(camera:THREE.Camera,day:number){updateGarden(camera,day);updateFountain(camera);screening.update(camera);},
    step(p: Point, dt: number) {
      for (const update of doors) update(p, dt);
      screening.step(p,dt);
      for (const update of curtains) update(dt);
      animate(dt);
      billiards(dt);
      tableTennis(dt);
    },
    walkable(x: number, z: number, from: Point, margin: number) {
      if (!within(GROUNDS, x, z, margin)) return false;
      const floor = from.y - EYE;
      const next = estateFloor(x, z, floor);
      if (Math.abs(next - floor) > .52) return false;
      return !collision.candidates(x,z,margin).some(b => floor + .34 >= b.bottom && floor + .06 < b.top &&
        within(b, x, z, -margin) && !b.open?.());
    },
  };
}
