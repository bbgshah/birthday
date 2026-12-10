import * as THREE from "three";

const roomSize = 8;
const wallHeight = 3.2;
const wallThickness = .2;
const playerMargin = .28;
const doorWidth = 1.36;
const doorHeight = 2.25;
const hallNear = 4.2;
const hallFar = 6.4;
const hallEnd = 27.4;
const stairStart = 4.2;
const stairLeft = 25;
const stairBottom = -1.35;
const tread = .29;
const rise = .18;
const steps = 14;
const stairFinish = stairStart - steps * tread;

type Bounds = { x1: number; x2: number; z1: number; z2: number };
type Room = Bounds & { id: string; doorX: number; doorZ: number; side: -1 | 1 };

const bayStarts = [-4, 8.45, 16.65];
const rooms: Room[] = [
  ...bayStarts.map((x1, i): Room => ({
    id: i === 0 ? "bedroom" : `left-${i + 1}`,
    x1, x2: x1 + roomSize, z1: -4, z2: 4,
    doorX: i === 0 ? -3.02 : x1 + roomSize / 2,
    doorZ: 4.1, side: -1,
  })),
  ...bayStarts.map((x1, i): Room => ({
    id: `right-${i + 1}`,
    x1, x2: x1 + roomSize, z1: 6.6, z2: 14.6,
    doorX: x1 + roomSize / 2,
    doorZ: 6.5, side: 1,
  })),
];
export const bedroomOpening = [
  rooms[0].doorX - doorWidth / 2, rooms[0].doorX + doorWidth / 2, 0, doorHeight,
] as const;

const hall: Bounds = { x1: -4, x2: hallEnd, z1: hallNear, z2: hallFar };
const stairs: Bounds = { x1: stairLeft, x2: hallEnd, z1: stairBottom, z2: stairStart + 2 * playerMargin + .01 };
const contains = (b: Bounds, x: number, z: number, margin = 0) =>
  x >= b.x1 + margin && x <= b.x2 - margin && z >= b.z1 + margin && z <= b.z2 - margin;

export function isBalcony(x: number, z: number) {
  return x > 4.15 && x < 8.35 && z >= -4.25 && z <= .6;
}

export function houseZone(x: number, z: number) {
  // Include the wall thresholds so controls remain usable while crossing them.
  const room = rooms.find(r => contains(r, x, z, -.11));
  if (room) return room.id;
  if (contains(hall, x, z, -.12)) return "hall";
  if (contains(stairs, x, z, -.12)) return "stairs";
  return null;
}

export function floorHeight(x: number, z: number) {
  if (x < stairLeft || x > hallEnd || z >= stairStart) return 0;
  return -Math.min(steps, Math.max(0, (stairStart - z) / tread)) * rise;
}

type Positions = { x: number; y: number; z: number };
type Controls = {
  root: THREE.Scene;
  floor: THREE.Material;
  state: { interiorDoors: number[]; interiorLights: number[] };
  interact: (
    size: [number, number, number], pos: Positions, label: string,
    range: number, available: (player: Positions) => boolean, action: () => void,
  ) => void;
  ceiling: (x: number, z: number, state: () => number) => void;
  toggleLight: (state: () => number, set: (value: number) => void, pos: Positions) => void;
  doorSound: (pos: Positions) => void;
};

