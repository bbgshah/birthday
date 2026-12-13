import * as THREE from "three";
import { BASEMENT_Y, LIFT } from "./basement";
import { bakeFixture } from "./baked-lighting";
import type { Finish } from "./kit";
import { EYE, within, type Point } from "./layout";
import type { Interact } from "./kit";

const front = LIFT.z1;
const landing = { x1: LIFT.center - 2.6, x2: LIFT.center + 2.6, z1: front - 3.3, z2: front };

export function archiveSurface(x: number, z: number) {
  return within(landing, x, z);
}

export function archiveWalkable(x: number, z: number, margin: number) {
  return within(landing, x, z, margin);
}

export function createArchive(root: THREE.Group, interact: Interact, lift: {
  atAuditorium: boolean; rearFraction: number; openRear(open: boolean): void; callAuditorium(): void;
}, materials: Finish) {
  const room = new THREE.Group();
  room.name = "L1 archive landing";
  room.visible = false;
  root.add(room);
  const light = bakeFixture(new THREE.PointLight(0xffe0bf, 16, 4.5), "fixed");
  light.position.set(LIFT.center, BASEMENT_Y + 2.68, front - 1.65);
  root.add(light);
  const center = LIFT.center;
  const depth = front - landing.z1;
  const middle = (front + landing.z1) / 2;
  function panel(w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, BASEMENT_Y + y, z);
    room.add(mesh);
  }
  panel(5.2, .18, depth, center, -.09, middle, materials.marble);
  panel(5.2, .16, depth, center, 2.90, middle, materials.limestone);
  for (const x of [landing.x1, landing.x2])
    panel(.16, 2.85, depth, x, 1.425, middle, materials.limestone);
  panel(5.2, 2.85, .18, center, 1.425, landing.z1, materials.limestone);
  for (const side of [-1, 1]) {
    panel(.09, 2.55, .09, center + side * 1.11, 1.27, landing.z1 + .12, materials.steel);
    panel(1.49, 2.85, .17, center + side * 1.855, 1.425, front, materials.limestone);
  }
  panel(2.3, .09, .09, center, 2.53, landing.z1 + .12, materials.steel);
  panel(2.09, 2.44, .08, center, 1.25, landing.z1 + .13, materials.steel);
  panel(.23, .06, .10, center + .74, 1.12, landing.z1 + .21, materials.steel);
  const plaque = document.createElement("canvas");
  plaque.width = 256;
  plaque.height = 80;
  const ctx = plaque.getContext("2d")!;
  ctx.fillStyle = "#302d32";
  ctx.fillRect(0, 0, 256, 80);
  ctx.fillStyle = "#fff3df";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "600 38px system-ui";
  ctx.fillText("L1", 128, 40);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(.48, .15), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(plaque) }));
  label.position.set(center, BASEMENT_Y + 2.66, landing.z1 + .16);
  room.add(label);
  let entered = false;

  function openOriginal() {
    if (document.getElementById("original-l1")) return;
    document.exitPointerLock?.();
    const layer = document.createElement("div");
    layer.id = "original-l1";
    layer.className = "original-l1-view";
    const frame = document.createElement("iframe");
    frame.title = "Original L1";
    frame.allow = "autoplay; fullscreen; microphone";
    const back = document.createElement("button");
    back.type = "button";
    back.textContent = "Return to lift";
    const loading = document.createElement("p");
    loading.setAttribute("role", "status");
    loading.textContent = "Opening original L1…";
    const startupTimeout = window.setTimeout(() => {
      loading.textContent = "The original room is taking longer to load.";
    }, 15000);
    function onMessage(event: MessageEvent) {
      if (event.source !== frame.contentWindow || event.origin !== location.origin) return;
      if (event.data === "original-l1:ready" || event.data === "original-l1:error") {
        clearTimeout(startupTimeout);
      }
      if (event.data === "original-l1:ready") loading.remove();
      if (event.data === "original-l1:error") loading.textContent = "The original room could not start.";
    }
    back.onclick = () => {
      window.removeEventListener("message", onMessage);
      clearTimeout(startupTimeout);
      document.body.classList.remove("original-l1-open");
      layer.remove();
    };
    window.addEventListener("message", onMessage);
    frame.src = `${import.meta.env.BASE_URL}original-l1/index.html`;
    layer.append(frame, loading, back);
    document.body.classList.add("original-l1-open");
    document.body.append(layer);
  }

  const dialog = document.createElement("dialog");
  dialog.className = "party-dialog";
  dialog.innerHTML = `<form><h2>Enter code</h2>
    <input aria-label="Four-digit code" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" required>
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
    if (lift.atAuditorium) lift.openRear(true);
    dialog.close();
  };
  interact([2.2, 2.5, .28], { x: center, y: BASEMENT_Y + 1.27, z: landing.z1 + .19 },
    "Enter original L1", 2.8, p => p.y - EYE < BASEMENT_Y + .45 && archiveSurface(p.x, p.z), openOriginal);
  interact([.34, .40, .27], { x: LIFT.center + 1.27, y: BASEMENT_Y + 1.22, z: LIFT.z1 + .14 },
    "Enter code", 2.8, p => lift.atAuditorium && lift.rearFraction === 0 && within(LIFT, p.x, p.z),
    () => { pin.value = ""; status.textContent = ""; dialog.showModal(); pin.focus(); });
  interact([.38, .45, .27], { x: LIFT.center + 1.28, y: BASEMENT_Y + 1.22, z: front - .22 },
    "Return to lift", 2.8, p => p.y - EYE < BASEMENT_Y + .45 && archiveSurface(p.x, p.z), () => {
      if (lift.atAuditorium) lift.openRear(true);
      else lift.callAuditorium();
    });

  return {
    view(inside: boolean) { room.visible = inside || lift.rearFraction > 0; },
    step(player: Point) {
      const inside = player.y - EYE < BASEMENT_Y + .45 && archiveSurface(player.x, player.z);
      if (inside) entered = true;
      else if (entered) { entered = false; lift.openRear(false); }
    },
  };
}
