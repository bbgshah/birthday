import { createMotion, travel } from "../motion";
import {AU} from "../../audio";
import * as THREE from "three";
import { paint } from "../auditorium/tex";
import { AUDITORIUM } from "../auditorium/layout";
import { Batch, rboxG } from "../auditorium/prop";
import { BASEMENT_Y, LIFT, LIFT_PORTAL } from "./basement";
import type { Finish, Interact } from "./kit";
import { housePower } from "./power";
import { EYE, UPPER, within, type Point } from "./layout";
import {LIFT_CABIN_HEIGHT,LIFT_LEAF,liftLeafPlacement} from "./lift-reflection-model.ts";

const WIDTH = LIFT.x2 - LIFT.x1;
const DEPTH = LIFT.z2 - LIFT.z1;
const CENTRE_Z = (LIFT.z1 + LIFT.z2) / 2;
const HEIGHT = LIFT_CABIN_HEIGHT;
export const REAR_KEYPAD = { x: LIFT.center + 1.35, y: 1.23, z: LIFT.z1 + .185 };
export const RETURN_BUTTON = { x: LIFT.center + 1.35, y: 1.16, z: LIFT.z1 - .25 };
const STOPS = [
  { floor: UPPER, name: "Upper gallery", label: "1", arrow: "↓" },
  { floor: 0, name: "Ground floor", label: "G", arrow: "↕" },
  { floor: BASEMENT_Y, name: "Auditorium", label: "B", arrow: "↑" },
] as const;
type Floor = typeof STOPS[number]["floor"];

export function liftLanding(feet: number) {
  return STOPS.find(({ floor }) => Math.abs(floor - feet) < .45)?.floor;
}