export function createHouse({ root, floor, state, interact, ceiling, toggleLight, doorSound }: Controls) {
  const group = new THREE.Group();
  group.name = "Hall, bedrooms and stairwell";
  root.add(group);
  const plaster = new THREE.MeshStandardMaterial({ color: 0xb9b0a5, roughness: .93 });
  const ceilingPaint = new THREE.MeshStandardMaterial({ color: 0xd1c7b9, roughness: .95 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xe1d5c2, roughness: .79 });
  const walnut = new THREE.MeshStandardMaterial({ color: 0x483325, roughness: .68 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x564032, roughness: .65 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xc7a87e, roughness: .34, metalness: .63 });
  const diffuser = new THREE.MeshStandardMaterial({ color: 0xffead5, emissive: 0xffc881, emissiveIntensity: .62 });

  function box(w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material, parent = group) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    // The room's existing static batching handles these meshes.
    if (parent === group) mesh.userData.st = 1;
    parent.add(mesh);
    return mesh;
  }

  function slab(bounds: Bounds, y: number, material: THREE.Material) {
    const { x1, x2, z1, z2 } = bounds;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), material);
    mesh.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    mesh.rotation.x = y === wallHeight ? Math.PI / 2 : -Math.PI / 2;
    mesh.userData.st = 1;
    group.add(mesh);
  }

  function wallX(z: number, from: number, to: number, y0 = 0, y1 = wallHeight) {
    box(to - from, y1 - y0, wallThickness, (from + to) / 2, (y0 + y1) / 2, z, plaster);
  }
  function wallZ(x: number, from: number, to: number, y0 = 0, y1 = wallHeight) {
    box(wallThickness, y1 - y0, to - from, x, (y0 + y1) / 2, (from + to) / 2, plaster);
  }

  slab(hall, 0, floor);
  slab(hall, wallHeight, ceilingPaint);
  wallZ(hall.x1 - .1, hallNear, hallFar);
  wallZ(hallEnd + .1, stairBottom - .1, hallFar, -steps * rise, wallHeight);
  wallX(4.1, 4, bayStarts[1]);
  wallX(6.5, 4, bayStarts[1]);
  wallX(4.1, 16.45, 16.65);
  wallX(6.5, 16.45, 16.65);
  wallX(4.1, 24.65, stairLeft);
  wallX(6.5, 24.65, hallEnd);

  const doors = rooms.map((r, i) => {
    const left = r.doorX - doorWidth / 2;
    const right = r.doorX + doorWidth / 2;
    if (i !== 0) {
      slab(r, 0, floor);
      slab(r, wallHeight, ceilingPaint);
      wallZ(r.x1 - .1, r.z1 - .1, r.z2 + .1);
      const nextSharesWall = rooms.some(other =>
        other.side === r.side && Math.abs(other.x1 - r.x2 - wallThickness) < .001);
      if (!nextSharesWall) wallZ(r.x2 + .1, r.z1 - .1, r.z2 + .1);
      wallX(r.side < 0 ? r.z1 - .1 : r.z2 + .1, r.x1, r.x2);
      wallX(r.doorZ, r.x1, left);
      wallX(r.doorZ, right, r.x2);
      wallX(r.doorZ, left, right, doorHeight);
      ceiling((r.x1 + r.x2) / 2, (r.z1 + r.z2) / 2, () => state.interiorLights[i - 1]);
      const switchPos = { x: right + .22, y: 1.2, z: r.doorZ + r.side * .13 };
      box(.13, .20, .03, switchPos.x, switchPos.y, switchPos.z, trim);
      box(.052, .10, .02, switchPos.x, switchPos.y, switchPos.z + r.side * .02, metal);
      const toggle = () => toggleLight(() => state.interiorLights[i - 1],
        value => { state.interiorLights[i - 1] = value; }, switchPos);
      const inRoom = (p: Positions) => houseZone(p.x, p.z) === r.id;
      interact([.3, .36, .25], switchPos, "Light switch", 2.5, inRoom, toggle);
      interact([.7, .75, .7], { x: (r.x1 + r.x2) / 2, y: 2.63, z: (r.z1 + r.z2) / 2 },
        "Ceiling light", 4.5, inRoom, toggle);
    }
    slab({ x1: left, x2: right, z1: r.doorZ - .1, z2: r.doorZ + .1 }, 0, floor);
    // Trim on both faces of the threshold and a shared hinged door for each room.
    box(.07, doorHeight, .25, left - .033, doorHeight / 2, r.doorZ, trim);
    box(.07, doorHeight, .25, right + .033, doorHeight / 2, r.doorZ, trim);
    box(doorWidth + .14, .074, .25, r.doorX, doorHeight + .037, r.doorZ, trim);
    const hinge = new THREE.Group();
    hinge.position.set(left + .028, 0, r.doorZ + r.side * .055);
    group.add(hinge);
    const leaf = doorWidth - .056;
    box(leaf, doorHeight - .055, .054, leaf / 2, doorHeight / 2, 0, walnut, hinge);
    for (const face of [-1, 1]) {
      box(leaf - .23, .86, .017, leaf / 2, 1.63, face * .027, panel, hinge);
      box(leaf - .23, .77, .017, leaf / 2, .59, face * .027, panel, hinge);
      box(.16, .035, .085, leaf - .13, 1.04, face * .065, metal, hinge);
    }
    const pos = { x: r.doorX, y: 1.15, z: r.doorZ };
    interact([doorWidth, doorHeight, .30], pos, i === 0 ? "Passage door" : "Room door", 2.45,
      p => ["hall", r.id].includes(houseZone(p.x, p.z) || ""), () => {
        state.interiorDoors[i] = state.interiorDoors[i] ? 0 : 1;
        doorSound(pos);
      });
    return { room: r, hinge, angle: 0 };
  });

  wallZ(stairLeft - .1, stairBottom - .1, stairStart, -steps * rise, wallHeight);
  wallX(stairBottom - .1, stairLeft, hallEnd, -steps * rise, wallHeight);
  for (let i = 0; i < steps; i++) {
    const y = -(i + 1) * rise;
    const z = stairStart - (i + .5) * tread;
    box(hallEnd - stairLeft, y + steps * rise + .12, tread, (hallEnd + stairLeft) / 2, (y - steps * rise - .12) / 2, z, walnut);
    box(hallEnd - stairLeft, .025, .055, (hallEnd + stairLeft) / 2, y - .0125, z - tread / 2 + .0275, trim);
  }
  slab({ x1: stairLeft, x2: hallEnd, z1: stairBottom, z2: stairFinish }, -steps * rise, floor);
  const railLength = Math.hypot(steps * tread, steps * rise);
  const rail = box(.05, .05, railLength, hallEnd - .13, .91 - steps * rise / 2, (stairStart + stairFinish) / 2, walnut);
  rail.rotation.x = -Math.atan2(rise, tread);

  // Two pooled lights cover the corridor and stair flight without increasing the light count at every fixture.
  const hallFixtures = [-2.25, 3.1, 8.6, 14.1, 19.6, 25.1].map(x => {
    box(.66, .055, .22, x, wallHeight - .032, 5.3, walnut);
    box(.58, .041, .15, x, wallHeight - .075, 5.3, diffuser);
    return { x, y: 2.85, z: 5.3 };
  });
  box(.20, .12, .08, hallEnd - .055, .5, 1.9, diffuser);
  const stairFixture = { x: hallEnd - .35, y: .65, z: 1.9 };
  const hallLights = [0, 1].map(() => {
    const light = new THREE.PointLight(0xffd4a3, 0, 7);
    group.add(light);
    return light;
  });

  function walkable(x: number, z: number) {
    if (contains(hall, x, z, playerMargin) || contains(stairs, x, z, playerMargin)) return true;
    if (rooms.some(r => contains(r, x, z, r.id === "bedroom" ? .4 : playerMargin))) return true;
    return doors.some(({ room, angle }) =>
      angle > 1.12 && Math.abs(x - room.doorX) <= doorWidth / 2 - playerMargin &&
      Math.abs(z - room.doorZ) <= .56);
  }

  return {
    move(p: Positions, oldX: number, oldZ: number) {
      const fromExtension = oldZ > 3.6 || houseZone(oldX, oldZ) === "stairs" || oldX >= bayStarts[1];
      const entering = Math.abs(p.x - rooms[0].doorX) < doorWidth / 2 &&
        p.z > 3.6 && walkable(p.x, p.z) && oldX < 4;
      if (!fromExtension && !entering) return false;
      if (walkable(p.x, p.z)) return true;
      if (!walkable(p.x, oldZ)) p.x = oldX;
      if (!walkable(p.x, p.z)) p.z = oldZ;
      return true;
    },
    step(player: Positions, dt: number) {
      doors.forEach((door, i) => {
        const { room } = door;
        const inThreshold = Math.abs(player.x - room.doorX) < doorWidth / 2 &&
          Math.abs(player.z - room.doorZ) < .55;
        const target = state.interiorDoors[i] || inThreshold && door.angle > 1.12 ? 1.51 : 0;
        door.angle += (target - door.angle) * Math.min(1, 7 * dt);
        door.hinge.rotation.y = -room.side * door.angle;
      });
      const zone = houseZone(player.x, player.z);
      const positions = zone === "stairs" ? [stairFixture, hallFixtures[5]] :
        hallFixtures.slice().sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x)).slice(0, 2);
      hallLights.forEach((light, i) => {
        const target = positions[i];
        light.position.set(target.x, target.y, target.z);
        light.intensity = zone === "hall" || zone === "stairs" ? .85 : 0;
      });
    },
  };
}
