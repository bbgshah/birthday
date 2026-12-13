import * as THREE from "three";
import { Batch, cylG, rboxG } from "../auditorium/prop";
import { EYE, SUITES, UPPER } from "./layout";
import { createContactShadows } from "./contact-shadows";
import { chandelier } from "./stairs";
import type { Interact, Kit, Seating } from "./kit";

export function dressMansion(parent: THREE.Group, kit: Kit, interact: Interact, sit?: (spot: Seating) => void) {
  const { batch, block, materials: m } = kit;
  const shadow = createContactShadows(batch);
  const updates: Array<(dt: number) => void> = [];

  function sitAt(label: string, x: number, y: number, z: number, rise: number, face: number, reach: number) {
    if (!sit) return;
    const out = { x: x - Math.sin(face) * reach, z: z - Math.cos(face) * reach, yaw: face };
    interact([.85, .65, .65], { x, y: y + rise, z }, label, 2.5,
      p => Math.abs(p.y - y - EYE) < .5, () => sit({ k: "bench", n: label, x, y: y + rise + .69, z, yaw: face, pitch: 0, out }));
  }

  function sofa(x: number, z: number, y: number, w: number, face: number, material: THREE.Material) {
    const f = batch.frame(x, y, z, face);
    shadow(x, y, z, w + .55, 1.37, face);
    f.add(rboxG(w, .23, .91, .09), m.walnut, [0, .24, 0]);
    f.add(rboxG(w - .22, .48, .19, .075), material, [0, .63, .38], [.12, 0, 0]);
    for (const side of [-1, 1]) {
      f.add(rboxG(.19, .44, .98, .085), material, [side * (w / 2 - .1), .49, 0]);
      for (const z of [-.33, .33]) f.add(cylG(.024, .035, .19, 12), m.brass, [side * (w / 2 - .14), .095, z]);
    }
    const count = w > 2.4 ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const cw = (w - .43) / count, cx = (i - (count - 1) / 2) * cw;
      f.add(rboxG(cw - .016, .16, .69, .067), material, [cx, .41, -.095]);
      f.add(rboxG(cw - .024, .4, .17, .074), material, [cx, .65, .25], [.18, 0, 0]);
    }
    for (const side of [-1, 1]) {
      f.add(rboxG(.36, .36, .12, .059), m.linen, [side * (w / 2 - .4), .65, .13], [.2, 0, side * .25]);
    }
    block(x, z, Math.abs(Math.cos(face)) > .5 ? w : .98, Math.abs(Math.cos(face)) > .5 ? .98 : w, y, y + 1);
    sitAt("Sit on sofa", x, y, z, .49, face, 1.1);
  }

  function table(x: number, z: number, y: number, w: number, d: number, h: number) {
    const f = batch.frame(x, y, z);
    shadow(x, y, z, w + .5, d + .46);
    f.add(rboxG(w, .075, d, .038), m.stone, [0, h, 0]);
    f.add(rboxG(w - .1, .085, d - .1, .03), m.walnut, [0, h - .075, 0]);
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      f.rod([a * w * .38, .02, b * d * .34], [a * w * .34, h - .08, b * d * .31], .032, m.iron, 10);
      f.add(cylG(.034, .028, .055, 10), m.brass, [a * w * .38, .045, b * d * .34]);
    }
    f.add(new THREE.LatheGeometry([
      new THREE.Vector2(.04, 0), new THREE.Vector2(.1, .02), new THREE.Vector2(.11, .1),
      new THREE.Vector2(.095, .19), new THREE.Vector2(.052, .25), new THREE.Vector2(.052, .27),
      new THREE.Vector2(.04, .27), new THREE.Vector2(.04, .24),
    ], 24), m.stone, [0, h + .038, 0]);
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4;
      f.rod([0, h + .18, 0], [.12 * Math.cos(a), h + .38 + i * .011, .12 * Math.sin(a)], .008, m.brass);
    }
    block(x, z, w, d, y, y + h + .08);
  }

  function curtains(x: number, z: number, floor: number, width: number, h: number, material: THREE.Material, yaw = 0) {
    const rail = new THREE.Group();
    rail.position.set(x, floor, z);
    rail.rotation.y = yaw;
    parent.add(rail);
    const hardware = new Batch();
    hardware.rod([-width / 2 - .12, h + .06, 0], [width / 2 + .12, h + .06, 0], .027, m.brass, 12);
    hardware.flush(rail, "Curtain rail");
    const panels = [-1, 1].map(side => {
      const shape = new THREE.PlaneGeometry(width / 2, h, 32, 12);
      const p = shape.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const xx = p.getX(i), yy = p.getY(i);
        const folds = Math.cos(xx * 29) * (.052 + .022 * (1 - yy / h));
        p.setZ(i, folds + .032 * Math.sin(yy * 2.9 + xx));
      }
      shape.computeVertexNormals();
      const curtainMaterial = material.clone();
      curtainMaterial.side = THREE.DoubleSide;
      const panel = new THREE.Mesh(shape, curtainMaterial);
      panel.position.set(side * width / 4, h / 2, 0);
      rail.add(panel);
      return { side, panel };
    });
    let open = 0, target = .75;
    interact([width, Math.min(2.2, h), .45], { x, z, y: floor + 1.25 }, "Draw curtains", 3.25,
      p => Math.abs(p.y - floor - EYE) < .5, () => { target = target > .5 ? 0 : 1; });
    updates.push(dt => {
      if (open === target) return;
      open = Math.abs(target - open) < .002 ? target : THREE.MathUtils.damp(open, target, 6, dt);
      for (const { side, panel } of panels) {
        panel.scale.x = 1 - open * .68;
        panel.position.x = side * (width / 2 - panel.scale.x * width / 4);
      }
    });
  }

  // Double-height rear salon, dining room and two ground-floor sitting rooms.
  const darkLinen = m.linen.clone(); darkLinen.color.setHex(0x9b9d99);
  chandelier(parent, kit, 18, 10, 6.75, 1.55);
  chandelier(parent, kit, 18, 1.8, 6.7, 1.24);
  sofa(12.1, -.4, 0, 3.35, -Math.PI / 2, m.linen);
  sofa(23.9, -.4, 0, 3.35, Math.PI / 2, darkLinen);
  table(14.4, 1.8, 0, 2.1, 1.05, .49);
  sofa(6.1, 15.4, 0, 2.65, -Math.PI / 2, darkLinen);
  table(8.25, 15.6, 0, 1.42, .76, .48);
  // The west sitting room doubles as a quiet games lounge.
  kit.box(.62, .035, .62, [8.25, .51, 15.6], m.walnut, .013);
  for (let row = 0; row < 8; row++) for (let col = 0; col < 8; col++) {
    const square = (row + col) % 2 ? m.walnut : m.limestone;
    const file = 8.25 + (col - 3.5) * .068, rank = 15.6 + (row - 3.5) * .068;
    kit.box(.068, .009, .068, [file, .533, rank], square);
    if (row < 2 || row > 5) {
      const piece = row < 2 ? m.limestone : m.walnut;
      batch.add(cylG(.013, .024, .045, 10), piece, [file, .56, rank]);
      batch.add(cylG(.012, .016, row === 1 || row === 6 ? .023 : .04, 10), piece, [file, .595, rank]);
    }
  }

  table(28.6, 15.7, 0, 2, 3.25, .76);
  for (const x of [27.25, 29.95]) for (const z of [14.7, 15.7, 16.7]) {
    const yaw = x < 28 ? -Math.PI / 2 : Math.PI / 2;
    const f = batch.frame(x, 0, z, yaw);
    f.add(rboxG(.51, .14, .52, .058), m.linen, [0, .46, 0]);
    f.add(rboxG(.49, .49, .13, .058), m.linen, [0, .73, .21], [.12, 0, 0]);
    for (const a of [-1, 1]) for (const b of [-1, 1]) f.rod([a * .22, 0, b * .22], [a * .19, .42, b * .19], .025, m.walnut);
    block(x, z, .52, .52, 0, 1);
    sitAt("Sit at dining table", x, 0, z, .49, yaw, .67);
  }
  const ceiling = batch.frame(18, 8.6, 7.25);
  for (const z of [-8.4, 8.4]) {
    ceiling.add(rboxG(13.3, .27, .2, .035), m.trim, [0, -.075, z]);
    ceiling.add(rboxG(13.0, .018, .042, .008), m.glow, [0, -.218, z]);
  }
  for (const x of [-6.54, 6.54]) {
    ceiling.add(rboxG(.2, .27, 16.6, .035), m.trim, [x, -.075, 0]);
    ceiling.add(rboxG(.042, .018, 16.3, .008), m.glow, [x, -.218, 0]);
  }
  for (const x of [13.9, 22.1]) curtains(x, -9.72, 0, 3.2, 7.55, darkLinen);

  const bedroomFixtures: ((strength: number) => void)[] = [];
  for (const suite of SUITES) {
    const x = (suite.x1 + suite.x2) / 2;
    const rear = suite.z1 === -10;
    const z = suite.bedZ;
    const color = m.linen.clone();
    color.color.setHex(suite.tint);
    const f = batch.frame(x, UPPER, z, rear ? Math.PI : 0);
    shadow(x, UPPER, z, 3.1, 2.86);
    f.add(rboxG(2.43, .34, 2.35, .1), m.walnut, [0, .27, 0]);
    f.add(rboxG(2.23, .24, 2.24, .1), m.linen, [0, .53, 0]);
    f.add(rboxG(2.56, 1.41, .21, .095), m.walnut, [0, .85, 1.1]);
    for (let i = 0; i < 9; i++) f.add(rboxG(.254, 1.07, .115, .048), color, [(i - 4) * .258, .9, .955]);
    for (const side of [-1, 1]) {
      f.add(rboxG(.91, .16, .54, .07), m.linen, [side * .52, .72, .64], [.12, 0, side * .06]);
      f.add(rboxG(.61, .55, .56, .045), m.walnut, [side * 1.67, .33, .55]);
      block(x + side * 1.67, z + (rear ? -.55 : .55), .61, .56, UPPER, UPPER + .7);
      // The other table carries the interactive lamp and Home Hub.
      if (side === (suite.x1 < 18 ? 1 : -1) * (rear ? -1 : 1)) continue;
      f.rod([side * 1.67, .6, .55], [side * 1.67, .95, .55], .026, m.brass);
      f.add(cylG(.13, .21, .27, 24), m.linen, [side * 1.67, 1.04, .55]);
    }
    f.add(rboxG(2.19, .09, 1.3, .034), color, [0, .67, -.47]);
    block(x, z, 2.43, 2.35, UPPER, UPPER + 1.5);
    sitAt("Sit on bed", x, UPPER, z + (rear ? .68 : -.68), .69, rear ? Math.PI : 0, 1);
    const onWest = suite.x1 === 4;
    const sofaZ = rear ? -3.55 : 7.4;
    sofa(x + (onWest ? -.85 : .85), sofaZ, UPPER, 1.8, rear ? 0 : Math.PI, color);
    const cabinetX = onWest ? suite.x1 + .45 : suite.x2 - .45;
    const cabinetZ = rear ? -3.65 : 11.8;
    const cabinetYaw = onWest ? -Math.PI / 2 : Math.PI / 2;
    const cabinet = batch.frame(cabinetX, UPPER, cabinetZ, cabinetYaw);
    cabinet.add(rboxG(1.65, .93, .48, .045), m.walnut, [0, .49, 0]);
    cabinet.add(rboxG(1.74, .065, .56, .025), m.stone, [0, .98, 0]);
    for (const y of [.28, .52, .76]) {
      const drawer = new THREE.Group(), drawerParts = new Batch();
      const front = (out: number) => {
        drawer.position.set(cabinetX - Math.sin(cabinetYaw) * (.235 + out), UPPER + y, cabinetZ);
        drawer.rotation.y = cabinetYaw;
      };
      front(0);
      drawerParts.add(rboxG(1.53, .198, .055, .025), m.walnut, [0, 0, 0]);
      drawerParts.rod([-.125, 0, -.053], [.125, 0, -.053], .022, m.brass, 10);
      for (const side of [-1, 1]) drawerParts.add(rboxG(.037, .1, .32, .012), m.walnut, [side * .725, -.03, .16]);
      drawerParts.add(rboxG(1.48, .027, .32, .008), m.walnut, [0, -.072, .16]);
      drawerParts.flush(drawer, "Guest dresser drawer");
      parent.add(drawer);
      let open = false, slide = 0;
      const hitX = cabinetX - Math.sin(cabinetYaw) * .34;
      interact([.72, .2, 1.5], { x: hitX, y: UPPER + y, z: cabinetZ }, "Guest dresser drawer", 2.2,
        p => Math.abs(p.y - UPPER - EYE) < .4 && (p.x - hitX) * -Math.sin(cabinetYaw) > -.04,
        () => { open = !open; });
      updates.push(dt => {
        const next = open ? .27 : 0;
        if (slide === next) return;
        slide = Math.abs(slide - next) < .002 ? next : THREE.MathUtils.damp(slide, next, 8, dt);
        front(slide);
      });
      block(cabinetX - Math.sin(cabinetYaw) * .43, cabinetZ, .39, 1.53, UPPER, UPPER + .9, () => slide < .06);
    }
    block(cabinetX, cabinetZ, .54, 1.74, UPPER, UPPER + 1);
    table(onWest ? x - 1.85 : x + 1.85, rear ? -5.15 : 11.75, UPPER, .82, .8, .48);
    bedroomFixtures.push(chandelier(parent, kit, x, (suite.z1 + suite.z2) / 2, UPPER + 3.4, .55));
  }
  return {
    animate: (dt: number) => updates.forEach(update => update(dt)),
    bedroomLighting: (strength: number) => bedroomFixtures.forEach(update => update(strength)),
  };
}
