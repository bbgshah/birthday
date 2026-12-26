import {buildChefKitchen} from "./chef-kitchen.ts";
import {buildKitchenControls} from "./rooms/kitchen-controls.ts";
import {buildQuietGarden} from "./quiet-garden.ts";
import {buildArtGallery} from "./art-gallery.ts";
import {buildWorkshop} from "./workshop.ts";
import {buildReception} from "./reception.ts";
import {buildSpa} from "./spa";
import {AnnexGroup,createAnnexVisibility} from "./annex-visibility.ts";
import {estateStandingClear} from "../resume-position.ts";
import {buildFitness} from "./fitness";
import {buildArcade} from "./arcade";
import {buildCinemaTerrace} from "./cinema-terrace.ts";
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
import { CORE, EYE, FRONT, SUITES, UPPER, type Point } from "./layout";
import { buildStairs } from "./stairs";
import { slidingGlassDoor } from "./sliding-door";
import { buildBalcony } from "./balcony";
import { guestDeviceBounds } from "./device-rooms";
import { suiteCurtains } from "./curtains";

import { buildEstateDetails } from "./detailing";
import { buildRotunda } from "./rotunda";

export function buildMansion(root: THREE.Group, interact: Interact, sit?: (spot: Seating) => void,cullAnnexes=false) {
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
  const {setTreeDetail,updateFountain,campus}=buildGrounds(outdoorKit,outside,interact);
  const updateGarden = buildGardenDetails(outside, outdoorKit);
  const annexVisibility=createAnnexVisibility(cullAnnexes);
  annexVisibility.register(campus);
  // One independent render subtree and static batch per detached room.
  // Shared materials, world-space interaction hitboxes, collision blocks
  // and authoritative gameplay continue regardless of GPU visibility.
  function annex<T>(name:string,builder:(root:THREE.Group,kit:ReturnType<typeof buildKit>,interact:Interact,sit?: (spot:Seating)=>void)=>T){
    const group=new AnnexGroup();group.name="Garden · "+name;outside.add(group);
    const meshBatch=new Batch(),value=builder(group,buildKit(meshBatch,m,blocks),interact,sit);
    meshBatch.flush(group,group.name,12);
    annexVisibility.register(group);
    return {group,value};
  }
  type AnnexStep=(p:Point,dt:number,visible?:boolean)=>void;
  function annexStep(name:string,builder:(root:THREE.Group,kit:ReturnType<typeof buildKit>,interact:Interact,sit?: (spot:Seating)=>void)=>AnnexStep){
    const {group,value}=annex(name,builder);
    return (p:Point,dt:number)=>value(p,dt,group.visible);
  }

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
  doors.push(annexStep("Conservatory",buildConservatory),annexStep("Wellness",buildWellness),annexStep("Observatory",buildObservatory),annexStep("Art atelier",buildAtelier),annexStep("Half court",buildCourt),annexStep("Library",buildLibrary),annexStep("Koi garden",buildKoiGarden),annexStep("Spa",buildSpa),annexStep("Botanical greenhouse",buildGreenhouse),annexStep("Chess lounge",buildChessLounge));
  doors.push(annexStep("Music pavilion",buildMusicPavilion),annexStep("Arcade",buildArcade),annexStep("Fitness",buildFitness));
  doors.push(annexStep("Reception lounge",buildReception));
  doors.push(annexStep("Art gallery",buildArtGallery),annexStep("Maker workshop",buildWorkshop));
  doors.push(annexStep("Quiet meditation garden",buildQuietGarden));
  doors.push(annexStep("Chef’s teaching kitchen",buildChefKitchen));
  const terrace=annex("Outdoor cinema terrace",buildCinemaTerrace).value;
  const screening=annex("Private screening",buildScreening).value;  buildRotunda(kit);
  const curtains = SUITES.map(suite => suiteCurtains(root, m, interact, suite));
  buildEstateDetails(kit, outdoorKit, root);
  exterior.flush(outside, "Garden", 18);
  batch.flush(root, "Mansion architecture", 14);
  const collision=createCollisionGrid(blocks);

  return {
    materials: m,
    setTreeDetail,
    bakeOccluders: blocks,
    annexVisibility:annexVisibility.stats,
    restoreAnnexes:annexVisibility.restore,
    updateAnnexVisibility:annexVisibility.update,
    updateGarden(camera:THREE.Camera,day:number,retainCasters=false){annexVisibility.update(camera,retainCasters);updateGarden(camera,day);updateFountain(camera);screening.update(camera);terrace.update(camera);},
    step(p: Point, dt: number) {
      for (const update of doors) update(p, dt);
      screening.step(p,dt);terrace.step(p);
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
