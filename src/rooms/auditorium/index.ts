import * as THREE from "three";

import { housePower } from "../mansion/power";
import { populateAuditorium } from "./contents";
import { buildWing } from "./wing";
import { buildCovers } from "./cover";
import { buildDecor } from "./decor";
import { buildSlider } from "./door";
import { buildUnder } from "./under";
import { createKit } from "./kit";
import { buildLevels } from "./levels";
import { buildScreen } from "./screen";
import { Batch, pm } from "./prop";
import { buildSeats } from "./seats";
import {
  AUDITORIUM, AUDITORIUM_DOOR, CONTROL_DOOR, LOWER_BAYS, TIER_Y, SCREEN, WALL, controlDoorZ, type Point, type SeatSpot,
} from "./layout";

export { AUDITORIUM, TIER_Y, floorAt, isBlocked } from "./layout";

// Cinema auditorium at the west end of the hall, entered from the lift. house.ts only wires up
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

export function buildAuditorium(parent: THREE.Group, { interact, sit, inRoom }: Controls, stone: THREE.MeshStandardMaterial, glass: THREE.Material) {
  const kit = createKit(parent, stone);
  const { box, slab, mats: m } = kit;
  const a = AUDITORIUM, door = AUDITORIUM_DOOR, H = a.height;

  slab(a, 0, m.carpet);
  slab(a, H, m.ceiling, false);

  // Shell: west, north and south walls, plus the east wall with the entrance a solid upper tier.
  const zStart = a.z1 - WALL, zEnd = a.z2 + WALL;
  const xFrom = a.x1 - WALL, xTo = door.x + WALL / 2;
  box(WALL, H, zEnd - zStart, a.x1 - WALL / 2, H / 2, (zStart + zEnd) / 2, m.wall);
  box(xTo - xFrom, H, WALL, (xFrom + xTo) / 2, H / 2, a.z1 - WALL / 2, m.wall);
  box(xTo - xFrom, H, WALL, (xFrom + xTo) / 2, H / 2, a.z2 + WALL / 2, m.wall);
  const wall = (z1: number, z2: number, y1: number, y2: number) => box(WALL, y2 - y1, z2 - z1, door.x, (y1 + y2) / 2, (z1 + z2) / 2, m.wall);
  const lo = door.z - door.width / 2, hi = door.z + door.width / 2;
  wall(zStart, lo, 0, H);
  wall(hi, zEnd, 0, H);
  wall(lo, hi, door.height, H);

  // The only door in the old control-room covers: the north void, which leads to the piano gallery.
  const silver = LOWER_BAYS.slice(0, 1).map(r => buildSlider(kit, {
    name: "Piano gallery door", x: r.doorX, z: controlDoorZ(r), width: CONTROL_DOOR.width, height: CONTROL_DOOR.height,
    axis: "x", leaves: 1, slide: -1,
    near: p => Math.abs(p.x - r.doorX) < 2 && Math.abs(p.z - controlDoorZ(r)) < 2.2 && p.y < 3.2,
  }));
  buildUnder(kit);
  const sliders = silver;

  buildDecor(kit);
  const cinema = buildScreen(kit);
  interact([.6, SCREEN.panelHeight, SCREEN.panelWidth],
    { x: SCREEN.apex + .5, y: SCREEN.bottom + SCREEN.panelHeight / 2, z: SCREEN.z },
    "Cinema controls", 24, p => housePower.on("cinemaAV") && inRoom(p) && p.x > SCREEN.apex + 1, cinema.open);
  buildSeats(kit, { interact, sit, inRoom });
  buildLevels(kit);
  buildCovers(kit, glass);
  housePower.listen(() => {
    const on = housePower.on("auditorium");
    m.lamp.color.setHex(on ? 0xffce95 : 0x38352e);
    m.glow.color.setHex(on ? 0xffbf80 : 0x393025);
    pm().step.color.setHex(on ? 0xb97a35 : 0x2b2118); // stair LED strips share the hall circuit
    if (!housePower.on("cinemaAV")) { cinema.clearTransmission(); cinema.feed(null); }
  });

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

  const controlLevel = new THREE.Group();
  controlLevel.name = "Auditorium upper control level";
  controlLevel.position.y = TIER_Y;
  parent.add(controlLevel);
  const wing = buildWing(controlLevel, {
    interact: (size, p, label, range, allowed, action) =>
      interact(size, { ...p, y: p.y + TIER_Y }, label, range,
        player => player.y > TIER_Y + .5 && allowed({ ...player, y: player.y - TIER_Y }), action),
  }, stone);
  const studioCamera = new THREE.PerspectiveCamera();
  return {
    cinema,
    populate() { populateAuditorium(contents); wing.populate(cinema); },
    update(camera: THREE.Camera, zone: string) {
      studioCamera.projectionMatrix.copy(camera.projectionMatrix);
      studioCamera.position.copy(camera.position);
      studioCamera.position.y -= TIER_Y;
      studioCamera.quaternion.copy(camera.quaternion);
      studioCamera.updateMatrixWorld(true);
      wing.update(studioCamera, zone, camera);
    },
    door: {
      update(player: Point, dt: number) { for (const s of sliders) s.update(player, dt); wing.door.update({ ...player, y: player.y - TIER_Y }, dt); },
    },
  };
}
