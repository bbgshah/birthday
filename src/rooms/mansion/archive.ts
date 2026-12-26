import { legacyCeiling } from "./power";
import { createMotion } from "../motion";
import { createLazyRoom, type RoomLoadStatus } from "../lazy-room";
import * as THREE from "three";
import { Batch, rboxG,releaseStaticGeometryCaches } from "../auditorium/prop";
import { paint } from "../auditorium/tex";
import {
  inLegacyRoom, legacyWalkable, ORIGINAL_DOOR, ORIGINAL_LANDING,
} from "./legacy-room/layout";
import { housePower } from "./power";
import { curtainControl } from "./curtains";
import { bakeFixture } from "./light-fixtures";
import { LIFT } from "./basement";
import { REAR_KEYPAD, RETURN_BUTTON, type buildElevator } from "./elevator";
import type { Interact, Finish, Seating } from "./kit";
import { EYE, within, type Point } from "./layout";


type Lift = Pick<ReturnType<typeof buildElevator>, "height" | "atGround" | "rearFraction" | "rearAccess" | "bindRearKeypad" | "openRear" | "callGround">;

export function createArchive(root: THREE.Scene, interact: Interact, lift: Lift, materials: Finish, interactInside: Interact, sit?: (spot: Seating) => void) {
  const { x, z, width } = ORIGINAL_DOOR;
  const curtains = {
    side: curtainControl("L1:balcony-side", false),
    back: curtainControl("L1:balcony-back", false),
  };
  const landing = new THREE.Group();
  landing.name = "Original L1 lift landing";
  root.add(landing);
  const parts = new Batch(), leaf = new Batch(), pivot = new THREE.Group();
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
      unpowered: "Lift power is off.",
      moving: "Wait for the lift to stop.",
      otherFloor: "The L1 entrance is behind the lift at G.",
      unlocked: "The rear doors are unlocked.",
      locked: "",
    }[access];
  }
  function openKeypad() {
    if (dialog.open) return;
    roomLoader.warm();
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

  const swing = createMotion(0, .92, 1.04);
  let angle = 0, requested = false, entered = false, returning = false, wingAccess = false, held = false;
  ((window as any).SyncShared ??= {})["door:original-L1"] = {
    get: () => ({ open: requested }),
    set: ({ open }: { open: boolean }) => { requested = open === true; },
  };
  const onGround = (p: Point) => wingAccess && Math.abs(p.y - EYE) < .45;
  const inLanding = (p: Point) => onGround(p) && within(ORIGINAL_LANDING, p.x, p.z);
  const inRoom = (p: Point) => onGround(p) && inLegacyRoom(p.x, p.z);
  interact([width, 2.42, .36], { x, y: 1.23, z }, "Original L1 door", 2.8,
    p => angle < .8 && (inLanding(p) || inRoom(p)), () => { requested = true; });
  interact([.32, 2.42, width], { x: x-width/2, y: 1.23, z: z-width/2 }, "Close L1 door", 2.8,
    p => angle >= .8 && (inLanding(p) || inRoom(p)), () => { requested = false; });
  interact([.34, .45, .27], RETURN_BUTTON,
    "Return to lift", 2.8, inLanding, () => { returning = true; });

  type Interior = ReturnType<typeof import("./legacy-room/interior").buildLegacyRoom>;
  let rugRequest: AbortController | undefined;
  let releaseIdleRug: ReturnType<typeof setTimeout> | undefined;
  const progress = document.createElement("canvas");
  progress.width=256;progress.height=64;
  const progressTexture = new THREE.CanvasTexture(progress);
  const progressSign = new THREE.Mesh(new THREE.PlaneGeometry(.9,.225),
    new THREE.MeshBasicMaterial({map:progressTexture,toneMapped:false}));
  progressSign.position.set(x,1.43,z-.1);
  progressSign.visible=false;
  landing.add(progressSign);
  function loadStatus(status: RoomLoadStatus) {
    const show = status === "loading" || status === "retry";
    progressSign.visible=show;
    if (!show) return;
    const ctx=progress.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle="#302d32";ctx.fillRect(0,0,256,64);
    ctx.fillStyle="#fff3df";ctx.font="600 23px system-ui";ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.fillText(status==="loading"?"Loading L1…":"L1 · retrying",128,32);
    progressTexture.needsUpdate=true;
  }
  function attachRoom(content: Interior) {
    clearTimeout(releaseIdleRug);
    rugRequest?.abort();
    root.add(content.root);
    threshold.visible = false;
    progressSign.visible = false;
    rugRequest = new AbortController();
    void content.loadRug(rugRequest.signal);
  }
  function detachRoom(content: Interior) {
    rugRequest?.abort();
    rugRequest = undefined;
    content.root.removeFromParent();
    threshold.visible = true;
    // Keep the room's clocks, curtains, candles, interactions and shared
    // materials alive. Only evict its large, uniquely owned rug texture.
    clearTimeout(releaseIdleRug);
    releaseIdleRug=setTimeout(()=>content.unloadRug(),15000);
  }
  const roomLoader=createLazyRoom<Interior>({
    now:()=>performance.now(),
    async load(){
      const { buildLegacyRoom } = await import("./legacy-room/interior");
      // A failed mesh build must not publish duplicate hit targets.
      const registrations: Parameters<Interact>[] = [];
      const room=buildLegacyRoom(materials,(...args)=>{registrations.push(args)},curtains,sit);
      for(const args of registrations)interactInside(...args);
      releaseStaticGeometryCaches();
      return room;
    },
    attach:attachRoom,detach:detachRoom,status:loadStatus,
  });

  return {
    landing,
    get ready() { return roomLoader.attached; },
    // Warm the existing L1 content off-scene solely to inspect its native
    // colliders. A delayed or failed import must not hold startup forever.
    async prepareRestore(signal?:AbortSignal) {
      if(roomLoader.content)return true;
      if(signal?.aborted)return false;
      let timeout:ReturnType<typeof setTimeout>|undefined;
      let abort:(()=>void)|undefined;
      try{
        await Promise.race([roomLoader.warm()??Promise.resolve(),new Promise<void>(resolve=>{
          timeout=setTimeout(resolve,12000);
          abort=resolve;signal?.addEventListener("abort",abort,{once:true});
          if(signal?.aborted)resolve();
        })]);
        return !signal?.aborted&&!!roomLoader.content;
      }finally{clearTimeout(timeout);if(abort)signal?.removeEventListener("abort",abort);}
    },
    restoreWalkable(px:number,pz:number,margin:number){
      if(Math.abs(pz-z)<margin&&Math.abs(px-x)<width/2)
        return !!roomLoader.content&&angle>1.39&&Math.abs(px-x)<width/2-margin;
      if(within(ORIGINAL_LANDING,px,pz,margin))return true;
      const content=roomLoader.content;
      return !!content&&legacyWalkable(px,pz,margin,content.blocks);
    },
    setOccupied(next: boolean) { roomLoader.setOccupied(next); },
    bedroomLighting(strength: number) {
      legacyCeiling.value = strength;
      if (roomLoader.occupied) roomLoader.content?.bedroomLighting(housePower.on("L1"));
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
        return roomLoader.attached && angle > 1.39 && Math.abs(px - x) < width / 2 - margin;
      }
      if (within(ORIGINAL_LANDING, px, pz, margin)) return true;
      if (!roomLoader.content || !roomLoader.attached) return false;
      return legacyWalkable(px, pz, margin, roomLoader.content.blocks);
    },
    step(player: Point, dt: number, access: boolean) {
      wingAccess = access;
      if (roomLoader.occupied) roomLoader.content?.updateCurtains(dt);
      if (dialog.open) {
        if (within(LIFT, player.x, player.z)) refreshDialog();
        else dialog.close();
      }
      const crossing = Math.abs(player.z - z) < .5 && onGround(player) && Math.abs(player.x - x) < width / 2 + .1;
      // Latch: once someone is in the doorway the door never closes on them.
      if (!crossing) held = false;
      else if (angle > 1.39) held = true;
      angle = 1.55 * swing(requested || held ? 1 : 0, dt);
      pivot.rotation.y = angle;
      if (inLanding(player) || inRoom(player)) {
        entered = true;
        const approachingLift = inLanding(player) && player.z > front - 1.15 &&
          Math.abs(player.x - LIFT.center) < LIFT.opening / 2;
        if (!returning && !approachingLift) return;
        if (lift.atGround) {
          lift.openRear(true);
        } else {
          lift.callGround();
        }
      } else if (entered) {
        // Keep the rear doors open until the player clears the cabin-side collision margin.
        if (within(LIFT, player.x, player.z) && player.z < front + .35 &&
            Math.abs(player.y - EYE) < .45) return;
        entered = false;
        returning = false;
        requested = false;
        lift.openRear(false);
      }
    },
  };
}
