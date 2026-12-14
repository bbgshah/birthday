import * as THREE from "three";
import { Batch, rboxG } from "../auditorium/prop";
import { paint } from "../auditorium/tex";
import {
  inLegacyRoom, legacyWalkable, ORIGINAL_BALCONY, ORIGINAL_DOOR, ORIGINAL_LANDING, ORIGINAL_ROOM,
} from "./legacy-room/layout";
import { bakeFixture } from "./light-fixtures";
import { LIFT } from "./basement";
import { REAR_KEYPAD, type buildElevator } from "./elevator";
import type { Interact, Finish, Seating } from "./kit";
import { EYE, within, type Point } from "./layout";


type Lift = Pick<ReturnType<typeof buildElevator>, "height" | "atGround" | "rearFraction" | "rearAccess" | "bindRearKeypad" | "openRear" | "callGround">;

export function createArchive(root: THREE.Scene, interact: Interact, lift: Lift, materials: Finish, interactInside: Interact, sit?: (spot: Seating) => void) {
  const { x, z, width } = ORIGINAL_DOOR;
  const landing = new THREE.Group(), shell = new THREE.Group();
  landing.name = "Original L1 lift landing";
  shell.name = "Original L1 extension";
  root.add(landing, shell);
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
    leaf.add(rboxG(.19, .043, .06, .012), materials.hardware, [width - .17, 1.12, side * .074]);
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

  const threshold = new THREE.Mesh(new THREE.PlaneGeometry(width, 2.46),
    new THREE.MeshBasicMaterial({ color: 0x6d465b }));
  threshold.position.set(x, 1.23, z - .11);
  landing.add(threshold);

  const { x1, x2, z1, z2 } = ORIGINAL_ROOM;
  for (const edge of [x1 - .1, x2 + .1]) panel(outside, .20, 3.42, 8.2, edge, 1.71, (z1 + z2) / 2, stone);
  panel(outside, 8.4, 3.42, .20, (x1 + x2) / 2, 1.71, z1 - .1, stone);
  for (const [left, right] of [[x1, x - width / 2], [x + width / 2, x2]]) {
    panel(outside, right - left, 3.42, .17, (left + right) / 2, 1.71, z2 + .091, stone);
  }
  panel(outside, 8.42, .16, 8.42, (x1 + x2) / 2, 3.49, (z1 + z2) / 2, materials.iron);
  const balcony = ORIGINAL_BALCONY;
  const balconyWidth = balcony.x2 - balcony.x1, balconyDepth = balcony.z2 - balcony.z1;
  const bx = (balcony.x1 + balcony.x2) / 2, bz = (balcony.z1 + balcony.z2) / 2;
  panel(outside, .20, 3.42, balconyDepth + .24, balcony.x2, 1.71, bz, stone);
  for (const edge of [balcony.z1, balcony.z2]) {
    panel(outside, balconyWidth, 3.42, .20, bx, 1.71, edge, stone);
  }
  panel(outside, balconyWidth, .16, balconyDepth + .24, bx, 3.49, bz, materials.iron);
  outside.flush(shell, "L1 exterior envelope");

  const light = bakeFixture(new THREE.PointLight(0xffe0bf, 18, 3.9), "fixed");
  light.position.set(x, 2.68, middle);
  landing.add(light);

  const dialog = document.createElement("dialog");
  dialog.className = "party-dialog lift-pin-dialog";
  dialog.setAttribute("aria-labelledby", "lift-pin-heading");
  dialog.innerHTML = `<form><h2 id="lift-pin-heading">L1 lift access</h2>
    <input aria-label="Four-digit PIN" inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]{4}" required>
    <p role="status"></p><button type="submit">Unlock</button>
    <button type="button" data-go-ground>Go to G</button>
    <button type="button" data-close>Back</button></form>`;
  document.body.append(dialog);
  const form = dialog.querySelector("form")!;
  const pin = dialog.querySelector("input")!;
  const status = dialog.querySelector<HTMLElement>("[role=status]")!;
  const unlock = dialog.querySelector<HTMLButtonElement>("[type=submit]")!;
  const ground = dialog.querySelector<HTMLButtonElement>("[data-go-ground]")!;
  dialog.querySelector<HTMLButtonElement>("[data-close]")!.onclick = () => dialog.close();
  dialog.addEventListener("keydown", event => event.stopPropagation());

  const wake = document.getElementById("wake");
  const keypadTap = document.createElement("button");
  keypadTap.type = "button";
  keypadTap.className = "lift-keypad-tap";
  keypadTap.tabIndex = -1;
  keypadTap.setAttribute("aria-label", "Open L1 keypad");
  keypadTap.hidden = true;
  wake?.append(keypadTap);

  let displayedAccess: Lift["rearAccess"] | undefined;
  function refreshDialog() {
    const access = lift.rearAccess;
    if (displayedAccess === access) return;
    displayedAccess = access;
    pin.hidden = unlock.hidden = access !== "locked";
    pin.disabled = access !== "locked";
    ground.hidden = access !== "otherFloor";
    status.textContent = {
      moving: "Wait for the lift to stop.",
      otherFloor: "The L1 entrance is behind the lift at G.",
      unlocked: "The rear doors are unlocked.",
      locked: "",
    }[access];
  }
  function openKeypad() {
    if (dialog.open) return;
    if (document.pointerLockElement) document.exitPointerLock();
    pin.value = "";
    displayedAccess = undefined;
    refreshDialog();
    dialog.showModal();
    if (!pin.hidden) pin.focus();
  }
  keypadTap.onclick = openKeypad;
  lift.bindRearKeypad(openKeypad);
  ground.onclick = () => {
    if (lift.rearAccess !== "otherFloor") return;
    lift.callGround();
    // Keep the popup available as the cab travels and switches to PIN entry at G.
    refreshDialog();
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (lift.rearAccess !== "locked") {
      refreshDialog();
      return;
    }
    if (pin.value !== "0201") {
      status.textContent = "Wrong code";
      pin.select();
      return;
    }
    lift.openRear(true);
    dialog.close();
  };

  const keypadTopLeft = new THREE.Vector3(), keypadBottomRight = new THREE.Vector3();
  const keypadView = new THREE.Vector3();
  function positionKeypadTap(camera: THREE.Camera, visible: boolean) {
    if (!visible || !wake || !(camera instanceof THREE.PerspectiveCamera) || document.pointerLockElement) {
      keypadTap.hidden = true;
      return;
    }
    const { x, y, z } = REAR_KEYPAD;
    keypadView.set(x, y + lift.height, z).applyMatrix4(camera.matrixWorldInverse);
    if (keypadView.z >= -camera.near) {
      keypadTap.hidden = true;
      return;
    }
    const width = wake.clientWidth, height = wake.clientHeight;
    keypadTopLeft.set(x - .12, y + lift.height + .16, z).project(camera);
    keypadBottomRight.set(x + .12, y + lift.height - .16, z).project(camera);
    const left = Math.min(keypadTopLeft.x, keypadBottomRight.x);
    const right = Math.max(keypadTopLeft.x, keypadBottomRight.x);
    const top = Math.max(keypadTopLeft.y, keypadBottomRight.y);
    const bottom = Math.min(keypadTopLeft.y, keypadBottomRight.y);
    const inView = right >= -1 && left <= 1 && top >= -1 && bottom <= 1;
    keypadTap.hidden = !inView;
    if (!inView) return;
    keypadTap.style.left = `${(left + right + 2) * width / 4}px`;
    keypadTap.style.top = `${(2 - top - bottom) * height / 4}px`;
    keypadTap.style.width = `${Math.max(48, (right - left) * width / 2 + 12)}px`;
    keypadTap.style.height = `${Math.max(48, (top - bottom) * height / 2 + 12)}px`;
  }

  let angle = 0, requested = false, entered = false, returning = false;
  ((window as any).SyncShared ??= {})["door:original-L1"] = {
    get: () => ({ open: requested }),
    set: ({ open }: { open: boolean }) => { requested = open === true; },
  };
  const onGround = (p: Point) => Math.abs(p.y - EYE) < .45;
  const inLanding = (p: Point) => onGround(p) && within(ORIGINAL_LANDING, p.x, p.z);
  const inRoom = (p: Point) => onGround(p) && inLegacyRoom(p.x, p.z);
  interact([width, 2.42, .36], { x, y: 1.23, z }, "Original L1 door", 2.8,
    p => inLanding(p) || inRoom(p), () => { requested = !requested; });
  interact([.34, .45, .27], { x: x + 1.28, y: 1.22, z: front - .22 },
    "Return to lift", 2.8, inLanding, () => { returning = true; });

  let occupied = false;
  let content: ReturnType<typeof import("./legacy-room/interior").buildLegacyRoom> | undefined;
  let loading = false, rugRequest: AbortController | undefined;

  function attachRoom() {
    if (!content) return;
    root.add(content.root);
    threshold.visible = false;
    rugRequest = new AbortController();
    void content.loadRug(rugRequest.signal);
  }

  return {
    landing, shell,
    get ready() { return content?.root.parent === root; },
    setOccupied(next: boolean) {
      if (occupied === next) return;
      occupied = next;
      if (!occupied) {
        rugRequest?.abort();
        rugRequest = undefined;
        content?.root.removeFromParent();
        threshold.visible = true;
        return;
      }
      if (content) {
        attachRoom();
      } else if (!loading) {
        loading = true;
        void import("./legacy-room/interior").then(({ buildLegacyRoom }) => {
          if (!occupied) return;
          content = buildLegacyRoom(materials, interactInside, sit);
          attachRoom();
        }).catch(error => {
          console.error("L1 could not load. Leave and re-enter to retry.", error);
        }).finally(() => { loading = false; });
      }
    },
    bedroomLighting(strength: number) {
      if (occupied) content?.bedroomLighting(strength);
    },
    view(camera: THREE.Camera, inLanding: boolean, inRoom: boolean, inCabin: boolean) {
      if (inCabin) {
        const access = lift.rearAccess;
        positionKeypadTap(camera, !dialog.open && (access === "locked" || access === "otherFloor"));
      } else if (!keypadTap.hidden) {
        keypadTap.hidden = true;
      }
      landing.visible = inLanding || inRoom || (inCabin && lift.rearFraction > 0);
    },
    walkable(px: number, pz: number, margin: number) {
      if (Math.abs(pz - z) < margin && Math.abs(px - x) < width / 2) {
        return angle > 1.39 && Math.abs(px - x) < width / 2 - margin;
      }
      if (within(ORIGINAL_LANDING, px, pz, margin)) return true;
      if (!content) {
        return pz >= z - .55 && pz <= z - margin && Math.abs(px - x) < width / 2 - margin;
      }
      return legacyWalkable(px, pz, margin, content.blocks);
    },
    step(player: Point, dt: number) {
      if (dialog.open) {
        if (within(LIFT, player.x, player.z)) refreshDialog();
        else dialog.close();
      }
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
