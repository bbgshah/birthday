import * as THREE from "three";

import { BAY_STARTS as bayStarts, HALL_FAR, HALL_NEAR, ROOM_HEIGHT as wallHeight, ROOM_LAYOUT, type RoomId } from "./rooms";
import { CONTROL_ROOMS } from "./rooms/auditorium/layout";
import {
  AUDITORIUM, AUDITORIUM_DOOR, AUDITORIUM_LIGHTS, GARAGE, GARAGE_LIGHTS, ROOF_DOOR, TERRACE, TIER_Y, TUNNEL,
  audLevel, buildAuditorium, floorAt, garageBlocked, isBlocked,
  type SeatSpot,
} from "./rooms/auditorium";
const wallThickness = .2;
const playerMargin = .28;
const doorWidth = 1.36;
const doorHeight = 2.25;
const hallNear = HALL_NEAR;
const hallFar = HALL_FAR;
const hallEnd = 27.4;
const stairStart = 4.2;
const stairLeft = 25;
const stairBottom = -1.35;
const tread = .29;
const rise = .18;
const steps = 14;
const stairFinish = stairStart - steps * tread;

type Bounds = { x1: number; x2: number; z1: number; z2: number };
const rooms = [...ROOM_LAYOUT.values()];
const bedroom = ROOM_LAYOUT.get("L1")!;
export const bedroomOpening = [
  bedroom.doorX - doorWidth / 2, bedroom.doorX + doorWidth / 2, 0, doorHeight,
] as const;

const hall: Bounds = { x1: -4, x2: hallEnd, z1: hallNear, z2: hallFar };
const stairs: Bounds = { x1: stairLeft, x2: hallEnd, z1: stairBottom, z2: stairStart + 2 * playerMargin + .01 };
const audZone: Bounds = { x1: AUDITORIUM.x1, x2: AUDITORIUM_DOOR.x + .1, z1: AUDITORIUM.z1, z2: AUDITORIUM.z2 };
const garageZone: Bounds = { x1: GARAGE.x1, x2: AUDITORIUM.x1, z1: GARAGE.z1, z2: GARAGE.z2 };
const contains = (b: Bounds, x: number, z: number, margin = 0) =>
  x >= b.x1 + margin && x <= b.x2 - margin && z >= b.z1 + margin && z <= b.z2 - margin;

export function isBalcony(x: number, z: number) {
  return x > 4.15 && x < 8.35 && z >= -4.25 && z <= .6;
}

type HouseZone = RoomId | "hall" | "stairs" | "auditorium" | null;

export function houseZone(x: number, z: number): HouseZone {
  // The roof terrace sits above the bedrooms, so it only counts while the player is up on the tier level.
  if (audLevel() > TIER_Y - .3 && contains(TERRACE, x, z, -.12)) return "auditorium";
  // Include the wall thresholds so controls remain usable while crossing them.
  const room = rooms.find(r => contains(r, x, z, -.11));
  if (room) return room.id;
  if (contains(audZone, x, z, -.12) || contains(garageZone, x, z, -.12)) return "auditorium";
  if (contains(hall, x, z, -.12)) return "hall";
  if (contains(stairs, x, z, -.12)) return "stairs";
  return null;
}

export function floorHeight(x: number, z: number) {
  if (contains(audZone, x, z) || contains(TERRACE, x, z)) return floorAt(x, z);
  if (x < stairLeft || x > hallEnd || z >= stairStart) return 0;
  return -Math.min(steps, Math.max(0, (stairStart - z) / tread)) * rise;
}

type Positions = { x: number; y: number; z: number };
type Controls = {
  root: THREE.Scene;
  floor: THREE.Material;
  state: { room: number; interiorDoors: number[]; interiorLights: number[] };
  interact: (
    size: [number, number, number], pos: Positions, label: string,
    range: number, available: (player: Positions) => boolean, action: () => void,
  ) => void;
  ceiling: (parent: THREE.Group, x: number, z: number, state: () => number) => () => number;
  toggleLight: (state: () => number, set: (value: number) => void, pos: Positions) => void;
  doorSound: (pos: Positions) => void;
  sit?: (spot: SeatSpot) => void;
};

