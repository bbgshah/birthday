import * as THREE from "three";
import { paint } from "../auditorium/tex";
import { AUDITORIUM } from "../auditorium/layout";
import { Batch, rboxG } from "../auditorium/prop";
import { BASEMENT_Y, LIFT, LIFT_PORTAL } from "./basement";
import type { Finish, Interact } from "./kit";
import { housePower } from "./power";
import { EYE, ROOF_Y, UPPER, within, type Point } from "./layout";

const WIDTH = LIFT.x2 - LIFT.x1;
const DEPTH = LIFT.z2 - LIFT.z1;
const CENTRE_Z = (LIFT.z1 + LIFT.z2) / 2;
const HEIGHT = 2.85;
export const REAR_KEYPAD = { x: LIFT.center + 1.30, y: 1.23, z: LIFT.z1 + .185 };
const STOPS = [
  { floor: ROOF_Y, name: "Roof terrace", label: "R" },
  { floor: UPPER, name: "Upper gallery", label: "1" },
  { floor: 0, name: "Ground floor", label: "G" },
  { floor: BASEMENT_Y, name: "Auditorium", label: "B" },
] as const;
type Floor = typeof STOPS[number]["floor"];

export function liftLanding(feet: number) {
  return STOPS.find(({ floor }) => Math.abs(floor - feet) < .45)?.floor;
}

