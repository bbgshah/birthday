import * as THREE from "three";

import { populateAuditorium } from "./contents";
import { buildControlRoom } from "./control";
import { buildDecor } from "./decor";
import { buildSlider } from "./door";
import { buildStudio } from "./studio";
import { buildUnder } from "./under";
import { createKit } from "./kit";
import { buildLevels } from "./levels";
import { buildScreen } from "./screen";
import { Batch } from "./prop";
import { buildSeats } from "./seats";
import {
  AUDITORIUM, AUDITORIUM_DOOR, CONTROL_DOOR, CONTROL_ROOMS, ROOF_DOOR, TIER_Y, SCREEN, WALL, controlDoorZ, type Point, type SeatSpot,
} from "./layout";

export { AUDITORIUM, ROOF_DOOR, TERRACE, TIER_Y, floorAt, isBlocked } from "./layout";

// Cinema auditorium at the west end of the hall, entered through a sliding glass door. house.ts only wires up
// visibility, lighting, collision and the door animation.
type Interact = (
  size: [number, number, number], pos: Point, label: string,
  range: number, available: (player: Point) => boolean, action: () => void,
) => void;
type Controls = {
  interact: Interact;
  sit?: (spot: SeatSpot) => void;
  inRoom: (player: Point) => boolean;
};

export function buildAuditorium(parent: THREE.Group, { interact, sit, inRoom }: Controls, stone: THREE.MeshStandardMaterial) {
  const kit = createKit(parent, stone);
  const { box, rbox, slab, mats: m } = kit;
  const a = AUDITORIUM, door = AUDITORIUM_DOOR, roof = ROOF_DOOR, H = a.height;

  slab(a, 0, m.carpet);
  slab(a, H, m.ceiling, false);

  // Shell: west, north and south walls, plus the east wall with the entrance and, above the tier, the roof door.
  const zStart = a.z1 - WALL, zEnd = a.z2 + WALL;
  const xFrom = a.x1 - WALL, xTo = door.x + WALL / 2;
  box(WALL, H, zEnd - zStart, a.x1 - WALL / 2, H / 2, (zStart + zEnd) / 2, m.wall);
  box(xTo - xFrom, H, WALL, (xFrom + xTo) / 2, H / 2, a.z1 - WALL / 2, m.wall);
  box(xTo - xFrom, H, WALL, (xFrom + xTo) / 2, H / 2, a.z2 + WALL / 2, m.wall);
  const wall = (z1: number, z2: number, y1: number, y2: number) => box(WALL, y2 - y1, z2 - z1, door.x, (y1 + y2) / 2, (z1 + z2) / 2, m.wall);
  const lo = door.z - door.width / 2, hi = door.z + door.width / 2;
  const rz1 = roof.z - roof.width / 2, rz2 = roof.z + roof.width / 2, rTop = TIER_Y + roof.height;
  wall(zStart, rz1, 0, H);
  wall(rz2, zEnd, 0, H);
  wall(rz1, lo, 0, TIER_Y);
  wall(hi, rz2, 0, TIER_Y);
  wall(lo, hi, door.height, TIER_Y);
  wall(rz1, rz2, rTop, H);

  // Silver frames (posts sit inside the openings so they never share a face with the wall ends).
  rbox(.24, door.height, .08, door.x, door.height / 2, lo + .04, m.silver, .03);
  rbox(.24, door.height, .08, door.x, door.height / 2, hi - .04, m.silver, .03);
  rbox(.24, .08, door.width, door.x, door.height - .04, door.z, m.silver, .03);
  for (const z of [rz1 + .04, rz2 - .04]) rbox(.24, roof.height, .08, door.x, TIER_Y + roof.height / 2, z, m.silver, .03);
  rbox(.24, .08, roof.width, door.x, rTop - .04, roof.z, m.silver, .03);

  // Sliding doors: glass entrance, long glass door to the roof, and a silver door into each control room.
  const entrance = buildSlider(kit, {
    name: "Glass door", x: door.x, z: door.z, width: door.width, height: door.height, axis: "z", leaves: 2, glass: true,
    near: p => Math.abs(p.x - door.x) < 2.6 && Math.abs(p.z - door.z) < 1.6 && p.y < 3.2,
  });
  const roofDoor = buildSlider(kit, {
    name: "Roof door", x: door.x, y: TIER_Y, z: roof.z, width: roof.width, height: roof.height, axis: "z", leaves: 2, glass: true,
    near: p => Math.abs(p.x - door.x) < 3 && Math.abs(p.z - roof.z) < roof.width / 2 + .4 && p.y > TIER_Y + 1,
  });
  const silver = CONTROL_ROOMS.map(r => buildSlider(kit, {
    name: `${r.id} door`, x: r.doorX, z: controlDoorZ(r), width: CONTROL_DOOR.width, height: CONTROL_DOOR.height,
    axis: "x", leaves: 1, slide: -1, glass: false,
    near: p => Math.abs(p.x - r.doorX) < 2 && Math.abs(p.z - controlDoorZ(r)) < 2.2 && p.y < 3.2,
  }));
  buildUnder(kit);
  const sliders = [entrance, roofDoor, ...silver];

  buildDecor(kit);
  const cinema = buildScreen(kit);
  interact([.6, SCREEN.panelHeight, SCREEN.panelWidth],
    { x: SCREEN.apex + .5, y: SCREEN.bottom + SCREEN.panelHeight / 2, z: SCREEN.z },
    "Cinema controls", 24, p => inRoom(p) && p.x > SCREEN.apex + 1, cinema.open);
  buildSeats(kit, { interact, sit, inRoom });
  buildLevels(kit);
  for (const room of CONTROL_ROOMS) buildControlRoom(kit, room);

  // The global optimiser skips the cinema root. Merge opaque architectural pieces
  // locally, leaving the player, sliding leaves, glass and studio independently addressable.
  const architecture = new Batch();
  for (const mesh of [...parent.children]) {
    if (!(mesh instanceof THREE.Mesh) || !mesh.userData.st || mesh.material.transparent || Array.isArray(mesh.material)) continue;
    mesh.updateMatrix();
    architecture.place(mesh.geometry, mesh.material, mesh.matrix);
    parent.remove(mesh);
  }
  architecture.flush(parent, "Cinema architecture", 8);

  const contents = new THREE.Group();
  contents.name = "AUD contents";
  contents.position.set(a.x, 0, a.z);
  parent.add(contents);

  // AUD-N is a working audio/video control room (studio/); its group sits at the room centre.
  const studioGroup = new THREE.Group();
  studioGroup.name = "AUD-N studio";
  studioGroup.position.set((CONTROL_ROOMS[0].x1 + CONTROL_ROOMS[0].x2) / 2, 0, (CONTROL_ROOMS[0].z1 + CONTROL_ROOMS[0].z2) / 2);
  parent.add(studioGroup);
  let studio: ReturnType<typeof buildStudio> | null = null;

  return {
    cinema,
    update(camera: THREE.Camera, zone: string) { studio?.update(camera, zone); },
    populate() {
      populateAuditorium(contents);
      studio = buildStudio(studioGroup, { interact, os: cinema });
    },
    door: {
      open: entrance.open,
      roof: roofDoor.open,
      update(player: Point, dt: number) { for (const s of sliders) s.update(player, dt); },
    },
  };
}
