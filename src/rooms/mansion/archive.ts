import * as THREE from "three";
import { BASEMENT_Y, LIFT } from "./basement";
import { bakeFixture } from "./baked-lighting";
import { EYE, within, type Point } from "./layout";
import type { Interact } from "./kit";

const front = LIFT.z1;
export const ARCHIVE = { x1: LIFT.center - 4, x2: LIFT.center + 4, z1: front - 8, z2: front };

export function createArchive(root: THREE.Group, interact: Interact, lift: {
  atAuditorium: boolean; rearFraction: number; openRear(open: boolean): void; callAuditorium(): void;
}) {
  const room = new THREE.Group();
  room.name = "L1 archive";
  room.position.set(LIFT.center, BASEMENT_Y, front - 4);
  room.visible = false;
  root.add(room);

  // Bake the original warm room lighting with the other fixed fixtures.
  const lighting = new THREE.Group();
  lighting.position.copy(room.position);
  root.add(lighting);
  for (const [x, z] of [[-2, -1.9], [2.2, 1.9], [0, 0]]) {
    const light = bakeFixture(new THREE.PointLight(0xffdfb8, 15, 5.2), "fixed");
    light.position.set(x, 2.83, z);
    lighting.add(light);
  }
  let loaded: Promise<void> | undefined;
  let entered = false;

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
  const submit = dialog.querySelector<HTMLButtonElement>("[type=submit]")!;
  dialog.querySelector<HTMLButtonElement>("[type=button]")!.onclick = () => dialog.close();
  dialog.addEventListener("keydown", event => event.stopPropagation());
  form.onsubmit = async event => {
    event.preventDefault();
    if (pin.value !== "0201") {
      status.textContent = "Wrong code";
      pin.select();
      return;
    }
    submit.disabled = true;
    status.textContent = "Opening…";
    try {
      loaded ??= import("./rooms/l1-archive").then(({ buildOriginalL1 }) => {
        const contents = new THREE.Group();
        buildOriginalL1(contents);
        room.add(contents);
      });
      await loaded;
      if (dialog.open && lift.atAuditorium) {
        lift.openRear(true);
        dialog.close();
      }
    } catch (error) {
      console.error("Could not load the L1 archive", error);
      loaded = undefined;
      status.textContent = "The room could not open. Try again.";
    } finally {
      submit.disabled = false;
    }
  };
  interact([.34, .40, .27], { x: LIFT.center + 1.27, y: BASEMENT_Y + 1.22, z: LIFT.z1 + .14 },
    "Enter code", 2.8, p => lift.atAuditorium && lift.rearFraction === 0 && within(LIFT, p.x, p.z),
    () => { pin.value = ""; status.textContent = ""; dialog.showModal(); pin.focus(); });
  interact([.38, .45, .27], { x: LIFT.center + 1.28, y: BASEMENT_Y + 1.22, z: front - .22 },
    "Return to lift", 2.8, p => p.y - EYE < BASEMENT_Y + .45 && within(ARCHIVE, p.x, p.z), () => {
      if (lift.atAuditorium) lift.openRear(true);
      else lift.callAuditorium();
    });

  return {
    view(inside: boolean) { room.visible = inside || lift.rearFraction > 0; },
    step(player: Point) {
      const inside = player.y - EYE < BASEMENT_Y + .45 && within(ARCHIVE, player.x, player.z);
      if (inside) entered = true;
      else if (entered) { entered = false; lift.openRear(false); }
    },
  };
}
