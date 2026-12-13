import * as THREE from "three";
import type { RoomId } from "./rooms";
import {
  AUDITORIUM, TIER_Y,
  buildAuditorium, floorAt, isBlocked,
} from "./rooms/auditorium";
import { ARCHIVE, createArchive } from "./rooms/mansion/archive";
import { buildElevator, liftLanding } from "./rooms/mansion/elevator";
import { EstateSun } from "./rooms/mansion/lighting";
import { buildMansion } from "./rooms/mansion";
import { BASEMENT_Y, LIFT, LIFT_PORTAL, cinemaLocal, cinemaWorld, placeCinema } from "./rooms/mansion/basement";
import { EYE, estateFloor, estateZone, SUITES, UPPER, within, type EstateZone, type Point } from "./rooms/mansion/layout";
import type { Interact, Seating } from "./rooms/mansion/kit";

const MARGIN = .28;
let activeFloor = 0;
let liftFloor = 0;
type HouseZone = EstateZone | "elevator" | "archive" | "auditorium" | null;

export function cinemaSurface(x: number, z: number, floor: number) {
  if (floor > BASEMENT_Y + TIER_Y + .3) return false;
  const q = cinemaLocal({ x, y: floor, z });
  return within(AUDITORIUM, q.x, q.z, -.10);
}

export function houseZone(x: number, z: number): HouseZone {
  if (within(LIFT, x, z)) return "elevator";
  if (activeFloor < BASEMENT_Y + .45 && within(ARCHIVE, x, z)) return "archive";
  if (cinemaSurface(x, z, activeFloor)) return "auditorium";
  return estateZone(x, z, activeFloor);
}

export function floorHeight(x: number, z: number, previous = activeFloor) {
  if (within(LIFT, x, z)) return (activeFloor = liftFloor);
  if (previous < BASEMENT_Y + .45 && within(ARCHIVE, x, z)) return (activeFloor = BASEMENT_Y);
  if (cinemaSurface(x, z, previous)) {
    const q = cinemaLocal({ x, y: previous, z });
    return (activeFloor = BASEMENT_Y + floorAt(q.x, q.z, q.y));
  }
  return (activeFloor = estateFloor(x, z, previous));
}

type Controls = { root: THREE.Scene; interact: Interact; sit?: (spot: Seating) => void };

