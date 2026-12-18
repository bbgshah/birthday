import * as THREE from "three";
import type { RoomId } from "./rooms";
import {
  AUDITORIUM, TIER_Y,
  buildAuditorium, buildWing, floorAt, isBlocked, wingBlocked,
} from "./rooms/auditorium";
import { createArchive } from "./rooms/mansion/archive";
import { archiveSurface, inLegacyRoom, ORIGINAL_BALCONY, ORIGINAL_ROOM } from "./rooms/mansion/legacy-room/layout";
import { buildElevator, liftLanding } from "./rooms/mansion/elevator";
import { legacyView, shareHousePower } from "./rooms/mansion/power";
import { EstateSun } from "./rooms/mansion/lighting";
import { buildMansion } from "./rooms/mansion";
import { BASEMENT_Y, LIFT, LIFT_PORTAL, cinemaLocal, cinemaWorld, placeCinema } from "./rooms/mansion/basement";
import { EYE, estateFloor, estateZone, ROOF_Y, SUITES, UPPER, within, type EstateZone, type Point } from "./rooms/mansion/layout";
import type { Interact, Seating } from "./rooms/mansion/kit";

const MARGIN = .28;
let activeFloor = 0;
let liftFloor = 0;
let wingAccess = false;
type HouseZone = EstateZone | "L1" | "elevator" | "archive" | "auditorium" | null;

export function cinemaSurface(x: number, z: number, floor: number) {
  if (floor > BASEMENT_Y + TIER_Y + .3) return false;
  const q = cinemaLocal({ x, y: floor, z });
  return within(AUDITORIUM, q.x, q.z, -.10);
}

const groundArchive = (x: number, z: number, floor: number) => wingAccess && Math.abs(floor) < .45 && archiveSurface(x, z);

export function houseZone(x: number, z: number): HouseZone {
  if (within(LIFT, x, z)) return "elevator";
  if (groundArchive(x, z, activeFloor)) return inLegacyRoom(x, z) ? "L1" : "archive";
  if (cinemaSurface(x, z, activeFloor)) return "auditorium";
  return estateZone(x, z, activeFloor);
}

export function floorHeight(x: number, z: number, previous = activeFloor) {
  if (within(LIFT, x, z)) return (activeFloor = liftFloor);
  if (groundArchive(x, z, previous)) return (activeFloor = 0);
  if (cinemaSurface(x, z, previous)) {
    const q = cinemaLocal({ x, y: previous, z });
    return (activeFloor = BASEMENT_Y + floorAt(q.x, q.z, q.y));
  }
  return (activeFloor = estateFloor(x, z, previous));
}

type Controls = { root: THREE.Scene; interact: Interact; interactInside?: Interact; sit?: (spot: Seating) => void };

