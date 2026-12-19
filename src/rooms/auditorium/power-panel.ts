import { fillet, tubeGeo } from "./gallery-kit";
import { Vector3, MeshBasicMaterial, MeshStandardMaterial, Mesh, PlaneGeometry, type Group } from "three";
import { breakerFeed, breakerTitles, housePower, type Breaker } from "../mansion/power";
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

  // Use the shared electrical topology for both the switch bank and its visible wiring.
  const feeders = [
    ["auditorium", "HALL LIGHTS"], ["cinemaAV", "SCREEN + AUDIO"], ["powerRoom", "PANEL ROOM"],
    ["studio", "STUDIO SUPPLY"], ["studioCeiling", "STUDIO ROOM"], ["studioStrip", "RACK WASH"],
    ["foyerCove", "FOYER COVE"],
  ] as const;
  const bankX = x - 1.6;
  const bank = new Batch();
  const cable = new Map<Breaker, MeshBasicMaterial>();
  const terminal = new MeshStandardMaterial({ color: 0x857351, metalness: .55, roughness: .44 });
  bank.add(rboxG(1.61,1.27,.125,.025),kit.silver,[bankX,y - .175,z + .028]);
  bank.add(rboxG(1.50,1.18,.04,.02),face,[bankX,y - .175,z-.048]);
  const wireZ = z - .088;
  const master = { x: bankX, y: y + .63, z: wireZ };
  const points = new Map<Breaker, { x:number; y:number; z:number }>([["master",master]]);
  for (const [i,[breaker]] of feeders.entries()) {
    points.set(breaker,{ x:bankX + (.50 - i % 3 * .50), y:y + .21 - Math.floor(i / 3) * .39, z:wireZ });
  }
  function lug(x: number,y: number) {
    bank.add(rboxG(.046,.041,.035,.006),terminal,[x,y,wireZ]);
  }
  function wire(breaker: Breaker, path: [number,number][]) {
    let material = cable.get(breaker);
    if (!material) {
      material = new MeshBasicMaterial();
      cable.set(breaker, material);
    }
    const route = fillet(path.map(([x,y])=>new Vector3(x,y,wireZ)),.052,6);
    bank.add(tubeGeo(route,.0135,10),material,[0,0,0]);
  }
  function addRocker(breaker: Breaker,title: string) {
    const point = points.get(breaker)!;
    const {x:bx,y:by} = point;
    const print = paint(244,116,(c,w,h)=>{
      c.fillStyle = "#1b2028";
      c.fillRect(0,0,w,h);
      c.fillStyle = "#ebdfcb";
      c.font = "bold 23px system-ui";
      c.textAlign = "center";
      c.fillText(title,w/2,33);
    });
    bank.add(new PlaneGeometry(.44,.21),new MeshBasicMaterial({map:print}),[bx,by,z-.075],[0,Math.PI,0]);
    const pilot = new MeshBasicMaterial();
    const lever = new Mesh(rboxG(.136,.061,.063,.009),pilot);
    lever.position.set(bx,by-.032,wireZ-.012);
    root.add(lever);
    const sync = () => {
      const status = housePower.status(breaker);
      lever.rotation.x = status === "Off" ? .36 : -.36;
      pilot.color.setHex(status === "On" ? 0x83c7a7 : status === "No supply" ? 0xcc946c : 0x615e5c);
      cable.get(breaker)?.color.setHex(status === "On" ? 0xede0a9 : 0x4e4b40);
    };
    housePower.listen(sync);
    sync();
    interact([.42,.23,.17], {x:bx,y:by,z:wireZ}, breakerTitles[breaker], 2.8,
      p => p.y < 3 && within(room,p.x,p.z), () => housePower.toggle(breaker));
  }

  const mainBus = y+.355, studioBus = y-.072;
  bank.add(rboxG(.56,.24,.115,.026),kit.silver,[master.x,master.y,z-.014]);
  wire("master",[[master.x,master.y-.11],[master.x,mainBus]]);
  wire("master",[[bankX-.62,mainBus],[bankX+.68,mainBus]]);
  for (const [breaker] of feeders) {
    const {x:bx,y:by} = points.get(breaker)!;
    const upstream = breakerFeed(breaker);
    const bus = upstream === "studio" ? studioBus : mainBus;
    // Route the studio and foyer feeds down the edge of the switch bank.
    const edgeX = bx + (breaker === "studio" ? .12 : breaker === "foyerCove" ? .18 : 0);
    const run: [number,number][] = [[edgeX,bus],[edgeX,by+.116]];
    if (edgeX !== bx) run.push([bx,by+.116]);
    wire(breaker,run);
    lug(bx,by+.116);
  }
  const studio = points.get("studio")!;
  const studioReturn = studio.x - .17;
  wire("studio",[[studio.x,studio.y-.116],[studioReturn,studio.y-.116],[studioReturn,studioBus],[bankX-.50,studioBus]]);
  lug(studio.x,studio.y-.116);
  addRocker("master","MAIN SUPPLY");
  for (const [breaker,title] of feeders) addRocker(breaker,title);
  bank.flush(root,"Cinema distribution bus and breakers");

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
        const state = housePower.status(breaker);
        status.textContent = state;
        button.dataset.supply = state;
        button.setAttribute("aria-pressed", String(housePower.state[breaker]));
      };
      refresh();
      refreshes.push(refresh);
      button.onclick = () => housePower.toggle(breaker);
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