export function createHouse({ root, interact, sit }: Controls) {
  const estate = new THREE.Group(), cinema = new THREE.Group();
  estate.name = "Glass mansion";
  cinema.name = "Underground auditorium";
  placeCinema(cinema);
  const liftShaft = new THREE.Group();
  liftShaft.name = "Rear salon lift";
  root.add(estate, cinema, liftShaft);
  const mansion = buildMansion(estate, interact, sit);
  const lift = buildElevator(liftShaft, mansion.materials, interact);
  const archive = createArchive(liftShaft, interact, lift);
  liftFloor = lift.height;
  const aud = buildAuditorium(cinema, {
    interact: (size, p, label, range, allowed, action) => {
      return interact([size[2], size[1], size[0]], cinemaWorld(p), label, range,
        player => cinemaSurface(player.x, player.z, player.y - EYE) && allowed(cinemaLocal(player)), action);
    },
    sit: sit && (spot => {
      const p = cinemaWorld(spot), out = cinemaWorld({ ...spot.out, y: 0 });
      sit({ ...spot, ...p, yaw: spot.yaw + Math.PI / 2,
        out: { x: out.x, z: out.z, yaw: spot.out.yaw + Math.PI / 2 } });
    }),
    inRoom: p => p.y > 0 && p.y < AUDITORIUM.height && within(AUDITORIUM, p.x, p.z, -.12),
  }, mansion.materials.stone);
  aud.populate();
  const localCamera = new THREE.PerspectiveCamera();
  const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);
  const daylight = new EstateSun(0xffdec2, 0);
  root.add(daylight);
  function view(camera: THREE.Camera, zone: HouseZone, day?: { sun: THREE.Color; strength: number; angle: number }) {
    const inCinema = zone === "auditorium", inArchive = zone === "archive";
    cinema.visible = inCinema || (zone === "elevator" && lift.atAuditorium);
    estate.visible = !inCinema && !inArchive && (zone !== "elevator" ||
      lift.clearPortal(0, LIFT.center, 0) || lift.clearPortal(UPPER, LIFT.center, 0));
    liftShaft.visible = !inCinema || (camera.position.z < LIFT_PORTAL + 4 && camera.position.y < BASEMENT_Y + 4);
    archive.view(inArchive);
    if (estate.visible) mansion.updateGarden(camera, day?.strength ?? 1);
    if (!inCinema) aud.cinema.pause();
    const local = cinemaLocal(camera.position);
    localCamera.projectionMatrix.copy(camera.projectionMatrix);
    localCamera.position.set(local.x, local.y, local.z);
    localCamera.quaternion.copy(camera.quaternion).premultiply(rotation);
    localCamera.updateMatrixWorld(true);
    aud.update(localCamera, zone ?? "");
    daylight.intensity = (day?.strength ?? 1) * .48;
    if (day) {
      daylight.color.copy(day.sun);
      daylight.position.set(35 * Math.cos(day.angle), 8 + 34 * Math.sin(day.angle), 26);
    }
  }

  function walkable(x: number, z: number, previous: Point) {
    const feet = previous.y - EYE;
    const q = cinemaLocal({ x, y: feet, z });
    const oldCinema = cinemaSurface(previous.x, previous.z, feet);
    const fromCabin = within(LIFT, previous.x, previous.z);
    const toCabin = within(LIFT, x, z);
    const fromArchive = feet < BASEMENT_Y + .45 && within(ARCHIVE, previous.x, previous.z);
    const land = liftLanding(feet);
    const frontOpen = () => land !== undefined && lift.clearPortal(land, x, MARGIN) &&
      (land !== BASEMENT_Y || aud.door.open() > .85);
    const rearOpen = () => land === BASEMENT_Y && lift.rearClear &&
      Math.abs(x - LIFT.center) < LIFT.opening / 2 - MARGIN;
    if (fromCabin || toCabin) {
      if (x < LIFT.x1 + MARGIN || x > LIFT.x2 - MARGIN) return false;
      if (fromCabin && toCabin) return (z >= LIFT.z1 + MARGIN || rearOpen()) &&
        (z <= LIFT_PORTAL - MARGIN || frontOpen());
      const otherZ = fromCabin ? z : previous.z;
      if (otherZ < LIFT.z1) return rearOpen();
      return otherZ > LIFT_PORTAL && frontOpen();
    }
    if (fromArchive) {
      if (z >= ARCHIVE.z2 - MARGIN && rearOpen()) return z < LIFT.z1 + .08;
      return within(ARCHIVE, x, z, MARGIN) &&
        !(x > LIFT.center + 2.32 && z > ARCHIVE.z1 + 1.95 && z < ARCHIVE.z2 + .18);
    }
    if (!oldCinema && land !== undefined && within(LIFT, x, z, -MARGIN) &&
      !(z > LIFT_PORTAL && frontOpen())) return false;
    if (oldCinema) {
      if (z <= LIFT_PORTAL + .43 && frontOpen()) return true;
      return within(AUDITORIUM, q.x, q.z, MARGIN) && !isBlocked(q.x, q.z, MARGIN);
    }
    return mansion.walkable(x, z, previous, MARGIN);
  }

  return {
    groups: [cinema, estate, liftShaft], estate, cinema, view,
    bedroomLighting: mansion.bedroomLighting,
    inspectRoom(id: RoomId) {
      const room = SUITES.find(s => s.id === id);
      return room && { ...room, floor: UPPER };
    },
    move(p: Point, oldX: number, oldZ: number) {
      const previous = { x: oldX, y: p.y, z: oldZ };
      if (walkable(p.x, p.z, previous)) return;
      if (!walkable(p.x, oldZ, previous)) p.x = oldX;
      if (!walkable(p.x, p.z, previous)) p.z = oldZ;
    },
    step(p: Point, dt: number) {
      lift.step(dt);
      liftFloor = lift.height;
      if (within(LIFT, p.x, p.z)) p.y = liftFloor + EYE;
      archive.step(p);
      aud.door.update(cinemaLocal(p), dt);
      mansion.step(p, dt);
    },
  };
}
