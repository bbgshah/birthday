import { MeshBasicMaterial, PlaneGeometry, type Group } from "three";
import { breakerTitles, housePower, type Breaker } from "../mansion/power";
import type { Interact } from "../mansion/kit";
import { within } from "../mansion/layout";
import { CONTROL_ROOMS } from "./layout";
import { Batch, rboxG } from "./prop";
import { paint } from "./tex";

export function buildPowerPanel(root: Group, interact: Interact, kit: { silver: import("three").Material }) {
  const room = CONTROL_ROOMS[1];
  const x = (room.x1 + room.x2) / 2, z = room.z2 - .21, y = 1.48;
  const enclosure = new Batch();
  const face = new MeshBasicMaterial({ color: 0x202935 });
  enclosure.add(rboxG(1.20, .88, .15, .05), kit.silver, [x, y, z + .028]);
  enclosure.add(rboxG(1.08, .764, .045, .035), face, [x, y, z - .066]);
  const label = paint(360, 128, (c, w, h) => {
    c.fillStyle = "#a9c7d2";
    c.textAlign = "center";
    c.font = "700 26px system-ui";
    c.fillText("HOUSE POWER", w / 2, h * .40);
    c.font = "17px system-ui";
    c.fillText("CIRCUIT BREAKER PANEL", w / 2, h * .70);
  });
  enclosure.add(new PlaneGeometry(.91, .324), new MeshBasicMaterial({ map: label, transparent: true, depthWrite: false }),
    [x, y + .12, z - .092], [0, Math.PI, 0]);
  const lamp = new MeshBasicMaterial({ color: 0x8cf0b9 });
  enclosure.add(rboxG(.22, .08, .025, .02), lamp, [x, y - .18, z - .092]);
  enclosure.flush(root, "House power · electrical panel");

  let dialog: HTMLDialogElement | undefined;
  function openPanel() {
    document.exitPointerLock?.();
    if (dialog?.open) return;
    const panel = dialog ?? document.createElement("dialog");
    dialog = panel;
    panel.className = "party-dialog house-breakers";
    panel.setAttribute("aria-labelledby", "house-breaker-heading");
    const heading = document.createElement("h2");
    heading.id = "house-breaker-heading";
    heading.textContent = "House power";
    const form = document.createElement("form");
    form.method = "dialog";
    const list = document.createElement("div");
    list.className = "house-breaker-list";
    const refreshes: (() => void)[] = [];
    for (const [key, title] of Object.entries(breakerTitles)) {
      const breaker = key as Breaker;
      const button = document.createElement("button");
      button.type = "button";
      const name = document.createElement("span");
      name.textContent = title;
      const status = document.createElement("strong");
      button.append(name, status);
      const refresh = () => {
        const live = housePower.on(breaker);
        status.textContent = live ? "On" : housePower.state[breaker] ? "No supply" : "Off";
        button.setAttribute("aria-pressed", String(housePower.state[breaker]));
      };
      refresh();
      refreshes.push(refresh);
      button.onclick = () => housePower.set(breaker, !housePower.state[breaker]);
      list.append(button);
    }
    const close = document.createElement("button");
    close.textContent = "Close";
    form.append(heading, list, close);
    panel.replaceChildren(form);
    panel.onkeydown = event => event.stopPropagation();
    const unsubscribe = housePower.listen(() => refreshes.forEach(refresh => refresh()));
    panel.addEventListener("close", unsubscribe, { once: true });
    document.body.append(panel);
    panel.showModal();
  }
  housePower.listen(() => lamp.color.setHex(housePower.on("master") ? 0x8cf0b9 : 0xf6b578));
  interact([1.18, .9, .26], { x, y, z }, "House power", 3,
    p => p.y < 3 && within(room, p.x, p.z), openPanel);
}
