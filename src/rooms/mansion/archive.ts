import * as THREE from "three";
import { Batch, rboxG } from "../auditorium/prop";
import { paint } from "../auditorium/tex";
import { ORIGINAL_DOOR, ORIGINAL_LANDING, ORIGINAL_ROOM } from "./archive-layout";
import { bakeFixture } from "./light-fixtures";
import { LIFT } from "./basement";
import { REAR_KEYPAD } from "./elevator";
import type { Interact, Finish, Seating } from "./kit";
import { EYE, within, type Point } from "./layout";
import { buildOriginalRoom } from "./original-room";

type Lift = { atGround: boolean; rearFraction: number; openRear(open: boolean): void; callGround(): void };

export function createArchive(root: THREE.Scene, interact: Interact, lift: Lift, materials: Finish, sit?: (spot: Seating) => void) {
  const { x, z, width } = ORIGINAL_DOOR;
  const landing = new THREE.Group(), room = new THREE.Group(), shell = new THREE.Group();
  landing.name = "Original L1 lift landing";
  room.name = "Original L1 interior";
  shell.name = "Original L1 extension";
  root.add(landing, room, shell);
  const furniture = buildOriginalRoom(room, materials, interact, sit);
  const parts = new Batch(), outside = new Batch(), leaf = new Batch(), pivot = new THREE.Group();
  landing.add(pivot);
  pivot.position.set(x - width / 2, 0, z);
  const stone = materials.limestone;
  const front = LIFT.z1, middle = (front + z) / 2;
  const depth = front - z;
  const landingWidth = ORIGINAL_LANDING.x2 - ORIGINAL_LANDING.x1;
  const panel = (batch: Batch, w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) =>
    batch.add(new THREE.BoxGeometry(w, h, d), mat, [x, y, z]);

  panel(parts, landingWidth, .18, depth, x, -.09, middle, materials.marble);
  panel(parts, landingWidth, .17, depth, x, 2.94, middle, stone);
  for (const edge of [ORIGINAL_LANDING.x1, ORIGINAL_LANDING.x2]) {
    panel(parts, .16, 2.85, depth, edge, 1.425, middle, stone);
  }
  for (const side of [-1, 1]) {
    const span = (landingWidth - width) / 2;
    panel(parts, span, 2.85, .18, x + side * (width + span) / 2, 1.425, z, stone);
    panel(parts, .078, 2.46, .135, x + side * width / 2, 1.23, z + .03, materials.walnut);
    leaf.add(rboxG(.19, .043, .06, .012), materials.brass, [width - .17, 1.12, side * .074]);
  }
  panel(parts, width, .405, .18, x, 2.65, z, stone);
  panel(parts, width + .09, .076, .135, x, 2.47, z + .03, materials.walnut);
  leaf.add(rboxG(width - .061, 2.4, .081, .017), materials.walnut, [width / 2, 1.225, 0]);
  const plaque = new THREE.MeshBasicMaterial({ map: paint(176, 54, (c, w, h) => {
    c.fillStyle = "#302d32";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#fff3df";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = "600 30px system-ui";
    c.fillText("L1", w / 2, h / 2);
  }) });
  parts.add(new THREE.PlaneGeometry(.43, .13), plaque, [x, 2.66, z + .10]);
  leaf.flush(pivot, "Original L1 entrance door");
  parts.flush(landing, "Stone rear landing");

  const { x1, x2, z1, z2 } = ORIGINAL_ROOM;
  for (const edge of [x1 - .1, x2 + .1]) panel(outside, .20, 3.42, 8.2, edge, 1.71, (z1 + z2) / 2, stone);
  panel(outside, 8.4, 3.42, .20, (x1 + x2) / 2, 1.71, z1 - .1, stone);
  for (const [left, right] of [[x1, x - width / 2], [x + width / 2, x2]]) {
    panel(outside, right - left, 3.42, .17, (left + right) / 2, 1.71, z2 + .091, stone);
  }
  panel(outside, 8.42, .16, 8.42, (x1 + x2) / 2, 3.49, (z1 + z2) / 2, materials.iron);
  outside.flush(shell, "L1 exterior envelope");

  const light = bakeFixture(new THREE.PointLight(0xffe0bf, 18, 3.9), "fixed");
  light.position.set(x, 2.68, middle);
  landing.add(light);

  const dialog = document.createElement("dialog");
  dialog.className = "party-dialog lift-pin-dialog";
  dialog.setAttribute("aria-labelledby", "lift-pin-heading");
  dialog.innerHTML = `<form><h2 id="lift-pin-heading">Enter L1 PIN</h2>
    <input aria-label="Four-digit PIN" inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]{4}" autofocus required>
    <p role="status"></p><button type="submit">Unlock</button>
    <button type="button">Back</button></form>`;
  document.body.append(dialog);
  const form = dialog.querySelector("form")!;
  const pin = dialog.querySelector("input")!;
  const status = dialog.querySelector<HTMLElement>("[role=status]")!;
  dialog.querySelector<HTMLButtonElement>("[type=button]")!.onclick = () => dialog.close();
  dialog.addEventListener("keydown", event => event.stopPropagation());
  form.onsubmit = event => {
    event.preventDefault();
    if (pin.value !== "0201") {
      status.textContent = "Wrong code";
      pin.select();
      return;
    }
    if (!lift.atGround) {
      status.textContent = "The lift must be stopped at G.";
      return;
    }
    lift.openRear(true);
    dialog.close();
  };

  let angle = 0, requested = false, entered = false, returning = false;
  ((window as any).SyncShared ??= {})["door:original-L1"] = {
    get: () => ({ open: requested }),
    set: ({ open }: { open: boolean }) => { requested = open === true; },
  };
  const onGround = (p: Point) => Math.abs(p.y - EYE) < .45;
  const inLanding = (p: Point) => onGround(p) && within(ORIGINAL_LANDING, p.x, p.z);
  const inRoom = (p: Point) => onGround(p) && within(ORIGINAL_ROOM, p.x, p.z);
  interact([width, 2.42, .36], { x, y: 1.23, z }, "Original L1 door", 2.8,
    p => inLanding(p) || inRoom(p), () => { requested = !requested; });
  // The keypad must be reachable from the front corners of the 3.65 m deep cabin.
  interact([.43, .49, .30], REAR_KEYPAD, "Enter L1 PIN", 4.75,
    p => lift.atGround && lift.rearFraction === 0 && onGround(p) && within(LIFT, p.x, p.z),
    () => {
      if (dialog.open) return;
      if (document.pointerLockElement) document.exitPointerLock();
      pin.value = "";
      status.textContent = "";
      dialog.showModal();
      pin.focus();
    });
  interact([.34, .45, .27], { x: x + 1.28, y: 1.22, z: front - .22 },
    "Return to lift", 2.8, inLanding, () => { returning = true; });

  return {
    room, landing, shell, bedroomLighting: furniture.bedroomLighting,
    view(inLanding: boolean, inRoom: boolean, inCabin: boolean) {
      landing.visible = inLanding || inRoom || (inCabin && lift.rearFraction > 0);
      room.visible = inRoom || (inLanding && angle > .12) || (inCabin && lift.rearFraction > 0 && angle > .12);
    },
    walkable(px: number, pz: number, margin: number) {
      if (Math.abs(pz - z) < margin) return angle > 1.39 && Math.abs(px - x) < width / 2 - margin;
      if (within(ORIGINAL_LANDING, px, pz, margin)) return true;
      return within(ORIGINAL_ROOM, px, pz, margin) && !furniture.blocks.some(b => within(b, px, pz, -margin));
    },
    step(player: Point, dt: number) {
      const crossing = Math.abs(player.z - z) < .5 && onGround(player) && Math.abs(player.x - x) < width / 2 + .1;
      const target = requested || (crossing && angle > 1.39) ? 1.55 : 0;
      if (angle !== target) {
        angle = Math.abs(target - angle) < .001 ? target : THREE.MathUtils.damp(angle, target, 10, dt);
        pivot.rotation.y = angle;
      }
      if (inLanding(player) || inRoom(player)) {
        entered = true;
        if (!returning) return;
        if (lift.atGround) {
          returning = false;
          lift.openRear(true);
        } else {
          lift.callGround();
        }
      } else if (entered) {
        entered = false;
        returning = false;
        requested = false;
        lift.openRear(false);
      }
    },
  };
}
