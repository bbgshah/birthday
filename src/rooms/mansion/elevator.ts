import * as THREE from "three";
import { paint } from "../auditorium/tex";
import { Batch, rboxG } from "../auditorium/prop";
import { BASEMENT_Y, LIFT, LIFT_LOWER, LIFT_UPPER } from "./basement";
import type { Finish, Interact } from "./kit";
import { EYE, within, type Point } from "./layout";

const WIDTH = LIFT.x2 - LIFT.x1;
const DEPTH = LIFT.z2 - LIFT.z1;
const CENTRE_Z = (LIFT.z1 + LIFT.z2) / 2;
const CABIN_HEIGHT = 2.85;
const TRIP_SECONDS = 6.2;
type Stop = 0 | typeof BASEMENT_Y;

export function buildElevator(root: THREE.Group, m: Finish, interact: Interact) {
  const steel = m.steel, shaft = new Batch(), cab = new THREE.Group(), body = new Batch();
  cab.name = "Panoramic elevator cabin";
  root.add(cab);
  const piece = (batch: Batch, w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) =>
    batch.add(rboxG(w, h, d, .018), mat, [x, y, z]);

  const { x1, x2, z1, z2, center } = LIFT;
  for (const x of [x1, x2]) {
    piece(shaft, .25, 14.2, DEPTH, x + Math.sign(x - center) * .11, -7.1, CENTRE_Z, m.limestone);
    piece(shaft, .09, 17, .09, x, -5.4, CENTRE_Z, steel);
    shaft.add(new THREE.PlaneGeometry(DEPTH, 3.05), m.glass, [x, 1.53, CENTRE_Z], [0, Math.PI / 2, 0]);
    for (const z of [z1, z2]) piece(shaft, .11, 3.1, .11, x, 1.55, z, steel);
  }
  piece(shaft, WIDTH, 14.2, .19, center, -7.1, LIFT_UPPER.z - .09, m.limestone);
  piece(shaft, WIDTH, 13.4 - CABIN_HEIGHT, .21, center, (BASEMENT_Y + CABIN_HEIGHT) / 2, LIFT_LOWER.z + .08, m.limestone);
  piece(shaft, WIDTH + .2, .17, DEPTH + .18, center, 3.08, CENTRE_Z, steel);
  shaft.add(new THREE.PlaneGeometry(WIDTH, 2.94), m.glass, [center, 1.5, LIFT_LOWER.z]);
  piece(shaft, WIDTH, .15, .50, center, -.075, LIFT_UPPER.z - .23, m.marble);
  piece(shaft, WIDTH, .15, .35, center, BASEMENT_Y - .075, LIFT_LOWER.z + .13, m.marble);

  const landings = [{ y: 0 as Stop, ...LIFT_UPPER }, { y: BASEMENT_Y as Stop, ...LIFT_LOWER }];
  const wayfinding = ["CINEMA", "REAR SALON"].map(label => {
    const map = paint(256, 48, (c, w, h) => {
      c.fillStyle = "#25272c";
      c.fillRect(0, 0, w, h);
      c.font = "600 22px system-ui";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillStyle = "#ffe8bd";
      c.fillText(label, w / 2, h / 2);
    });
    return new THREE.MeshBasicMaterial({ map });
  });
  landings.forEach(({ y, z, normal }, i) => {
    shaft.add(new THREE.PlaneGeometry(1.1, .206), wayfinding[i],
      [center, y + 2.94, z + normal * .09], [0, normal < 0 ? Math.PI : 0, 0]);
  });
  const travelLight = new THREE.PointLight(0xffe6c2, 7, 4.5, 2);
  travelLight.position.set(center, 2.62, CENTRE_Z);
  cab.add(travelLight);
  piece(body, WIDTH - .06, .17, DEPTH - .04, center, -.085, CENTRE_Z, m.marble);
  piece(body, WIDTH - .06, .13, DEPTH - .04, center, CABIN_HEIGHT, CENTRE_Z, steel);
  for (const x of [x1 + .055, x2 - .055]) {
    body.add(new THREE.PlaneGeometry(DEPTH - .09, CABIN_HEIGHT - .14), m.glass,
      [x, CABIN_HEIGHT / 2, CENTRE_Z], [0, Math.PI / 2, 0]);
    body.rod([x, 1.04, z1 + .13], [x, 1.04, z2 - .13], .026, steel);
    for (const z of [z1 + .055, z2 - .055]) piece(body, .086, CABIN_HEIGHT, .082, x, CABIN_HEIGHT / 2, z, steel);
    piece(body, .04, .026, DEPTH - .35, x + Math.sign(center - x) * .15, 2.76, CENTRE_Z, m.glow);
  }

  let height = 0, target: Stop = 0, origin: Stop = 0, time = 0, gate = 1;
  let phase: "docked" | "closing" | "moving" | "opening" = "docked";
  const movers: { mesh: THREE.Group; y: Stop; sign: number }[] = [];
  function doors(z: number, y: Stop, cabinet: boolean) {
    for (const sign of [-1, 1]) {
      const panel = new THREE.Group(), frame = new Batch();
      const w = LIFT.opening / 2;
      frame.add(new THREE.PlaneGeometry(w - .025, 2.66), m.glass, [0, 1.37, 0]);
      for (const side of [-1, 1]) piece(frame, .043, 2.7, .054, side * (w - .039) / 2, 1.36, 0, steel);
      for (const h of [.04, 2.688]) piece(frame, w, .055, .065, 0, h, 0, steel);
      frame.flush(panel, "Lift sliding leaf");
      panel.position.set(center + sign * w / 2, cabinet ? 0 : y, z);
      movers.push({ mesh: panel, y, sign });
      (cabinet ? cab : root).add(panel);
    }
  }
  const atStop = (p: Point, y: Stop) => Math.abs(p.y - EYE - y) < .45;
  const inCabin = (p: Point) => within(LIFT, p.x, p.z, .08);
  function request(stop: Stop) {
    if (phase !== "docked" || target === stop) return;
    origin = target;
    target = stop;
    phase = "closing";
  }
  ((window as any).SyncShared ??= {}).lift = {
    get: () => ({ stop: target }),
    // Returns false while the lift is busy, so the request is retried.
    set: (v: { stop: Stop }) => { if (v.stop !== target && phase !== 'docked') return false; request(v.stop); },
  };
  for (const { y, z, normal } of landings) {
    doors(z + .045 * normal, y, false);
    doors(z - .045 * normal, y, true);
    for (const sign of [-1, 1]) {
      piece(shaft, .52, 2.87, .08, center + sign * 1.34, y + 1.435, z, steel);
    }
    piece(shaft, WIDTH, .13, .14, center, y + 2.78, z, steel);
    piece(shaft, .12, .20, .07, center + 1.33, y + 1.21, z + normal * .1, m.glow);
    piece(body, .15, .42, .085, center + 1.29, 1.3, z - normal * .14, steel);
    piece(body, .058, .058, .021, center + 1.29, 1.35, z - normal * .196, m.glow);
    interact([.34, .47, .24], { x: center + 1.33, y: y + 1.21, z: z + normal * .13 },
      y === 0 ? "Call lift in rear salon" : "Call elevator at cinema", 2.5,
      p => phase === "docked" && target !== y && atStop(p, y) && !inCabin(p), () => request(y));
    // The active cabin control belongs to the door ahead of the entering passenger.
    const destination = y === 0 ? LIFT_LOWER : LIFT_UPPER;
    body.add(new THREE.PlaneGeometry(.46, .086), wayfinding[y === 0 ? 0 : 1],
      [center + 1.29, 1.58, destination.z - destination.normal * .19],
      [0, destination.normal > 0 ? Math.PI : 0, 0]);
    interact([.5, .72, .34], { x: center + 1.29, y: y + 1.29, z: destination.z - destination.normal * .23 },
      y === 0 ? "Ride to the auditorium" : "Ride to the rear salon", 3.9,
      p => phase === "docked" && target === y && atStop(p, y) && inCabin(p),
      () => request(y === 0 ? BASEMENT_Y : 0));
  }
  shaft.flush(root, "Glass elevator shaft and landings");
  body.flush(cab, "Elevator finishes");

  function setDoors() {
    for (const { mesh, y, sign } of movers) {
      const served = phase === "closing" ? origin : target;
      const fraction = served === y && phase !== "moving" ? gate : 0;
      const travel = .67 * fraction;
      mesh.scale.x = 1 - .23 * fraction;
      mesh.position.x = center + sign * (LIFT.opening / 4 + travel);
    }
  }
  setDoors();
  return {
    get height() { return height; },
    clearPortal(y: Stop, x: number, margin: number) {
      return phase === "docked" && target === y && Math.abs(x - center) < LIFT.opening / 2 - margin;
    },
    step(dt: number) {
      if (phase === "docked") return;
      if (phase === "closing") {
        gate = Math.max(0, gate - dt * 1.25);
        if (gate === 0) { phase = "moving"; time = 0; }
      } else if (phase === "moving") {
        time = Math.min(1, time + dt / TRIP_SECONDS);
        const ease = time * time * (3 - 2 * time);
        height = THREE.MathUtils.lerp(origin, target, ease);
        cab.position.y = height;
        if (time === 1) phase = "opening";
      } else {
        gate = Math.min(1, gate + dt * 1.25);
        if (gate === 1) phase = "docked";
      }
      setDoors();
    },
  };
}
