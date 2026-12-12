import * as THREE from "three";
import { HALL_FAR, HALL_NEAR, ROOM_HEIGHT, type RoomId } from "./rooms";
import {
  AUDITORIUM, AUDITORIUM_DOOR, AUDITORIUM_LIGHTS, GARAGE, GARAGE_LIGHTS, ROOF_DOOR, TERRACE, TIER_Y, TUNNEL,
  audLevel, buildAuditorium, floorAt, garageBlocked, isBlocked,
} from "./rooms/auditorium";
import { CONTROL_ROOMS } from "./rooms/auditorium/layout";
import { Batch, boxG, rboxG } from "./rooms/auditorium/prop";
import { buildMansion } from "./rooms/mansion";
import { CORE, EYE, estateFloor, estateZone, SUITES, within, type EstateZone, type Point } from "./rooms/mansion/layout";
import { WARM_INTERIOR } from "./rooms/mansion/daylight";
import type { Interact, Seating } from "./rooms/mansion/kit";

const BEDROOM = { x1: -4, x2: 4, z1: -4, z2: 4 };
const HALL = { x1: AUDITORIUM_DOOR.x, x2: CORE.x1 + .4, z1: HALL_NEAR, z2: HALL_FAR };
const DOOR_X = -3.02, DOOR_Z = 4.1, DOOR_WIDTH = 1.36, DOOR_HEIGHT = 2.25;
const MARGIN = .28;
export const bedroomOpening = [DOOR_X - DOOR_WIDTH / 2, DOOR_X + DOOR_WIDTH / 2, 0, DOOR_HEIGHT] as const;
const auditoriumBounds = { ...AUDITORIUM, x2: AUDITORIUM_DOOR.x + .1 };
const tunnelBounds = { x1: GARAGE.x2, x2: AUDITORIUM.x1, z1: TUNNEL.z - TUNNEL.half, z2: TUNNEL.z + TUNNEL.half };
let mansionFloor = 0;
type HouseZone = EstateZone | "L1" | "hall" | "auditorium" | null;

export function houseZone(x: number, z: number): HouseZone {
  if ((audLevel() > TIER_Y - .3 && mansionFloor === 0 && within(TERRACE, x, z, -.08)) ||
      within(auditoriumBounds, x, z, -.08) || within(GARAGE, x, z, -.08) || within(tunnelBounds, x, z, -.08)) return "auditorium";
  if (within(BEDROOM, x, z, -.13)) return "L1";
  if (within(HALL, x, z, -.08) && !within(CORE, x, z)) return "hall";
  return estateZone(x, z, mansionFloor);
}

export function floorHeight(x: number, z: number, previous?: number) {
  if ((previous !== undefined && previous >= TIER_Y - .3 && within(TERRACE, x, z)) || houseZone(x, z) === "auditorium") {
    mansionFloor = 0;
    if (within(GARAGE, x, z) || within(tunnelBounds, x, z)) return 0;
    return floorAt(x, z, previous);
  }
  return (mansionFloor = estateFloor(x, z, previous ?? mansionFloor));
}

type Controls = {
  root: THREE.Scene;
  floor: THREE.Material;
  state: { room: number; passageOpen: number };
  interact: Interact;
  doorSound: (pos: Point) => void;
  sit?: (spot: Seating) => void;
};