export function buildElevator(root: THREE.Group, m: Finish, interact: Interact) {
  const shaft = new Batch(), cab = new THREE.Group(), body = new Batch();
  cab.name = "Polished silver elevator cabin";
  cab.userData.liftCabinCapture=true;
  root.add(cab);
  const piece = (batch: Batch, w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) =>
    batch.add(rboxG(w, h, d, .016), mat, [x, y, z]);
  const { x1, x2, z1, z2, center, opening } = LIFT;
  const top = UPPER + HEIGHT;
  const steel = m.polishedSteel.clone();
  steel.roughnessMap = null;
  steel.roughness = .24;
  const cabinLamp = m.glow.clone();
  const powered = () => housePower.on("lift");
  function glass(x: number, y: number, z: number, width: number, height: number, yaw = 0) {
    shaft.add(new THREE.PlaneGeometry(width, height), m.glass, [x, y, z], [0, yaw, 0]);
  }
  for (const x of [x1, x2]) {
    glass(x, (top + BASEMENT_Y) / 2, CENTRE_Z, DEPTH, top - BASEMENT_Y, Math.PI / 2);
    for (const z of [z1, z2]) piece(shaft, .072, top - BASEMENT_Y, .072, x, (top + BASEMENT_Y) / 2, z, steel);
    piece(body, .09, HEIGHT, DEPTH - .12, x - Math.sign(x - center) * .07, HEIGHT / 2, CENTRE_Z, steel);
    body.rod([x - Math.sign(x - center) * .19, 1.02, z1 + .28], [x - Math.sign(x - center) * .19, 1.02, z2 - .28], .025, m.touchSteel);
    piece(body, .048, .025, DEPTH - .44, x - Math.sign(x - center) * .19, HEIGHT - .1, CENTRE_Z, cabinLamp);
  }
  for (const [bottom, end] of [[BASEMENT_Y, 0], [HEIGHT, top]]) {
    glass(center, (end + bottom) / 2, z1 - .1, WIDTH, end - bottom);
  }
  for (const side of [-1, 1]) {
    piece(shaft, (WIDTH - opening) / 2, HEIGHT, .20, center + side * (WIDTH + opening) / 4, HEIGHT / 2, z1 - .1, m.limestone);
  }
  // Start above the auditorium: its east wall shares this plane and would z-fight.
  const frontSpans = [[BASEMENT_Y + AUDITORIUM.height, 0], [HEIGHT, UPPER]];
  for (const [bottom, end] of frontSpans) {
    glass(center, (end + bottom) / 2, z2 + .1, WIDTH, end - bottom);
  }
  piece(shaft, WIDTH + .2, .17, DEPTH + .18, center, top + .07, CENTRE_Z, steel);
  piece(body, WIDTH - .06, .16, DEPTH - .04, center, -.08, CENTRE_Z, steel);
  piece(body, WIDTH - .06, .13, DEPTH - .04, center, HEIGHT, CENTRE_Z, steel);
  // Flush light tray and ribbed sliding thresholds.
  piece(body,WIDTH-.25,.055,DEPTH-.28,center,HEIGHT-.03,CENTRE_Z,m.iron);
  for (const side of [-1,1]) {
    piece(body,.065,.018,DEPTH-.67,center+side*1.19,HEIGHT-.065,CENTRE_Z,cabinLamp);
    piece(body,.026,.098,DEPTH-.29,center+side*1.52,.052,CENTRE_Z,m.steel);
    for (let i=0;i<4;i++) piece(body,opening,.009,.012,center,.005,CENTRE_Z+side*(DEPTH/2-.029-i*.029),m.steel);
    for (let i=-1;i<=1;i++) body.rod([center+side*1.515,1.02,CENTRE_Z+i*1.24],[center+side*1.46,1.02,CENTRE_Z+i*1.24],.019,m.hardware);
  }
  const warmLight = new THREE.PointLight(0xffedda, 7, 4.6, 2);
  warmLight.position.set(center, 2.61, CENTRE_Z);
  warmLight.userData.liftCabinLamp=true;
  cab.add(warmLight);


  let height = 0, target: Floor = 0, origin: Floor = 0, time = 0, gate = 1, rear = 0, rearTarget = 0;
  const frontSlide = createMotion(1, 1.14, 1.26), rearSlide = createMotion(0, 1.12, 1.24);
  let phase: "docked" | "closing" | "sealed" | "moving" | "levelling" | "opening" = "docked";
  // Separate cabin and landing tracks. Model only the exposed part of each
  // leaf plus a short overlap behind the jamb so it never exits the glass shaft.
  const {half,overlap,seam}=LIFT_LEAF;
  const leafGeometry = rboxG(half + overlap - seam, 2.698, .036, .005);
  const movers: { mesh: THREE.Mesh; floor: Floor | "cabin" | "archive"; side: number }[] = [];
  function doors(z: number, floor: Floor | "cabin" | "archive", parent: THREE.Group, y: number) {
    for (const side of [-1, 1]) {
      const mesh = new THREE.Mesh(leafGeometry, steel);
      mesh.name = "Lift door " + floor + (side < 0 ? " left" : " right");
      mesh.position.set(center, y + 1.35, z);
      if(parent===cab)mesh.userData.liftCabinLeafSide=side;
      parent.add(mesh);
      movers.push({ mesh, floor, side });
    }
  }

  // The status lamps are shared between each landing and its matching cabin key.
  const lamps = STOPS.map(() => new THREE.MeshBasicMaterial());
  const rearLamp = new THREE.MeshBasicMaterial();
  function indicators() {
    const on = powered();
    warmLight.intensity = on ? 7 : 0;
    cabinLamp.color.setHex(on ? 0xe7b982 : 0x3d3430);
    const idle = on ? 0x42464d : 0x151515;
    const arrived = 0x883336, requested = 0xff101c;
    STOPS.forEach(({ floor }, i) => {
      const selected = on && floor === target;
      lamps[i].color.setHex(selected ? phase === "docked" ? arrived : requested : idle);
    });
    rearLamp.color.setHex(on && rearTarget ? rear === 1 ? arrived : requested : idle);
  }
  housePower.listen(indicators);
  indicators();

  const edge = rboxG(.185,.126,.015,.007);
  function button(batch: Batch, x: number, y: number, z: number, facing: number,
                  label: string, lamp: THREE.MeshBasicMaterial) {
    const face = batch.frame(x, y, z, facing);
    // Thin stepped mounting plate underneath the existing illuminated
    // rectangular rim. Original glyph, feedback and hit area stay intact.
    face.add(rboxG(.195,.136,.009,.006),m.rubber,[0,0,-.014]);
    face.add(rboxG(.191,.132,.006,.005),m.iron,[0,0,-.010]);
    face.add(edge,lamp,[0,0,-.004]);
    face.add(rboxG(.169,.110,.012,.005),m.iron,[0,0,.005]);
    const glyph = new THREE.MeshBasicMaterial({ map: paint(128,128,(c,w,h) => {
      c.fillStyle = "#171d24";
      c.fillRect(0,0,w,h);
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "600 80px system-ui";
      c.fillStyle = "#faf6eb";
      c.fillText(label,w/2,h/2);
    }) });
    face.add(new THREE.PlaneGeometry(.092,.092), glyph, [0,0,.012]);
  }

  const inCabin = (p: Point) => within(LIFT, p.x, p.z);
  function request(floor: Floor) {
    if (!powered() || phase !== "docked" || target === floor) return;
    rearTarget = 0;
    origin = target;
    target = floor;
    phase = "closing";
    AU.lift({x:center,y:height+1.2,z:(z1+z2)/2},false);
    indicators();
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
        setRear(true);
      } else if (rearOpen === false) {
        setRear(false);
      }
    },
  };

  // Fine dark sensor faces on the existing jambs, inside the solid
  // side portions and behind the swept leaf plane. Visual only.
  for(const side of [-1,1])for(const z of [z1+.06,z2-.06]){
    const x=center+side*(opening/2+.025);
    piece(body,.023,2.17,.013,x,1.225,z,m.rubber);
    for(const y of [.34,1.225,2.12])piece(body,.014,.055,.015,x,y,z,m.iron);
  }
  doors(z2 - .06, "cabin", cab, 0);
  doors(z1 + .06, "archive", cab, 0);
  doors(z1 - .055, "archive", root, 0);
  for (const side of [-1, 1]) piece(body, (WIDTH - opening) / 2, HEIGHT, .08, center + side * (WIDTH + opening) / 4, HEIGHT / 2, z1 + .06, steel);
  piece(body, WIDTH, .15, .10, center, HEIGHT - .06, z1 + .06, steel);
  // Close the front beside and above the doors, so passing floors stay hidden while moving.
  for (const side of [-1, 1]) piece(body, (WIDTH - opening) / 2, HEIGHT, .08, center + side * (WIDTH + opening) / 4, HEIGHT / 2, z2 - .06, steel);
  piece(body, WIDTH, .15, .10, center, HEIGHT - .06, z2 - .06, steel);

  const panelX = center + (WIDTH + opening) / 4;
  const callY = 1.16, callZ = z2 + .165;
  piece(body, .227, .68, .032, panelX, 1.27, z2 - .118, m.iron);
  STOPS.forEach(({ floor, name, label, arrow }, index) => {
    doors(LIFT_PORTAL + .055, floor, root, floor);
    for (const side of [-1, 1]) {
      piece(shaft, (WIDTH - opening) / 2, HEIGHT, .23, center + side * (WIDTH + opening) / 4, floor + HEIGHT / 2, z2, steel);
    }
    piece(shaft, WIDTH, .19, .24, center, floor + 2.775, z2, steel);
    piece(shaft, WIDTH, .16, .42, center, floor - .09, z2 + .18, m.marble);
    piece(shaft, .218, .16, .03, panelX, floor + callY, z2 + .13, m.iron);
    button(shaft, panelX, floor + callY, callZ, 0, arrow, lamps[index]);
    interact([.34, .38, .09], { x: panelX, y: floor + callY, z: callZ }, `Call lift · ${name}`, 2.8,
      p => powered() && phase === "docked" && target !== floor && liftLanding(p.y - EYE) === floor && !inCabin(p), () => request(floor));

    const y = 1.48 - index * .21, z = z2 - .154;
    button(body, panelX, y, z, Math.PI, label, lamps[index]);
    for (const { floor: departure } of STOPS) {
      interact([.32, .20, .085], { x: panelX, y: departure + y, z }, `Go to ${name}`, 3.5,
        p => powered() && phase === "docked" && target === departure && departure !== floor && liftLanding(p.y - EYE) === departure && inCabin(p),
        () => request(floor));
    }
  });

  const { x: keypadX, y: keypadY, z: keypadZ } = REAR_KEYPAD;
  piece(body, .25, .35, .08, keypadX, keypadY, keypadZ - .045, m.iron);
  const pin = new THREE.MeshBasicMaterial({map: paint(256,96,c=>{
    c.fillStyle="#14191e";
    c.fillRect(0,0,256,96);
    c.font="600 54px system-ui";
    c.textAlign="center";
    c.fillStyle="#ffffff";
    c.fillText("L1 PIN",128,68);
  })});
  body.add(new THREE.PlaneGeometry(.21,.08), pin, [keypadX,keypadY+.088,keypadZ]);
  for (const dx of [-.057,0,.057]) for (const dy of [-.106,-.049,.008])
    piece(body,.036,.036,.014,keypadX+dx,keypadY+dy,keypadZ,rearLamp);
  const back = RETURN_BUTTON;
  piece(shaft,.218,.16,.03,back.x,back.y,back.z+.035,m.iron);
  button(shaft,back.x,back.y,back.z,Math.PI,"↔",rearLamp);
  shaft.flush(root, "Glazed lift shaft and silver landings");
  body.flush(cab, "Silver cabin and floor selector");

  // Visibility is independent of permission to cross. Keep the departure
  // visible until sealed and draw the destination before the first gap opens.
  function visibleLanding() {
    if (phase === "moving" || phase === "sealed") return undefined;
    return phase === "closing" ? origin : target;
  }
  function setRear(open: boolean) {
    const next = open && powered() && phase === "docked" && target === 0 ? 1 : 0;
    if (rearTarget === next) return;
    rearTarget = next;
    indicators();
  }
  const lastFraction=new WeakMap<THREE.Object3D,number>();
  function updateDoors() {
    const served = visibleLanding();
    cab.userData.liftFrontFraction=gate;cab.userData.liftRearFraction=rear;
    for (const { mesh, floor, side } of movers) {
      const fraction = floor === "archive" ? rear : (floor === "cabin" || served === floor) ? gate : 0;
      if(lastFraction.get(mesh)===fraction)continue;
      lastFraction.set(mesh,fraction);
      const pose=liftLeafPlacement(side,fraction);
      mesh.position.x=pose.x;mesh.scale.x=pose.scaleX;mesh.visible=pose.visible;
    }
  }
  updateDoors();
  return {
    get height() { return height; },
    get destinationFloor() { return target; },
    get visibleFloor() { return visibleLanding(); },
    callGround() { request(0); },
    get atGround() { return phase === "docked" && target === 0; },
    get rearClear() { return rear > .96 && phase === "docked" && target === 0; },
    get rearFraction() { return rear; },
    get frontFraction() { return gate; },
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
    openRear: setRear,
    clearPortal(y: number, x: number, margin: number) {
      return phase === "docked" && target === y && Math.abs(x - center) < opening / 2 - margin;
    },
    step(dt: number) {
      if (phase === "docked" && rear === rearTarget) return;
      if (!Number.isFinite(dt) || dt <= 0) return;
      dt = Math.min(dt, .05);
      const previousRear = rear;
      rear = rearSlide(rearTarget, dt);
      if (rear === 1 && previousRear !== 1) indicators();
      if (phase === "closing") {
        gate = frontSlide(0, dt);
        if (gate === 0 && rear === 0) { phase = "sealed"; time = 0; }
      } else if (phase === "sealed") {
        time += dt;
        if (time >= .16) { phase = "moving"; time = 0; }
      } else if (phase === "moving") {
        time = Math.min(1, time + dt / (3.4 + Math.abs(target - origin) * .2));
        height = THREE.MathUtils.lerp(origin, target, travel(time, .34));
        cab.position.y = height;
        if (time === 1) { phase = "levelling"; time = 0; }
      } else if (phase === "levelling") {
        time += dt;
        if (time >= .22) phase = "opening";
      } else if (phase === "opening") {
        gate = frontSlide(1, dt);
        if (gate === 1) { phase = "docked"; AU.lift({x:center,y:height+1.2,z:(z1+z2)/2},true); indicators(); }
      }
      updateDoors();
    },
  };
}
