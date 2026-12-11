import * as THREE from "three";

import { HALL_FAR, HALL_NEAR, ROOM_LAYOUT } from "./index";

// Cinema auditorium at the west end of the hall, entered through a sliding glass door.
// Everything specific to this room lives here. house.ts only wires up visibility,
// lighting, collision and the door animation.
type Point = { x: number; y: number; z: number };
type Interact = (
  size: [number, number, number], pos: Point, label: string,
  range: number, available: (player: Point) => boolean, action: () => void,
) => void;

export type SeatSpot = {
  k: string; n: string; x: number; y: number; z: number; yaw: number; pitch: number;
  out: { x: number; z: number; yaw: number };
};

const WALL = .2;
const eastX = -4.3;
export const AUDITORIUM_LENGTH = 20;
export const AUDITORIUM_HEIGHT = 6.4;
// Spans the bedroom, the hall and the opposite bedroom (z), and runs west from the hall (x).
export const AUDITORIUM = {
  x1: eastX - AUDITORIUM_LENGTH, x2: eastX,
  z1: -4, z2: ROOM_LAYOUT.get("R1")!.z2,
  x: eastX - AUDITORIUM_LENGTH / 2, z: (-4 + ROOM_LAYOUT.get("R1")!.z2) / 2,
  height: AUDITORIUM_HEIGHT,
};
export const AUDITORIUM_DOOR = { x: eastX + WALL / 2, z: (HALL_NEAR + HALL_FAR) / 2, width: 2.2, height: 2.6 };
export const AUDITORIUM_LIGHTS: Point[] = [
  { x: AUDITORIUM.x + 2, y: 5.4, z: AUDITORIUM.z },
  { x: AUDITORIUM.x - 6, y: 5.4, z: AUDITORIUM.z },
];

// Curved screen on the west wall; seats sit about 1.2 screen-widths back.
const SCREEN = { width: 10.5, height: 4.4, bottom: 1, radius: 18, x: AUDITORIUM.x1 + .15 };
const SEAT_X = SCREEN.x + 12.5;
const SEAT_GAP = 1.1;
const SEATS = Array.from({ length: 6 }, (_, i) => ({ x: SEAT_X, z: AUDITORIUM.z + (i - 2.5) * SEAT_GAP }));

export function isSeatBlocked(x: number, z: number, margin: number) {
  return SEATS.some(s => Math.abs(x - s.x) < .36 + margin && Math.abs(z - s.z) < .38 + margin);
}

function seatSpot(seat: { x: number; z: number }, i: number): SeatSpot {
  return {
    k: "bench", n: `auditorium seat ${i + 1}`,
    x: seat.x - .05, y: 1.12, z: seat.z, yaw: Math.PI / 2, pitch: .1,
    out: { x: seat.x + 1, z: seat.z, yaw: Math.PI / 2 },
  };
}

// Add props and assets here, positioned relative to the floor centre (y up).
export function populateAuditorium(contents: THREE.Group): void {
  void contents;
}

type Controls = {
  interact: Interact;
  sit?: (spot: SeatSpot) => void;
  inRoom: (player: Point) => boolean;
};

