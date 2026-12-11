import * as THREE from "three";

import { populateAuditorium } from "./contents";
import { populateControlNorth } from "./control-north";
import { populateControlSouth } from "./control-south";
import { buildControlRoom } from "./control";
import { buildDecor } from "./decor";
import { createKit } from "./kit";
import { buildScreen } from "./screen";
import { buildSeats } from "./seats";
import { AUDITORIUM, AUDITORIUM_DOOR, CONTROL_ROOMS, WALL, type Point, type SeatSpot } from "./layout";

export { AUDITORIUM, AUDITORIUM_DOOR, AUDITORIUM_LIGHTS, SCREEN, isBlocked } from "./layout";
export type { SeatSpot } from "./layout";

// Cinema auditorium at the west end of the hall, entered through a sliding glass door.
// house.ts only wires up visibility, lighting, collision and the door animation.
type Interact = (
  size: [number, number, number], pos: Point, label: string,
  range: number, available: (player: Point) => boolean, action: () => void,
) => void;
type Controls = {
  interact: Interact;
  sit?: (spot: SeatSpot) => void;
  toggleScreen?: () => void;
  inRoom: (player: Point) => boolean;
};

export function buildAuditorium(parent: THREE.Group, { interact, sit, toggleScreen, inRoom }: Controls) {
  const kit = createKit(parent);
  const { box, slab, mats: m } = kit;
  const a = AUDITORIUM, door = AUDITORIUM_DOOR, H = a.height;

  slab(a, 0, m.carpet);
  slab(a, H, m.ceiling, false);

  // Shell: west, north and south walls, plus the east wall with the door opening.
  const zStart = a.z1 - WALL, zEnd = a.z2 + WALL, zMid = (a.z1 + a.z2) / 2;
  const xFrom = a.x1 - WALL, xTo = door.x + WALL / 2;
  box(WALL, H, zEnd - zStart, a.x1 - WALL / 2, H / 2, zMid, m.wall);
  box(xTo - xFrom, H, WALL, (xFrom + xTo) / 2, H / 2, a.z1 - WALL / 2, m.wall);
  box(xTo - xFrom, H, WALL, (xFrom + xTo) / 2, H / 2, a.z2 + WALL / 2, m.wall);
  const lo = door.z - door.width / 2, hi = door.z + door.width / 2;
  box(WALL, H, lo - zStart, door.x, H / 2, (zStart + lo) / 2, m.wall);
  box(WALL, H, zEnd - hi, door.x, H / 2, (hi + zEnd) / 2, m.wall);
  box(WALL, H - door.height, door.width, door.x, (H + door.height) / 2, door.z, m.wall);

  // Silver door frame (posts sit inside the opening so they never share a face with the wall ends) and two sliding glass leaves with push rails and pull handles.
  box(.24, door.height, .08, door.x, door.height / 2, lo + .04, m.silver);
  box(.24, door.height, .08, door.x, door.height / 2, hi - .04, m.silver);
  box(.24, .08, door.width, door.x, door.height - .04, door.z, m.silver);
  const leafW = door.width / 2;
  const rod = (leaf: THREE.Group, len: number, x: number, y: number, z: number, flat: boolean) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, len, 12), m.silver);
    mesh.position.set(x, y, z);
    if (flat) mesh.rotation.x = Math.PI / 2;
    leaf.add(mesh);
  };
  const leaves = [-1, 1].map(side => {
    const leaf = new THREE.Group();
    leaf.name = side < 0 ? "Glass door left" : "Glass door right";
    parent.add(leaf);
    box(.02, 2.2, leafW - .12, 0, 1.26, 0, m.glass, leaf);
    box(.05, .14, leafW, 0, 2.45, 0, m.silver, leaf);
    box(.05, .16, leafW, 0, .08, 0, m.silver, leaf);
    for (const edge of [-1, 1]) box(.05, 2.52, .06, 0, 1.26, edge * (leafW / 2 - .03), m.silver, leaf);
    for (const face of [-1, 1]) {
      rod(leaf, leafW - .3, face * .06, 1, 0, true);
      rod(leaf, 1.2, face * .055, 1.1, -side * (leafW / 2 - .1), false);
    }
    return leaf;
  });
  let progress = 0;
  const place = () => leaves.forEach((leaf, i) => {
    leaf.position.set(door.x, 0, door.z + (i === 0 ? -1 : 1) * (leafW / 2 + progress * leafW));
  });
  place();

  buildDecor(kit);
  const screen = buildScreen(kit, { interact, toggleScreen, inRoom });
  buildSeats(kit, { interact, sit, inRoom });
  const controls = CONTROL_ROOMS.map(room => buildControlRoom(kit, room));

  const contents = new THREE.Group();
  contents.name = "AUD contents";
  contents.position.set(a.x, 0, a.z);
  parent.add(contents);

  return {
    leaves,
    screen,
    contents,
    controls,
    populate() {
      populateAuditorium(contents);
      populateControlNorth(controls[0]);
      populateControlSouth(controls[1]);
    },
    door: {
      open: () => progress,
      update(player: Point, dt: number) {
        const target = Math.abs(player.x - door.x) < 2.6 && Math.abs(player.z - door.z) < 1.6 ? 1 : 0;
        const diff = target - progress;
        if (diff === 0) return;
        progress = Math.abs(diff) < .002 ? target : progress + diff * Math.min(1, 6 * dt);
        place();
      },
    },
  };
}