export function buildElevator(root: THREE.Group, m: Finish, interact: Interact) {
  const shaft = new Batch(), cab = new THREE.Group(), body = new Batch();
  cab.name = "Polished silver elevator cabin";
  root.add(cab);
  const piece = (batch: Batch, w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) =>
    batch.add(rboxG(w, h, d, .016), mat, [x, y, z]);
  const { x1, x2, z1, z2, center, opening } = LIFT;
  const top = ROOF_Y + HEIGHT;
  const landingLamp = m.glow.clone();
  const powered = () => housePower.on("lift");
  const glow = () => landingLamp.color.setHex(powered() ? 0xe7b982 : 0x3d3430);
  housePower.listen(glow);
  function glass(x: number, y: number, z: number, width: number, height: number, yaw = 0) {
    shaft.add(new THREE.PlaneGeometry(width, height), m.glass, [x, y, z], [0, yaw, 0]);
  }
  for (const x of [x1, x2]) {
    glass(x, (top + BASEMENT_Y) / 2, CENTRE_Z, DEPTH, top - BASEMENT_Y, Math.PI / 2);
    for (const z of [z1, z2]) piece(shaft, .072, top - BASEMENT_Y, .072, x, (top + BASEMENT_Y) / 2, z, m.polishedSteel);
    piece(body, .09, HEIGHT, DEPTH - .12, x - Math.sign(x - center) * .07, HEIGHT / 2, CENTRE_Z, m.polishedSteel);
    body.rod([x - Math.sign(x - center) * .14, 1.02, z1 + .28], [x - Math.sign(x - center) * .14, 1.02, z2 - .28], .025, m.polishedSteel);
    piece(body, .048, .025, DEPTH - .44, x - Math.sign(x - center) * .19, HEIGHT - .1, CENTRE_Z, landingLamp);
  }
  for (const [bottom, end] of [[BASEMENT_Y, 0], [HEIGHT, top]]) {
    glass(center, (end + bottom) / 2, z1 - .1, WIDTH, end - bottom);
  }
  for (const side of [-1, 1]) {
    piece(shaft, (WIDTH - opening) / 2, HEIGHT, .20, center + side * (WIDTH + opening) / 4, HEIGHT / 2, z1 - .1, m.limestone);
  }
  // Start above the auditorium: its east wall shares this plane and would z-fight.
  const frontSpans = [[BASEMENT_Y + AUDITORIUM.height, 0], [HEIGHT, UPPER], [UPPER + HEIGHT, ROOF_Y]];
  for (const [bottom, end] of frontSpans) {
    glass(center, (end + bottom) / 2, z2 + .1, WIDTH, end - bottom);
  }
  piece(shaft, WIDTH + .2, .17, DEPTH + .18, center, top + .07, CENTRE_Z, m.polishedSteel);
  piece(body, WIDTH - .06, .16, DEPTH - .04, center, -.08, CENTRE_Z, m.polishedSteel);
  piece(body, WIDTH - .06, .13, DEPTH - .04, center, HEIGHT, CENTRE_Z, m.polishedSteel);
  const warmLight = new THREE.PointLight(0xffedda, 7, 4.6, 2);
  warmLight.position.set(center, 2.61, CENTRE_Z);
  cab.add(warmLight);
  housePower.listen(() => { warmLight.intensity = powered() ? 7 : 0; });

  const sign = (text: string) => new THREE.MeshBasicMaterial({ map: paint(384, 64, (c, w, h) => {
    c.fillStyle = "#323941";
    c.fillRect(0, 0, w, h);
    c.font = "600 27px system-ui";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#f3e6d3";
    c.fillText(text, w / 2, h / 2);
  }) });

  let height = 0, target: Floor = 0, origin: Floor = 0, time = 0, gate = 1, rear = 0, rearTarget = 0;
  let phase: "docked" | "closing" | "moving" | "opening" = "docked";
  const movers: { mesh: THREE.Group; floor: Floor | "cabin" | "archive"; side: number }[] = [];
  function doors(z: number, floor: Floor | "cabin" | "archive", parent: THREE.Group, y: number) {
    for (const side of [-1, 1]) {
      const leaf = new THREE.Group(), frame = new Batch();
      const width = opening / 2;
      piece(frame, width - .018, 2.7, .085, 0, 1.35, 0, m.polishedSteel);
      piece(frame, width - .11, 2.52, .020, 0, 1.37, -.051, m.polishedSteel);
      piece(frame, width - .11, 2.52, .020, 0, 1.37, .051, m.polishedSteel);
      frame.flush(leaf, "Silver lift leaf");
      leaf.position.set(center + side * width / 2, y, z);
      parent.add(leaf);
      movers.push({ mesh: leaf, floor, side });
    }
  }

  const inCabin = (p: Point) => within(LIFT, p.x, p.z);
  function request(floor: Floor) {
    if (!powered() || phase !== "docked" || target === floor) return;
    rearTarget = 0;
    origin = target;
    target = floor;
    phase = "closing";
  }
  ((window as any).SyncShared ??= {}).lift = {
    get: () => ({ stop: target, rearOpen: rearTarget === 1 }),
    set: ({ stop, rearOpen }: { stop: Floor; rearOpen?: boolean }) => {
      if (!powered()) return false;
      if (!STOPS.some(({ floor }) => floor === stop)) return;
      if (stop !== target && phase !== "docked") return false;
      request(stop);
      if (stop === 0 && rearOpen) {
        if (phase !== "docked") return false;
        rearTarget = 1;
      } else if (rearOpen === false) {
        rearTarget = 0;
      }
    },
  };

  doors(z2 - .06, "cabin", cab, 0);
  doors(z1 + .06, "archive", cab, 0);
  doors(z1 - .055, "archive", root, 0);
  for (const side of [-1, 1]) piece(body, (WIDTH - opening) / 2, HEIGHT, .08, center + side * (WIDTH + opening) / 4, HEIGHT / 2, z1 + .06, m.polishedSteel);
  piece(body, WIDTH, .15, .10, center, HEIGHT - .06, z1 + .06, m.polishedSteel);
  // Close the front beside and above the doors, so passing floors stay hidden while moving.
  for (const side of [-1, 1]) piece(body, (WIDTH - opening) / 2, HEIGHT, .08, center + side * (WIDTH + opening) / 4, HEIGHT / 2, z2 - .06, m.polishedSteel);
  piece(body, WIDTH, .15, .10, center, HEIGHT - .06, z2 - .06, m.polishedSteel);

  for (const { floor, name } of STOPS) {
    doors(LIFT_PORTAL + .055, floor, root, floor);
    for (const side of [-1, 1]) {
      piece(shaft, (WIDTH - opening) / 2, HEIGHT, .23, center + side * (WIDTH + opening) / 4, floor + HEIGHT / 2, z2, m.polishedSteel);
    }
    piece(shaft, WIDTH, .15, .18, center, floor + 2.79, z2, m.polishedSteel);
    piece(shaft, WIDTH, .16, .42, center, floor - .08, z2 + .18, m.marble);
    shaft.add(new THREE.PlaneGeometry(1.34, .22), sign(name), [center, floor + 2.99, z2 + .13]);
    piece(shaft, .22, .30, .09, center + 1.34, floor + 1.24, z2 + .16, m.polishedSteel);
    piece(shaft, .085, .085, .025, center + 1.34, floor + 1.24, z2 + .217, landingLamp);
    interact([.32, .42, .28], { x: center + 1.34, y: floor + 1.24, z: z2 + .20 }, `Call lift · ${name}`, 2.5,
      p => powered() && phase === "docked" && target !== floor && liftLanding(p.y - EYE) === floor && !inCabin(p), () => request(floor));
  }

  const { x: keypadX, y: keypadY, z: keypadZ } = REAR_KEYPAD;
  piece(body, .23, .30, .09, keypadX, keypadY, keypadZ - .055, m.polishedSteel);
  body.add(new THREE.PlaneGeometry(.17, .085), sign("L1 PIN"), [keypadX, keypadY + .05, keypadZ]);
  for (const dx of [-.046, 0, .046]) for (const dy of [-.06, -.02]) {
    piece(body, .025, .025, .016, keypadX + dx, keypadY + dy, keypadZ, landingLamp);
  }
  piece(shaft, .22, .30, .09, center + 1.28, 1.22, z1 - .17, m.polishedSteel);
  piece(shaft, .075, .075, .02, center + 1.28, 1.22, z1 - .223, landingLamp);
  const panelX = center + 1.30;
  piece(body, .43, .97, .14, panelX, 1.31, z2 - .22, m.polishedSteel);
  STOPS.forEach(({ floor, label, name }, index) => {
    const y = 1.64 - index * .22;
    body.add(new THREE.PlaneGeometry(.195, .10), sign(label), [panelX, y, z2 - .299], [0, Math.PI, 0]);
    for (const { floor: departure } of STOPS) {
      interact([.32, .16, .22], { x: panelX, y: departure + y, z: z2 - .34 }, `Go to ${name}`, 3.3,
        p => powered() && phase === "docked" && target === departure && departure !== floor && liftLanding(p.y - EYE) === departure && inCabin(p),
        () => request(floor));
    }
  });
  shaft.flush(root, "Glazed lift shaft and silver landings");
  body.flush(cab, "Silver cabin and floor selector");

  function updateDoors() {
    const served = phase === "closing" ? origin : target;
    for (const { mesh, floor, side } of movers) {
      const fraction = floor === "archive" ? rear : (floor === "cabin" || served === floor) && phase !== "moving" ? gate : 0;
      mesh.scale.x = 1 - .23 * fraction;
      mesh.position.x = center + side * (opening / 4 + .67 * fraction);
    }
  }
  updateDoors();
  return {
    get height() { return height; },
    get atAuditorium() { return phase === "docked" && target === BASEMENT_Y; },
    callGround() { request(0); },
    get atGround() { return phase === "docked" && target === 0; },
    get rearClear() { return rear > .96 && phase === "docked" && target === 0; },
    get rearFraction() { return rear; },
    get rearAccess() {
      if (!powered()) return "unpowered";
      if (phase !== "docked") return "moving";
      if (target !== 0) return "otherFloor";
      return rearTarget === 1 ? "unlocked" : "locked";
    },
    bindRearKeypad(open: () => void) {
      for (const { floor } of STOPS) {
        interact([.43, .49, .30], { ...REAR_KEYPAD, y: REAR_KEYPAD.y + floor }, "L1 keypad", 4.75,
          p => powered() && phase === "docked" && target === floor && liftLanding(p.y - EYE) === floor && inCabin(p), open);
      }
    },
    openRear(open: boolean) { rearTarget = open && powered() && phase === "docked" && target === 0 ? 1 : 0; },
    clearPortal(y: number, x: number, margin: number) {
      return phase === "docked" && target === y && Math.abs(x - center) < opening / 2 - margin;
    },
    step(dt: number) {
      if (phase === "docked" && rear === rearTarget) return;
      rear += Math.sign(rearTarget - rear) * Math.min(Math.abs(rearTarget - rear), dt * 1.3);
      if (phase === "closing") {
        gate = Math.max(0, gate - dt * 1.25);
        if (gate === 0 && rear === 0) { phase = "moving"; time = 0; }
      } else if (phase === "moving") {
        time = Math.min(1, time + dt / (3.4 + Math.abs(target - origin) * .2));
        height = THREE.MathUtils.lerp(origin, target, time * time * (3 - 2 * time));
        cab.position.y = height;
        if (time === 1) phase = "opening";
      } else if (phase === "opening") {
        gate = Math.min(1, gate + dt * 1.25);
        if (gate === 1) phase = "docked";
      }
      updateDoors();
    },
  };
}