export function createHouse({ root, floor, state, interact, ceiling, toggleLight, doorSound, sit }: Controls) {
  const group = new THREE.Group();
  group.name = "Hall, bedrooms, stairwell and auditorium";
  group.visible = false;
  root.add(group);
  function section(parent: THREE.Object3D = group) {
    const child = new THREE.Group();
    parent.add(child);
    return child;
  }
  const hallGroup = section();
  const stairsGroup = section();
  const auditoriumGroup = section();
  auditoriumGroup.name = "Auditorium";
  const bedroomDoor = section(root);
  const batches = [hallGroup, stairsGroup, bedroomDoor];
  let building = hallGroup;
  const plaster = new THREE.MeshStandardMaterial({ color: 0xb9b0a5, roughness: .93 });
  const ceilingPaint = new THREE.MeshStandardMaterial({ color: 0xd1c7b9, roughness: .95 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xe1d5c2, roughness: .79 });
  const walnut = new THREE.MeshStandardMaterial({ color: 0x483325, roughness: .68 });
  const panel = new THREE.MeshStandardMaterial({ color: 0x564032, roughness: .65 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xc7a87e, roughness: .34, metalness: .63 });
  const diffuser = new THREE.MeshStandardMaterial({ color: 0xffead5, emissive: 0xffc881, emissiveIntensity: .62 });

  function box(w: number, h: number, d: number, x: number, y: number, z: number, material: THREE.Material, parent = building) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    // The room's existing static batching handles these meshes.
    if (parent === building) mesh.userData.st = 1;
    parent.add(mesh);
    return mesh;
  }

  function slab(bounds: Bounds, y: number, material: THREE.Material) {
    const { x1, x2, z1, z2 } = bounds;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), material);
    mesh.position.set((x1 + x2) / 2, y, (z1 + z2) / 2);
    mesh.rotation.x = y === wallHeight ? Math.PI / 2 : -Math.PI / 2;
    mesh.userData.st = 1;
    building.add(mesh);
  }

  function wallX(z: number, from: number, to: number, y0 = 0, y1 = wallHeight) {
    box(to - from, y1 - y0, wallThickness, (from + to) / 2, (y0 + y1) / 2, z, plaster);
  }
  function wallZ(x: number, from: number, to: number, y0 = 0, y1 = wallHeight, thickness = wallThickness) {
    box(thickness, y1 - y0, to - from, x, (y0 + y1) / 2, (from + to) / 2, plaster);
  }

  slab(hall, 0, floor);
  slab(hall, wallHeight, ceilingPaint);
  // Short vestibule between the hall and the auditorium's glass door.
  const vestibule: Bounds = { x1: AUDITORIUM_DOOR.x - .1, x2: hall.x1, z1: hallNear, z2: hallFar };
  slab(vestibule, 0, floor);
  slab(vestibule, wallHeight, ceilingPaint);
  // Start the side walls at the auditorium wall's hall face: their end caps used to sit exactly on its auditorium face and z-fought.
  wallX(hallNear - .1, AUDITORIUM_DOOR.x + .1, vestibule.x2);
  wallX(hallFar + .1, AUDITORIUM_DOOR.x + .1, vestibule.x2);
  wallZ(hallEnd + .1, hallNear, hallFar);
  wallX(4.1, 4, bayStarts[1]);
  wallX(hallFar + .1, 4, bayStarts[1]);
  wallX(4.1, 16.45, 16.65);
  wallX(hallFar + .1, 16.45, 16.65);
  wallX(4.1, 24.65, stairLeft);
  wallX(hallFar + .1, 24.65, hallEnd);

  const roomEntries = rooms.map(r => {
    const interior = r.id === "L1" ? null : section();
    const threshold = interior ? section() : bedroomDoor;
    if (interior) interior.name = `${r.id} interior`;
    threshold.name = `${r.id} threshold`;
    if (interior) batches.push(interior, threshold);
    let intensity: (() => number) | undefined;
    const left = r.doorX - doorWidth / 2;
    const right = r.doorX + doorWidth / 2;
    const lightSlot = r.lightSlot;
    if (interior && lightSlot !== null) {
      building = interior;
      slab(r, 0, floor);
      slab(r, wallHeight, ceilingPaint);
      // Each room keeps its own face when its neighbor is culled.
      wallZ(r.x1 - .05, r.z1 - .1, r.z2 + .1, 0, wallHeight, .1);
      wallZ(r.x2 + .05, r.z1 - .1, r.z2 + .1, 0, wallHeight, .1);
      wallX(r.side < 0 ? r.z1 - .1 : r.z2 + .1, r.x1, r.x2);
      intensity = ceiling(interior, r.x, r.z, () => state.interiorLights[lightSlot]);
      const switchPos = { x: right + .22, y: 1.2, z: r.doorZ + r.side * .13 };
      box(.13, .20, .03, switchPos.x, switchPos.y, switchPos.z, trim);
      box(.052, .10, .02, switchPos.x, switchPos.y, switchPos.z + r.side * .02, metal);
      const toggle = () => toggleLight(() => state.interiorLights[lightSlot],
        value => { state.interiorLights[lightSlot] = value; }, switchPos);
      const inRoom = (p: Positions) => houseZone(p.x, p.z) === r.id;
      interact([.3, .36, .25], switchPos, "Light switch", 2.5, inRoom, toggle);
      interact([.7, .75, .7], { x: r.x, y: 2.63, z: r.z },
        "Ceiling light", 4.5, inRoom, toggle);
    }
    building = threshold;
    if (interior) {
      wallX(r.doorZ, r.x1, left);
      wallX(r.doorZ, right, r.x2);
      wallX(r.doorZ, left, right, doorHeight);
    }
    slab({ x1: left, x2: right, z1: r.doorZ - .1, z2: r.doorZ + .1 }, 0, floor);
    // Trim on both faces of the threshold and a shared hinged door for each room.
    box(.07, doorHeight, .25, left - .033, doorHeight / 2, r.doorZ, trim);
    box(.07, doorHeight, .25, right + .033, doorHeight / 2, r.doorZ, trim);
    box(doorWidth + .14, .074, .25, r.doorX, doorHeight + .037, r.doorZ, trim);
    const hinge = new THREE.Group();
    hinge.position.set(left + .028, 0, r.doorZ + r.side * .055);
    threshold.add(hinge);
    const leaf = doorWidth - .056;
    box(leaf, doorHeight - .055, .054, leaf / 2, doorHeight / 2, 0, walnut, hinge);
    for (const face of [-1, 1]) {
      box(leaf - .23, .86, .017, leaf / 2, 1.63, face * .027, panel, hinge);
      box(leaf - .23, .77, .017, leaf / 2, .59, face * .027, panel, hinge);
      box(.16, .035, .085, leaf - .13, 1.04, face * .065, metal, hinge);
    }
    const pos = { x: r.doorX, y: 1.15, z: r.doorZ };
    interact([doorWidth, doorHeight, .30], pos, r.id === "L1" ? "Passage door" : "Room door", 2.45,
      p => ["hall", r.id].includes(houseZone(p.x, p.z) || ""), () => {
        state.interiorDoors[r.doorSlot] = state.interiorDoors[r.doorSlot] ? 0 : 1;
        doorSound(pos);
      });
    const entry = {
      room: r, hinge, threshold, interior, intensity, angle: 0,
      contents: new THREE.Group(),
      portal: new THREE.Box3(new THREE.Vector3(left, 0, r.doorZ - .14), new THREE.Vector3(right, doorHeight, r.doorZ + .14)),
      lightPos: new THREE.Vector3(r.x, wallHeight - .75, r.z),
    };
    return [r.id, entry] as const;
  });
  const byId = new Map(roomEntries);
  const doors = [...byId.values()];
  const l1 = byId.get("L1")!;

  building = stairsGroup;
  wallZ(hallEnd + .1, stairBottom - .1, hallNear, -steps * rise, wallHeight);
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
  building = hallGroup;
  const hallMid = (hallNear + hallFar) / 2;
  const hallFixtures = [-2.25, 3.1, 8.6, 14.1, 19.6, 25.1].map(x => {
    box(.66, .055, .22, x, wallHeight - .032, hallMid, walnut);
    box(.58, .041, .15, x, wallHeight - .075, hallMid, diffuser);
    return { x, y: 2.85, z: hallMid };
  });
  building = stairsGroup;
  box(.20, .12, .08, hallEnd - .055, .5, 1.9, diffuser);
  const stairFixture = { x: hallEnd - .35, y: .65, z: 1.9 };
  const lights = [0, 1].map(() => {
    const light = new THREE.PointLight(0xffd4a3, 0, 7);
    // Always in the scene and never hidden: changing the light count makes Three.js rebuild every shader.
    root.add(light);
    return light;
  });
  batches.push(auditoriumGroup);
  const aud = buildAuditorium(auditoriumGroup, {
    interact, sit,
    inRoom: p => houseZone(p.x, p.z) === "auditorium",
  });
  const audPortal = new THREE.Box3(
    new THREE.Vector3(AUDITORIUM.x2 - .1, 0, AUDITORIUM_DOOR.z - AUDITORIUM_DOOR.width / 2),
    new THREE.Vector3(AUDITORIUM_DOOR.x + .2, AUDITORIUM_DOOR.height, AUDITORIUM_DOOR.z + AUDITORIUM_DOOR.width / 2),
  );

  // The renderer still walks matrices for hidden groups during scene updates.
  // Cache the local transforms of architectural meshes and fixtures.
  const moving = new Set<THREE.Object3D>([...doors.map(door => door.hinge), ...aud.leaves]);
  for (const section of [group, bedroomDoor]) {
    section.traverse(object => {
      if (moving.has(object)) return;
      object.updateMatrix();
      object.matrixAutoUpdate = false;
    });
  }
  for (const { room, contents, interior } of doors) {
    contents.name = `${room.id} contents`;
    contents.position.set(room.x, 0, room.z);
    (interior ?? root).add(contents);
    room.build?.(contents);
  }
  aud.populate();

  const frustum = new THREE.Frustum();
  const projection = new THREE.Matrix4();
  const stairPortal = new THREE.Box3(
    new THREE.Vector3(stairLeft, -.25, hallNear - .18),
    new THREE.Vector3(hallEnd, wallHeight, hallNear + .18),
  );
  let wingVisible = false;

  function setLight(i: number, pos?: Positions, intensity = .85, color = 0xffd4a3, distance = 7) {
    const light = lights[i];
    light.intensity = 0;
    if (!pos) return;
    light.position.set(pos.x, pos.y, pos.z);
    light.color.setHex(color);
    light.distance = distance;
    light.intensity = intensity;
  }

  const nearest = [hallFixtures[0], hallFixtures[1]];
  function nearestFixtures(x: number) {
    let first = 0, second = 1;
    if (Math.abs(hallFixtures[second].x - x) < Math.abs(hallFixtures[first].x - x)) {
      first = 1;
      second = 0;
    }
    for (let i = 2; i < hallFixtures.length; i++) {
      const distance = Math.abs(hallFixtures[i].x - x);
      if (distance < Math.abs(hallFixtures[first].x - x)) {
        second = first;
        first = i;
      } else if (distance < Math.abs(hallFixtures[second].x - x)) {
        second = i;
      }
    }
    nearest[0] = hallFixtures[first];
    nearest[1] = hallFixtures[second];
  }

  const captureDim = [0, 0];

  const portalVisible = (door: typeof doors[number]) => door.angle > .025 && frustum.intersectsBox(door.portal);

  function view(camera: THREE.Camera, zone: HouseZone) {
    aud.update(camera, zone ?? "");
    setLight(0);
    setLight(1);
    const active = zone && zone !== "hall" && zone !== "stairs" && zone !== "auditorium" ? byId.get(zone) : undefined;
    const inHall = zone === "hall";
    const inAud = zone === "auditorium";
    if (!inAud) aud.cinema.pause();
    const onStairs = zone === "stairs";
    const outside = isBalcony(camera.position.x, camera.position.z);
    const legacy = !zone || zone === "L1";
    if (legacy && l1.angle <= .025) {
      l1.contents.visible = true;
      bedroomDoor.visible = true;
      group.visible = wingVisible = false;
      return true;
    }
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const audSeen = frustum.intersectsBox(audPortal);
    const showHall = inHall || (inAud && audSeen) || (onStairs && frustum.intersectsBox(stairPortal)) || !!(active && portalVisible(active)) || (outside && portalVisible(l1));
    const showStairs = onStairs || (showHall && frustum.intersectsBox(stairPortal));
    const showAud = inAud || (showHall && audSeen);
    hallGroup.visible = showHall;
    stairsGroup.visible = showStairs;
    auditoriumGroup.visible = showAud;
    aud.garage.visible = inAud && (camera.position.x < AUDITORIUM.x1 + 1 || aud.door.under() > .02);
    let nextRoom: typeof doors[number] | undefined;
    let bestDistance = Infinity;
    for (const door of doors) {
      if (door === l1) continue;
      const showRoom = door === active || (showHall && portalVisible(door));
      door.threshold.visible = door === active || showHall;
      if (door.interior) door.interior.visible = showRoom;
      if (showRoom && door !== active && door.intensity?.()) {
        const distance = camera.position.distanceToSquared(door.lightPos);
        if (distance < bestDistance) {
          bestDistance = distance;
          nextRoom = door;
        }
      }
    }
    bedroomDoor.visible = legacy || showHall;
    l1.contents.visible = legacy || (showHall && portalVisible(l1));
    wingVisible = showHall || showStairs || showAud || !!active?.interior;
    group.visible = wingVisible;
    if (!wingVisible) return legacy;
    nearestFixtures(camera.position.x);
    const near = nearest[0], next = nearest[1];
    if (active?.interior) {
      setLight(0, active.lightPos, active.intensity?.() ?? 0, 0xffb86b);
      setLight(1, showHall ? near : undefined);
    } else if (inAud) {
      const c = CONTROL_ROOMS[0], q = camera.position;
      if (q.x > c.x1 && q.x < c.x2 && q.z > c.z1 && q.z < c.z2 && q.y < 3.2) {
        // Studio: the pooled pair moves under the false ceiling, above the desk and the racks.
        const x = (c.x1 + c.x2) / 2, z = (c.z1 + c.z2) / 2;
        setLight(0, { x: x - 1.2, y: 2.7, z }, .9, 0xffe6c8, 8);
        setLight(1, { x: x + .6, y: 2.7, z }, .75, 0xffe6c8, 8);
      } else if (q.x < AUDITORIUM.x1) {
        setLight(0, GARAGE_LIGHTS[0], .7, 0xfff0d8, 24);
        setLight(1, GARAGE_LIGHTS[1], .6, 0xfff0d8, 24);
      } else {
        setLight(0, AUDITORIUM_LIGHTS[0], .55, 0xffb070, 26);
        setLight(1, AUDITORIUM_LIGHTS[1], .45, 0xffb070, 26);
      }
    } else if (onStairs) {
      setLight(0, stairFixture);
      setLight(1, showHall ? hallFixtures[5] : undefined);
    } else {
      setLight(0, near);
      if (nextRoom) setLight(1, nextRoom.lightPos, nextRoom.intensity?.(), 0xffb86b);
      else if (showAud) setLight(1, AUDITORIUM_LIGHTS[0], .55, 0xffb070, 26);
      else setLight(1, inHall ? next : undefined);
    }
    return legacy;
  }

  function walkable(x: number, z: number) {
    // Up on the tier, everything east of the seats is the roof door and the terrace behind it.
    if (audLevel() > TIER_Y - .3 && x > AUDITORIUM.x2 - .3) {
      return contains(TERRACE, x, z, playerMargin) || (aud.door.roof() > .85 && x <= TERRACE.x1 + playerMargin + .1 &&
        Math.abs(z - ROOF_DOOR.z) <= ROOF_DOOR.width / 2 - playerMargin);
    }
    if (contains(hall, x, z, playerMargin) || contains(stairs, x, z, playerMargin)) return true;
    if (rooms.some(r => contains(r, x, z, r.id === "L1" ? .4 : playerMargin))) return true;
    if (contains(GARAGE, x, z, playerMargin)) return !garageBlocked(x, z, playerMargin);
    // Tunnel from the platform under the screen to the garage.
    if (x > GARAGE.x2 - .1 && x < AUDITORIUM.x1 + playerMargin + .1 && Math.abs(z - TUNNEL.z) <= TUNNEL.half - playerMargin) return true;
    if (contains(AUDITORIUM, x, z, playerMargin)) return !isBlocked(x, z, playerMargin);
    // The sliding glass door only lets the player through once it is open.
    if (aud.door.open() > .85 && x >= AUDITORIUM.x2 - .3 && x <= hall.x1 + playerMargin + .1 &&
      Math.abs(z - AUDITORIUM_DOOR.z) <= AUDITORIUM_DOOR.width / 2 - playerMargin) return true;
    return doors.some(({ room, angle }) =>
      angle > 1.12 && Math.abs(x - room.doorX) <= doorWidth / 2 - playerMargin &&
      Math.abs(z - room.doorZ) <= .56);
  }

  return {
    batches,
    tracingLights: lights,
    view,
    inspectRoom(id: RoomId) {
      const door = byId.get(id);
      if (!door) return undefined;
      const { room, interior, contents } = door;
      return {
        id,
        center: { x: room.x, y: 0, z: room.z },
        bounds: { x1: room.x1, x2: room.x2, z1: room.z1, z2: room.z2, height: wallHeight },
        door: { open: !!state.interiorDoors[room.doorSlot], angle: door.angle },
        lightOn: !!(room.lightSlot === null ? state.room : state.interiorLights[room.lightSlot]),
        contentsVisible: interior ? wingVisible && interior.visible : contents.visible,
        authoredObjects: contents.children.map(object => object.name || object.type),
      };
    },
    hideFromBedroomCaptures() {
      group.visible = false;
      lights.forEach((light, i) => { captureDim[i] = light.intensity; light.intensity = 0; });
    },
    restoreView() {
      group.visible = wingVisible;
      lights.forEach((light, i) => { light.intensity = captureDim[i]; });
    },
    move(p: Positions, oldX: number, oldZ: number) {
      const fromExtension = oldZ > 3.6 || houseZone(oldX, oldZ) === "stairs" || houseZone(oldX, oldZ) === "auditorium" || oldX >= bayStarts[1];
      const entering = Math.abs(p.x - bedroom.doorX) < doorWidth / 2 &&
        p.z > 3.6 && walkable(p.x, p.z) && oldX < 4;
      if (!fromExtension && !entering) return false;
      if (walkable(p.x, p.z)) return true;
      if (!walkable(p.x, oldZ)) p.x = oldX;
      if (!walkable(p.x, p.z)) p.z = oldZ;
      return true;
    },
    step(player: Positions, dt: number) {
      aud.door.update(player, dt);
      doors.forEach(door => {
        const { room } = door;
        const inThreshold = Math.abs(player.x - room.doorX) < doorWidth / 2 &&
          Math.abs(player.z - room.doorZ) < .55;
        const target = state.interiorDoors[room.doorSlot] || inThreshold && door.angle > 1.12 ? 1.51 : 0;
        const remaining = target - door.angle;
        if (remaining === 0) return;
        door.angle = Math.abs(remaining) < .001 ? target : door.angle + remaining * Math.min(1, 7 * dt);
        door.hinge.rotation.y = -room.side * door.angle;
      });
    },
  };
}