export function createHouse({ root, interact, interactInside = interact, sit }: Controls) {
  shareHousePower();
  const estate = new THREE.Group(), cinema = new THREE.Group();
  estate.name = "Glass mansion";
  cinema.name = "Underground auditorium";
  placeCinema(cinema);
  const liftShaft = new THREE.Group();
  liftShaft.name = "Rear salon lift";
  root.add(estate, cinema, liftShaft);
  const mansion = buildMansion(estate, interact, sit);
  const lift = buildElevator(liftShaft, mansion.materials, interact);
  const archive = createArchive(root, interact, lift, mansion.materials, interactInside, sit);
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
  }, mansion.materials.stone, mansion.materials.visionGlass);
  aud.populate();
  // The two control rooms stand on the roof terrace: the hall's local frame, lifted to roof level.
  const wingGroup = new THREE.Group();
  wingGroup.name = "Roof control rooms";
  wingGroup.position.set(cinema.position.x, ROOF_Y, cinema.position.z);
  wingGroup.rotation.y = cinema.rotation.y;
  estate.add(wingGroup);
  const roofWorld = (p: Point): Point => ({ ...cinemaWorld({ ...p, y: 0 }), y: p.y + ROOF_Y });
  const roofLocal = (p: Point): Point => ({ ...cinemaLocal({ ...p, y: 0 }), y: p.y - ROOF_Y });
  const wing = buildWing(wingGroup, {
    interact: (size, p, label, range, allowed, action) => interact([size[2], size[1], size[0]], roofWorld(p), label, range,
      player => player.y - EYE > ROOF_Y - .4 && allowed(roofLocal(player)), action),
  }, mansion.materials.stone);
  wing.populate(aud.cinema);
  const localCamera = new THREE.PerspectiveCamera();
  const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);
  const daylight = new EstateSun(0xffdec2, 0);
  root.add(daylight);
  function view(camera: THREE.Camera, zone: HouseZone, day?: { sun: THREE.Color; strength: number; angle: number }) {
    const inCinema = zone === "auditorium", inArchive = zone === "archive", inOriginal = zone === "L1";
    legacyView.value = Number(inOriginal);
    cinema.visible = inCinema || (zone === "elevator" && lift.atAuditorium);
    estate.visible = !inCinema && !inOriginal && (zone !== "elevator" ||
      lift.clearPortal(0, LIFT.center, 0) || lift.clearPortal(UPPER, LIFT.center, 0) || lift.clearPortal(ROOF_Y, LIFT.center, 0));
    archive.view(camera, inArchive, inOriginal, zone === "elevator");
    if (estate.visible && !inArchive && zone !== "roof") mansion.updateGarden(camera, day?.strength ?? 1);
    if (inCinema || zone === "roof") {
      const local = (inCinema ? cinemaLocal : roofLocal)(camera.position);
      localCamera.projectionMatrix.copy(camera.projectionMatrix);
      localCamera.position.set(local.x, local.y, local.z);
      localCamera.quaternion.copy(camera.quaternion).premultiply(rotation);
      localCamera.updateMatrixWorld(true);
      wing.update(localCamera, zone);
    } else {
      wing.update(camera, zone ?? "");
    }
    if (!inCinema && zone !== "roof") aud.cinema.pause();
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
    const fromArchive = groundArchive(previous.x, previous.z, feet);
    const land = liftLanding(feet);
    const frontOpen = () => land !== undefined && lift.clearPortal(land, x, MARGIN);
    const rearOpen = () => land === 0 && lift.rearClear &&
      Math.abs(x - LIFT.center) < LIFT.opening / 2 - MARGIN;
    if (fromCabin || toCabin) {
      if (x < LIFT.x1 + MARGIN || x > LIFT.x2 - MARGIN) return false;
      if (fromCabin && toCabin) return (z >= LIFT.z1 + MARGIN || rearOpen()) &&
        (z <= LIFT_PORTAL - MARGIN || frontOpen());
      const otherZ = fromCabin ? z : previous.z;
      if (otherZ < LIFT.z1) return (fromCabin || fromArchive) && rearOpen();
      return otherZ > LIFT_PORTAL && frontOpen();
    }
    if (fromArchive) {
      if (z >= LIFT.z1 - MARGIN && rearOpen()) return z < LIFT.z1 + .08;
      return archive.walkable(x, z, MARGIN);
    }
    if (!oldCinema && land !== undefined && within(LIFT, x, z, -MARGIN) &&
      !(z > LIFT_PORTAL && frontOpen())) return false;
    if (oldCinema) {
      if (z <= LIFT_PORTAL + .43 && frontOpen()) return true;
      return within(AUDITORIUM, q.x, q.z, MARGIN) && !isBlocked(q.x, q.z, MARGIN);
    }
    if (feet > ROOF_Y - .4) {
      const r = roofLocal({ x, y: feet, z });
      if (wingBlocked(r.x, r.z, MARGIN)) return false;
    }
    return mansion.walkable(x, z, previous, MARGIN);
  }

  return {
    groups: [cinema, estate, liftShaft, archive.landing], estate, cinema, liftShaft, view,
    bakeOccluders: mansion.bakeOccluders,
    get inWing() { return wingAccess; },
    restoreWing(x: number, z: number, floor: number, saved: boolean) {
      wingAccess = saved && Math.abs(floor) < .45 && archiveSurface(x, z);
    },
    setOccupied: archive.setOccupied,
    get legacyReady() { return archive.ready; },
    bedroomLighting: archive.bedroomLighting,
    inspectRoom(id: RoomId) {
      if (id === "L1") return { id, ...ORIGINAL_ROOM, floor: 0, balcony: ORIGINAL_BALCONY };
      const room = SUITES.find(s => s.id === id);
      return room && { ...room, floor: UPPER };
    },
    move(p: Point, oldX: number, oldZ: number) {
      const previous = { x: oldX, y: p.y, z: oldZ };
      if (!walkable(p.x, p.z, previous)) {
        if (!walkable(p.x, oldZ, previous)) p.x = oldX;
        if (!walkable(p.x, p.z, previous)) p.z = oldZ;
      }
      if (within(LIFT, p.x, p.z)) wingAccess = false;
      else if (within(LIFT, oldX, oldZ) && p.z < LIFT.z1 && archiveSurface(p.x, p.z)) wingAccess = true;
    },
    step(p: Point, dt: number) {
      lift.step(dt);
      liftFloor = lift.height;
      if (within(LIFT, p.x, p.z)) p.y = liftFloor + EYE;
      archive.step(p, dt, wingAccess);
      aud.door.update(cinemaLocal(p), dt);
      wing.door.update(roofLocal(p), dt);
      mansion.step(p, dt);
    },
  };
}
