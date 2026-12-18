import * as THREE from "three";

import { bakeFixture } from "../mansion/light-fixtures";
import { buildControlRoom } from "./control";
import { buildSlider } from "./door";
import { createKit } from "./kit";
import { CONTROL_DOOR, CONTROL_ROOMS, controlDoorZ, type Point } from "./layout";
import type { createCinemaPlayer } from "./movie";
import { buildPowerPanel } from "./power-panel";
import { buildStudio } from "./studio";

type Interact = (
  size: [number, number, number], pos: Point, label: string,
  range: number, available: (player: Point) => boolean, action: () => void,
) => void;

// The two control rooms on the roof terrace, flanking the lift landing: the studio (AUD-N) and the power room with the breaker panel
// (AUD-S). They keep the hall's local frame; house.ts places the group at roof level.
export function buildWing(parent: THREE.Group, { interact }: { interact: Interact }, stone: THREE.MeshStandardMaterial) {
  const kit = createKit(parent, stone);
  const sliders = CONTROL_ROOMS.map(r => buildSlider(kit, {
    name: `${r.id} door`, x: r.doorX, z: controlDoorZ(r), width: CONTROL_DOOR.width, height: CONTROL_DOOR.height,
    axis: "x", leaves: 1, slide: -1,
    near: p => Math.abs(p.x - r.doorX) < 2 && Math.abs(p.z - controlDoorZ(r)) < 2.2 && p.y < 3.2,
  }));
  for (const room of CONTROL_ROOMS) buildControlRoom(kit, room);
  buildPowerPanel(parent, interact, kit.mats);
  const electrical = CONTROL_ROOMS[1];
  const electricalFill = bakeFixture(new THREE.PointLight(0xffdfbd, 17, 5.8), "fixed");
  electricalFill.position.set((electrical.x1 + electrical.x2) / 2, 2.62, (electrical.z1 + electrical.z2) / 2);
  parent.add(electricalFill);

  // AUD-N is a working audio/video control room (studio/); its group sits at the room centre.
  const studioGroup = new THREE.Group();
  studioGroup.name = "AUD-N studio";
  studioGroup.position.set((CONTROL_ROOMS[0].x1 + CONTROL_ROOMS[0].x2) / 2, 0, (CONTROL_ROOMS[0].z1 + CONTROL_ROOMS[0].z2) / 2);
  parent.add(studioGroup);
  let studio: ReturnType<typeof buildStudio> | null = null;

  return {
    update(camera: THREE.Camera, zone: string) { studio?.update(camera, zone); },
    populate(os: ReturnType<typeof createCinemaPlayer>) { studio = buildStudio(studioGroup, { interact, os }); },
    door: {
      update(player: Point, dt: number) { for (const s of sliders) s.update(player, dt); },
    },
  };
}