export function createHouse({ root, floor, state, interact, doorSound, sit }: Controls) {
  const group = new THREE.Group();
  group.name = "Mansion and west cinema pavilion";
  group.visible = false;
  root.add(group);
  const estate = new THREE.Group(), hall = new THREE.Group(), cinema = new THREE.Group();
  estate.name = "Mansion estate";
  cinema.name = "West cinema pavilion";
  group.add(estate, hall, cinema);
  const passage = new THREE.Group();
  passage.name = "L1 passage";
  root.add(passage);
  const mansion = buildMansion(estate, interact, sit);
  const aud = buildAuditorium(cinema, { interact, sit, inRoom: p => houseZone(p.x, p.z) === "auditorium" });
  aud.populate();

  const walnut = new THREE.MeshStandardMaterial({ color: 0x694631, roughness: .48 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xb58a4c, roughness: .34, metalness: .75 });
  const plaster = new THREE.MeshStandardMaterial({ color: 0xcfc4af, roughness: .84 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xeee1c7, roughness: .7 });
  const shell = new Batch();
  const mid = (HALL.x1 + HALL.x2) / 2, width = HALL.x2 - HALL.x1, span = HALL_FAR - HALL_NEAR;
  shell.add(boxG(width, .12, span), floor, [mid, -.06, 5.5]);
  shell.add(boxG(width, .16, span), plaster, [mid, ROOM_HEIGHT + .08, 5.5]);
  const threshold = new Batch();
  const [left, right] = bedroomOpening;
  for (const [a,b] of [[HALL.x1, left], [right, HALL.x2]]) {
    // L1 already provides the inner wall. The gallery has its own plaster face.
    shell.add(boxG(b - a, ROOM_HEIGHT, .2), plaster, [(a + b) / 2, ROOM_HEIGHT / 2, HALL_NEAR - .075]);
    shell.add(rboxG(b - a, .16, .24, .02), trim, [(a + b) / 2, .09, HALL_NEAR - .065]);
  }
  shell.add(boxG(width, ROOM_HEIGHT, .2), plaster, [mid, ROOM_HEIGHT / 2, HALL_FAR + .1]);
  shell.add(boxG(DOOR_WIDTH, ROOM_HEIGHT - DOOR_HEIGHT, .20), plaster,
    [DOOR_X, (ROOM_HEIGHT + DOOR_HEIGHT) / 2, HALL_NEAR - .075]);
  shell.flush(hall, "West gallery");
  threshold.add(boxG(DOOR_WIDTH, .105, .4), floor, [DOOR_X, -.052, DOOR_Z]);
  for (const x of [left, right]) threshold.add(rboxG(.08, DOOR_HEIGHT, .27, .023), trim, [x, DOOR_HEIGHT / 2, DOOR_Z]);
  threshold.add(rboxG(DOOR_WIDTH + .15, .084, .27, .023), trim, [DOOR_X, DOOR_HEIGHT, DOOR_Z]);
  threshold.flush(passage, "L1 casing");
  const hinge = new THREE.Group(), leaf = new Batch();
  hinge.position.set(left + .035, 0, DOOR_Z);
  const leafWidth = DOOR_WIDTH - .07;
  leaf.add(rboxG(leafWidth, DOOR_HEIGHT - .03, .065, .021), walnut, [leafWidth / 2, DOOR_HEIGHT / 2, 0]);
  for (const sign of [-1, 1]) leaf.rod([leafWidth - .22, 1.02, sign * .07], [leafWidth - .08, 1.02, sign * .07], .022, brass);
  leaf.flush(hinge, "L1 passage door");
  passage.add(hinge);
  let angle = 0;
  const doorPos = { x: DOOR_X, y: 1.12, z: DOOR_Z };
  interact([DOOR_WIDTH, DOOR_HEIGHT, .3], doorPos, "Passage door", 2.45,
    p => Math.abs(p.y - EYE) < .38 && Math.abs(p.z - DOOR_Z) < 1.8, () => {
      state.passageOpen = +!state.passageOpen;
      doorSound(doorPos);
    });

  const daylight = new THREE.DirectionalLight(0xffdec2, 0);
  daylight.position.set(25, 42, 31);
  root.add(daylight);
  const lights = [0, 1].map(() => {
    const light = new THREE.PointLight(0xffd9b3, 0, 23);
    root.add(light);
    return light;
  });
  const saved = [0, 0];
  const exterior = mansion.outside;
  estate.remove(exterior);
  group.add(exterior);
  const frustum = new THREE.Frustum(), projection = new THREE.Matrix4();
  const portal = new THREE.Box3(
    new THREE.Vector3(AUDITORIUM.x2 - .1, 0, AUDITORIUM_DOOR.z - AUDITORIUM_DOOR.width / 2),
    new THREE.Vector3(AUDITORIUM_DOOR.x + .2, AUDITORIUM_DOOR.height, AUDITORIUM_DOOR.z + AUDITORIUM_DOOR.width / 2),
  );
  const bedroomView = [
    new THREE.Box3(new THREE.Vector3(-1.2, .78, -4.15), new THREE.Vector3(1.2, 2.97, -3.98)),
    new THREE.Box3(new THREE.Vector3(3.98, .5, -.955), new THREE.Vector3(4.18, 2.99, 2.195)),
  ];
  let visible = false;

  function light(i: number, p: Point, intensity: number, color: number, distance: number) {
    const l = lights[i];
    l.position.set(p.x, p.y, p.z);
    l.intensity = intensity;
    l.color.setHex(color);
    l.distance = distance;
  }

  function view(camera: THREE.Camera, zone: HouseZone, day?: { sun: THREE.Color; strength: number; angle: number }) {
    aud.update(camera, zone ?? "");
    const p = camera.position, inAud = zone === "auditorium";
    if (!inAud) aud.cinema.pause();
    const bedroom = zone === "L1";
    const sunlight = day?.strength ?? 1;
    daylight.intensity = sunlight * (zone === "grounds" ? 1 : inAud || bedroom ? 0 : .21);
    if (day) {
      daylight.color.copy(day.sun);
      daylight.position.set(35 * Math.cos(day.angle), 8 + 34 * Math.sin(day.angle), 26);
    }
    frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    cinema.visible = inAud || ((zone === "hall" || zone === "foyer") && frustum.intersectsBox(portal));
    const gardenWindow = bedroom && frustum.intersectsBox(bedroomView[0]);
    const studyWindow = bedroom && frustum.intersectsBox(bedroomView[1]);
    estate.visible = bedroom ? studyWindow || angle > .35 : !inAud || frustum.intersectsBox(portal);
    exterior.visible = bedroom ? gardenWindow : estate.visible;
    visible = !bedroom || gardenWindow || studyWindow || angle > .35;
    group.visible = visible;
    aud.garage.visible = inAud && (p.x < AUDITORIUM.x1 + 1 || aud.door.under() > .02);
    for (const l of lights) l.intensity = 0;
    if (inAud) {
      const c = CONTROL_ROOMS.find(room => p.y < 3.2 && within(room, p.x, p.z));
      if (c) {
        const x = (c.x1 + c.x2) / 2, z = (c.z1 + c.z2) / 2;
        light(0, { x: x - 1.2, y: 2.7, z }, .9, 0xffe6c8, 8);
        light(1, { x: x + .6, y: 2.7, z }, .75, 0xffe6c8, 8);
      } else if (p.x < AUDITORIUM.x1) {
        light(0, GARAGE_LIGHTS[0], .7, 0xfff0d8, 24);
        light(1, GARAGE_LIGHTS[1], .6, 0xfff0d8, 24);
      } else {
        light(0, AUDITORIUM_LIGHTS[0], .55, 0xffb070, 26);
        light(1, AUDITORIUM_LIGHTS[1], .45, 0xffb070, 26);
      }
    } else if (zone === "hall") {
      light(0, { x: 0, y: 2.8, z: 5.5 }, .95, 0xffe4be, 9);
      if (cinema.visible) light(1, AUDITORIUM_LIGHTS[0], .55, 0xffb070, 26);
    } else if (!bedroom && zone !== "grounds") {
      const suite = SUITES.find(room => room.id === zone);
      const inRotunda = !suite && p.x > 11 && p.x < 25;
      const x = suite ? (suite.x1 + suite.x2) / 2 : inRotunda ? 18 : Math.max(7, Math.min(29, p.x));
      const z = suite ? (suite.z1 + suite.z2) / 2 : inRotunda ? 9.3 : p.z;
      const y = suite || inRotunda ? 7.65 : 3.6;
      light(0, { x, y, z }, inRotunda ? .61 : .55, WARM_INTERIOR.ceiling, inRotunda ? 17 : 11);
      light(1, { x: inRotunda ? 18 : x, y, z: inRotunda ? -.5 : z - 2.8 }, .36, WARM_INTERIOR.secondary, 14);
    }
    return bedroom;
  }

  function walkable(x: number, z: number, previous: Point) {
    const wasAud = houseZone(previous.x, previous.z) === "auditorium", next = houseZone(x, z);
    if (wasAud && audLevel() > TIER_Y - .3 && x > AUDITORIUM.x2 - .3) {
      return within(TERRACE, x, z, MARGIN) || (aud.door.roof() > .85 && x <= TERRACE.x1 + MARGIN + .1 &&
        Math.abs(z - ROOF_DOOR.z) <= ROOF_DOOR.width / 2 - MARGIN);
    }
    const cinemaEntry = Math.abs(z - AUDITORIUM_DOOR.z) < AUDITORIUM_DOOR.width / 2 - MARGIN &&
      x >= AUDITORIUM.x2 - .32 && x <= HALL.x1 + MARGIN + .14 && aud.door.open() > .85;
    if (cinemaEntry) return wasAud || houseZone(previous.x, previous.z) === "hall";
    if (next === "auditorium" || wasAud) {
      if (!wasAud) return false;
      if (within(GARAGE, x, z, MARGIN)) return !garageBlocked(x, z, MARGIN);
      if (x > GARAGE.x2 - .1 && x < AUDITORIUM.x1 + MARGIN + .1 &&
          Math.abs(z - TUNNEL.z) <= TUNNEL.half - MARGIN) return true;
      return within(AUDITORIUM, x, z, MARGIN) && !isBlocked(x, z, MARGIN);
    }

    const bedroomEntry = Math.abs(x - DOOR_X) < DOOR_WIDTH / 2 - MARGIN && Math.abs(z - DOOR_Z) < .55;
    const fromZone = houseZone(previous.x, previous.z);
    if (bedroomEntry && angle > 1.12 && Math.abs(previous.y - EYE) < .5 &&
        (fromZone === "L1" || fromZone === "hall" || (Math.abs(previous.z - DOOR_Z) < .55 &&
          Math.abs(previous.x - DOOR_X) < DOOR_WIDTH / 2 - MARGIN))) return true;
    if (next === "L1" || fromZone === "L1") return next === "L1" && within(BEDROOM, x, z, MARGIN);
    if (within(HALL, x, z, MARGIN)) return fromZone === "hall" || previous.x > CORE.x1 - .2;
    if (next === "hall" || fromZone === "hall") {
      return x > CORE.x1 - .34 && within(HALL, x, z, -.02) && mansion.walkable(x, z, previous, MARGIN);
    }
    if (x >= CORE.x1 - .38 && x < CORE.x1 + .75 && z >= HALL_NEAR + MARGIN && z <= HALL_FAR - MARGIN && Math.abs(previous.y - EYE) < .4) return mansion.walkable(x, z, previous, MARGIN);
    const protectedEdge = [BEDROOM, AUDITORIUM, GARAGE, HALL, tunnelBounds].some(b => within(b, x, z, -MARGIN));
    return !protectedEdge && mansion.walkable(x, z, previous, MARGIN);
  }

  return {
    groups: [hall, passage, cinema, estate, exterior],
    estateGroups: [estate, exterior, hall],
    batches: [hall, passage, cinema],
    tracingLights: lights,
    view,
    inspectRoom(id: RoomId) {
      if (id === "L1") return { id, name: "Main bedroom", bounds: BEDROOM, floor: 0, door: { open: !!state.passageOpen, angle } };
      const room = SUITES.find(s => s.id === id);
      return room && { ...room, floor: 4.2 };
    },
    hideFromBedroomCaptures() {
      group.visible = false;
      lights.forEach((l, i) => { saved[i] = l.intensity; l.intensity = 0; });
    },
    restoreView() {
      group.visible = visible;
      lights.forEach((l, i) => { l.intensity = saved[i]; });
    },
    move(p: Point, oldX: number, oldZ: number) {
      if (houseZone(oldX, oldZ) === "L1" && within(BEDROOM, p.x, p.z, MARGIN)) return false;
      const previous = { x: oldX, y: p.y, z: oldZ };
      if (walkable(p.x, p.z, previous)) return true;
      if (!walkable(p.x, oldZ, previous)) p.x = oldX;
      if (!walkable(p.x, p.z, previous)) p.z = oldZ;
      return true;
    },
    step(p: Point, dt: number) {
      aud.door.update(p, dt);
      mansion.step(p, dt);
      const crossing = Math.abs(p.x - DOOR_X) < DOOR_WIDTH / 2 && Math.abs(p.z - DOOR_Z) < .55;
      angle = THREE.MathUtils.damp(angle, state.passageOpen || (crossing && angle > 1.12) ? 1.51 : 0, 7, dt);
      hinge.rotation.y = -angle;
    },
  };
}