export function buildAuditorium(parent: THREE.Group, { interact, sit, inRoom }: Controls) {
  const a = AUDITORIUM, door = AUDITORIUM_DOOR, H = AUDITORIUM_HEIGHT;
  const wall = new THREE.MeshStandardMaterial({ color: 0x35323a, roughness: .95 });
  const ceiling = new THREE.MeshStandardMaterial({ color: 0x1f1e24, roughness: .96 });
  const carpet = new THREE.MeshStandardMaterial({ color: 0x2c2224, roughness: .92 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xcfd3d8, roughness: .24, metalness: .85 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0xbfd8e6, transparent: true, opacity: .2, roughness: .05, metalness: .1, depthWrite: false,
  });
  const leather = new THREE.MeshStandardMaterial({ color: 0x6b1e2a, roughness: .55 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1a1a1d, roughness: .6, metalness: .3 });

  function box(w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, to: THREE.Object3D = parent) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    if (to === parent) mesh.userData.st = 1; // static batching, like the other house sections
    to.add(mesh);
    return mesh;
  }
  function plane(y: number, m: THREE.Material, rotX: number) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(a.x2 - a.x1, a.z2 - a.z1), m);
    mesh.position.set(a.x, y, a.z);
    mesh.rotation.x = rotX;
    mesh.userData.st = 1;
    parent.add(mesh);
  }

  plane(0, carpet, -Math.PI / 2);
  plane(H, ceiling, Math.PI / 2);

  // Shell: west, north and south walls, plus the east wall with the door opening.
  const zStart = a.z1 - WALL, zEnd = a.z2 + WALL, zMid = (a.z1 + a.z2) / 2;
  const xFrom = a.x1 - WALL, xTo = door.x + WALL / 2;
  box(WALL, H, zEnd - zStart, a.x1 - WALL / 2, H / 2, zMid, wall);
  box(xTo - xFrom, H, WALL, (xFrom + xTo) / 2, H / 2, a.z1 - WALL / 2, wall);
  box(xTo - xFrom, H, WALL, (xFrom + xTo) / 2, H / 2, a.z2 + WALL / 2, wall);
  const lo = door.z - door.width / 2, hi = door.z + door.width / 2;
  box(WALL, H, lo - zStart, door.x, H / 2, (zStart + lo) / 2, wall);
  box(WALL, H, zEnd - hi, door.x, H / 2, (hi + zEnd) / 2, wall);
  box(WALL, H - door.height, door.width, door.x, (H + door.height) / 2, door.z, wall);

  // Silver door frame and two sliding glass leaves with push rails and pull handles.
  box(.24, door.height, .08, door.x, door.height / 2, lo - .04, silver);
  box(.24, door.height, .08, door.x, door.height / 2, hi + .04, silver);
  box(.24, .08, door.width, door.x, door.height - .04, door.z, silver);
  const leafW = door.width / 2;
  const rod = (leaf: THREE.Group, len: number, x: number, y: number, z: number, flat: boolean) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, len, 12), silver);
    mesh.position.set(x, y, z);
    if (flat) mesh.rotation.x = Math.PI / 2;
    leaf.add(mesh);
  };
  const leaves = [-1, 1].map(side => {
    const leaf = new THREE.Group();
    leaf.name = side < 0 ? "Glass door left" : "Glass door right";
    parent.add(leaf);
    box(.02, 2.2, leafW - .12, 0, 1.26, 0, glass, leaf);
    box(.05, .14, leafW, 0, 2.45, 0, silver, leaf);
    box(.05, .16, leafW, 0, .08, 0, silver, leaf);
    for (const edge of [-1, 1]) box(.05, 2.52, .06, 0, 1.26, edge * (leafW / 2 - .03), silver, leaf);
    for (const face of [-1, 1]) {
      rod(leaf, leafW - .3, face * .06, 1, 0, true);
      rod(leaf, 1.2, face * .055, 1.1, -side * (leafW / 2 - .1), false);
    }
    return leaf;
  });
  let progress = 0;
  const place = () => leaves.forEach((leaf, i) => {
    const side = i === 0 ? -1 : 1;
    leaf.position.set(door.x, 0, door.z + side * (leafW / 2 + progress * leafW));
  });
  place();

  // Curved screen: an open cylinder section seen from inside.
  const arc = SCREEN.width / SCREEN.radius;
  const screen = new THREE.Mesh(
    new THREE.CylinderGeometry(SCREEN.radius, SCREEN.radius, SCREEN.height, 48, 1, true, -Math.PI / 2 - arc / 2, arc),
    new THREE.MeshStandardMaterial({
      color: 0x0a0c10, emissive: 0x0b1622, emissiveIntensity: .5, roughness: .45, side: THREE.BackSide,
    }),
  );
  screen.name = "Auditorium screen";
  screen.position.set(SCREEN.x + SCREEN.radius, SCREEN.bottom + SCREEN.height / 2, a.z);
  parent.add(screen);

  // Six seats in one row, facing the screen (west).
  SEATS.forEach((seat, i) => {
    const part = (w: number, h: number, d: number, dx: number, y: number, dz: number, m: THREE.Material) =>
      box(w, h, d, seat.x + dx, y, seat.z + dz, m);
    part(.5, .04, .5, 0, .02, 0, silver);
    part(.14, .34, .14, .04, .21, 0, dark);
    part(.56, .14, .58, -.02, .46, 0, leather);
    part(.12, .78, .58, .3, .9, 0, leather);
    part(.13, .2, .38, .31, 1.38, 0, leather);
    for (const edge of [-1, 1]) {
      part(.5, .08, .08, .02, .68, edge * .34, silver);
      part(.06, .2, .06, .08, .58, edge * .34, silver);
    }
    if (sit) {
      const spot = seatSpot(seat, i);
      interact([.7, .95, .8], { x: seat.x, y: .6, z: seat.z }, "Chair", 3.2, inRoom, () => sit(spot));
    }
  });

  const contents = new THREE.Group();
  contents.name = "AUD contents";
  contents.position.set(a.x, 0, a.z);
  parent.add(contents);

  return {
    leaves,
    contents,
    populate: () => populateAuditorium(contents),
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
