import {rainExposedGlass,rainGlassPane} from "./glass-rain";
import { sharedSwitch } from "../../party-state";
import { createMotion } from "../motion";
import * as THREE from "three";
import { Batch, cylG, rboxG } from "../auditorium/prop";
import { BALCONY, BALCONY_DOOR, EYE, FRONT, LIFT_WALK, ROTUNDA, UPPER } from "./layout";
import {gasketFrame} from "./architectural-detail.ts";
import type { Interact, Kit } from "./kit";

export function buildBalcony(root: THREE.Group, { batch, box, block, materials: m }: Kit, interact: Interact) {
  const { x1, x2, z1, z2 } = BALCONY;
  const { z, height } = BALCONY_DOOR;
  const width = x2 - x1;
  const steel = m.steel;

  box(width, .24, z2 - z1, [FRONT.x, UPPER - .12, (z1 + z2) / 2], m.stone);
  box(width + .08, .14, z2 - z + .08, [FRONT.x, UPPER - .29, (z + z2) / 2], m.trim, .035);
  function guard(x0: number, z0: number, x1: number, z1: number) {
    const length = Math.hypot(x1 - x0, z1 - z0);
    const count = Math.ceil(length / 1.48), yaw = -Math.atan2(z1 - z0, x1 - x0);
    const frame = batch.frame((x0 + x1) / 2, UPPER, (z0 + z1) / 2, yaw);
    for (const y of [.13, 1.1]) frame.rod([-length / 2, y, 0], [length / 2, y, 0], .031, steel, 12);
    for (let i = 0; i <= count; i++) {
      const x = (i / count - .5) * length;
      frame.add(rboxG(.054, 1.1, .054, .011), steel, [x, .55, 0]);
      // Existing post mounts only, no new railing anywhere.
      frame.add(rboxG(.081,.013,.081,.008),m.hardware,[x,.0065,0]);
      for(const sx of [-1,1])for(const sz of [-1,1])
        frame.add(cylG(.004,.004,.002,6),m.brassRecess,[x+sx*.027,.014,sz*.027]);
      if (i < count) frame.add(new THREE.PlaneGeometry(length / count - .04, .94), m.glass, [x + length / count / 2, .615, 0]);
    }
    block((x0 + x1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) + .06, Math.abs(z1 - z0) + .06, UPPER, UPPER + 1.15);
  }

  guard(x1, z, x1, z2);
  guard(x2, z, x2, z2);
  guard(x1, z2, x2, z2);
  guard(x1, ROTUNDA.back, LIFT_WALK.x1, ROTUNDA.back);
  guard(LIFT_WALK.x2, ROTUNDA.back, x2, ROTUNDA.back);
  for (const x of [LIFT_WALK.x1, LIFT_WALK.x2]) guard(x, LIFT_WALK.z1, x, ROTUNDA.back);

  // Six full-height panels. Two fixed end panels hide the stacked leaves when open.
  const panelWidth = width / 6;
  const panels: { leaf: THREE.Group; side: number; i: number }[] = [];
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
    const leaf = new THREE.Group();
    const frame = new Batch();
    const half = panelWidth / 2;
    frame.add(rainGlassPane(panelWidth-.012,height-.065,side*7+i*3.7), rainExposedGlass(m.visionGlass), [0, height / 2, 0]);
    const seal=gasketFrame(panelWidth-.004,height-.051,.014,.008);
    frame.add(seal,m.rubber,[0,height/2,0]);seal.dispose();
    for (const y of [.024, height - .024]) {
      frame.add(rboxG(panelWidth, .043, .044, .008), m.hardware, [0, y, 0]);
    }
    if (i === 0) for (const face of [-1, 1]) {
      const gripX=-side*(half-.14);
      for(const y of [1,1.35]){
        frame.add(cylG(.024,.024,.007,12),m.hardware,[gripX,y,face*.014],[Math.PI/2,0,0]);
        frame.rod([gripX,y,face*.016],[gripX,y,face*.064],.013,m.hardware,8);
      }
      frame.rod([gripX,1,face*.064],[gripX,1.35,face*.064],.019,m.touchSteel);
    }
    frame.flush(leaf, "Balcony door panel");
    leaf.position.set(FRONT.x + side * (i + .5) * panelWidth, UPPER, z + (i - 1) * .06);
    root.add(leaf);
    panels.push({ leaf, side, i });
  }
  for (const y of [.008, height]) box(width, .036, .29, [FRONT.x, UPPER + y, z], m.iron, .012);
  for (const side of [-1, 1]) block(FRONT.x + side * (width / 2 - panelWidth / 2), z, panelWidth, .24,
    UPPER, UPPER + height);
  // Prevent the approach from reaching the narrow gap between the balcony and suites.
  for (const x of [x1, x2]) block(x, (z1 + z) / 2, .06, z - z1, UPPER, UPPER + 1.1);

  const move = createMotion(0, 1.15, 1.28);
  let open = false, progress = 0;
  sharedSwitch("door:balcony",()=>open,v=>open=v);
  block(FRONT.x, z, width - panelWidth * 2, .24, UPPER, UPPER + height, () => progress > .99);
  interact([width - panelWidth * 2, height, .5], { x: FRONT.x, y: UPPER + 1.42, z },
    "Balcony glass doors", 3.15, p => Math.abs(p.y - EYE - UPPER) < .55 && Math.abs(p.z - z) < 2.7,
    () => { open = !open; });
  return (p: { x: number; y: number; z: number }, dt: number) => {
    const crossing = Math.abs(p.x - FRONT.x) < width / 2 - panelWidth && Math.abs(p.z - z) < .56 &&
      Math.abs(p.y - UPPER - EYE) < .55;
    const target = open || (crossing && progress > .99) ? 1 : 0;
    const next = move(target, dt);
    if (next === progress) return;
    progress = next;
    for (const { leaf, side, i } of panels) {
      leaf.position.x = FRONT.x + side * (i + .5 + (2 - i) * progress) * panelWidth;
    }
  };
}
