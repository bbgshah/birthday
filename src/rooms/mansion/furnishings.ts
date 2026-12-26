import { sharedSwitch } from "../../party-state";
import { createMotion } from "../motion";
import * as THREE from "three";
import { Batch, cylG, rboxG } from "../auditorium/prop";
import { EYE, SUITES, UPPER } from "./layout";
import { createContactShadows } from "./contact-shadows";
import type { Interact, Kit, Seating } from "./kit";

export function dressMansion(parent: THREE.Group, kit: Kit, interact: Interact, sit?: (spot: Seating) => void) {
  const { batch, block, materials: m } = kit;
  const shadow = createContactShadows(batch);
  const updates: Array<(dt: number) => void> = [];

  function sitAt(label: string, x: number, y: number, z: number, rise: number, face: number, reach: number, exit?: { x: number; z: number }) {
    if (!sit) return;
    const out = { ...(exit ?? { x: x - Math.sin(face) * reach, z: z - Math.cos(face) * reach }), yaw: face };
    interact([.85, .65, .65], { x, y: y + rise, z }, label, 2.5,
      p => Math.abs(p.y - y - EYE) < .5, () => sit({ k: "bench", n: label, x, y: y + rise + .69, z, yaw: face, pitch: 0, out }));
  }

  function sofa(x: number, z: number, y: number, w: number, face: number, material: THREE.Material) {
    const f = batch.frame(x, y, z, face);
    shadow(x, y, z, w + .42, 1.24, face);
    f.add(rboxG(w, .23, .91, .09), m.walnut, [0, .24, 0]);
    f.add(rboxG(w - .22, .48, .19, .075), material, [0, .63, .38], [.12, 0, 0]);
    for (const side of [-1, 1]) {
      f.add(rboxG(.19, .44, .98, .085), material, [side * (w / 2 - .1), .49, 0]);
      for (const dz of [-.33, .33]) {
        f.add(cylG(.024, .035, .19, 12), m.brass, [side * (w / 2 - .14), .095, dz]);
        shadow.foot(x,y,z,face,side*(w/2-.14),dz,.23);
      }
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
      f.add(cylG(.034, .028, .055, 10), m.brass, [a * w * .38, .0275, b * d * .34]);
      shadow.foot(x,y,z,0,a*w*.38,b*d*.34,.20);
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

  // Games lounge, dining room and upper suites.
  // Shared soft footprints for the island and the two games tables.
  shadow(7.5,0,-7.48,1.88,2.86,0,"base");
  shadow(7.55,0,4.8,2.35,3.62);
  shadow(28.55,0,5.75,2.05,3.22);
  for (const a of [-1,1]) for (const b of [-1,1]) {
    shadow(7.55+a*.58,0,4.8+b*1.07,.55,.55,0,"foot");
    shadow(28.55+a*.56,0,5.75+b*1.04,.34,.34,0,"foot");
  }
  const darkLinen = m.linen.clone(); darkLinen.color.setHex(0x9b9d99);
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
    shadow(x,0,z,.76,.78);
    // Individual dinner settings, with porcelain rims, folded linen and cutlery.
    const plateX = 28.6 + (x < 28 ? -.61 : .61);
    batch.add(cylG(.158,.119,.019,36),m.trim,[plateX,.808,z]);
    batch.add(new THREE.TorusGeometry(.15,.005,5,36),m.brass,[plateX,.817,z],[-Math.PI/2,0,0]);
    batch.add(rboxG(.17,.014,.078,.005),m.linen,[plateX,.827,z]);
    for (const side of [-1,1]) {
      const dz = z+side*.207;
      batch.add(rboxG(.18,.007,.017,.003),m.hardware,[plateX,.804,dz]);
      batch.add(rboxG(.063,.01,.028,.004),m.hardware,[plateX+(x<28?.09:-.09),.805,dz]);
    }
    const yaw = x < 28 ? -Math.PI / 2 : Math.PI / 2;
    const f = batch.frame(x, 0, z, yaw);
    f.add(rboxG(.51, .14, .52, .058), m.linen, [0, .46, 0]);
    f.add(rboxG(.49, .49, .13, .058), m.linen, [0, .73, .21], [.12, 0, 0]);
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      f.rod([a * .22, 0, b * .22], [a * .19, .42, b * .19], .025, m.walnut);
      shadow.foot(x,0,z,yaw,a*.22,b*.22,.15);
    }
    block(x, z, .52, .52, 0, 1);
    // Step behind the chair and into the outer aisle, clear of the tabletop collision margin.
    sitAt("Sit at dining table", x, 0, z, .49, yaw, .67, { x: x + Math.sin(yaw) * .82, z });
  }
  for (const suite of SUITES) {
    const x = (suite.x1 + suite.x2) / 2;
    const rear = suite.z1 === -10;
    const z = suite.bedZ;
    const color = m.linen.clone();
    color.color.setHex(suite.tint);
    const f = batch.frame(x, UPPER, z, rear ? Math.PI : 0);
    shadow(x, UPPER, z, 2.95, 2.83);
    shadow(x,UPPER,z,2.45,2.36,0,"base");
    f.add(rboxG(2.21,.12,2.13,.022),m.iron,[0,.06,0]);
    f.add(rboxG(2.25,.014,2.17,.005),m.brass,[0,.085,0]);
    f.add(rboxG(2.43, .34, 2.35, .1), m.walnut, [0, .27, 0]);
    f.add(rboxG(2.23, .24, 2.24, .1), m.linen, [0, .53, 0]);
    f.add(rboxG(2.56, 1.41, .21, .095), m.walnut, [0, .85, 1.1]);
    for (let i = 0; i < 9; i++) f.add(rboxG(.254, 1.07, .115, .048), color, [(i - 4) * .258, .9, .955]);
    for (const side of [-1, 1]) {
      f.add(rboxG(.91, .16, .54, .07), m.linen, [side * .52, .72, .64], [.12, 0, side * .06]);
      shadow(x+side*1.67,UPPER,z+(rear?-.55:.55),.82,.77,0,"base");
      f.add(rboxG(.53,.066,.49,.015),m.iron,[side*1.67,.033,.55]);
      f.add(rboxG(.61, .55, .56, .045), m.walnut, [side * 1.67, .33, .55]);
      block(x + side * 1.67, z + (rear ? -.55 : .55), .61, .56, UPPER, UPPER + .7);
      // The other table carries the interactive lamp and Home Hub.
      if (side === (suite.x1 < 18 ? 1 : -1) * (rear ? -1 : 1)) continue;
      f.rod([side * 1.67, .6, .55], [side * 1.67, .95, .55], .026, m.brass);
      f.add(cylG(.13, .21, .27, 24), m.linen, [side * 1.67, 1.04, .55]);
    }
    // Quilted throw, rolled hem, nightstand aprons and drawer pulls.
    for (const side of [-1,1]) {
      f.add(rboxG(.556,.183,.026,.011),m.walnut,[side*1.67,.46,.263]);
      f.add(cylG(.026,.022,.035,12),m.brass,[side*1.67,.464,.238],[Math.PI/2,0,0]);
      f.add(rboxG(.634,.031,.575,.013),m.stone,[side*1.67,.614,.55]);
      f.rod([side*1.06,.701,-1.075],[side*1.06,.701,.13],.009,m.linen);
    }
    f.add(rboxG(2.185,.078,.19,.037),color,[0,.725,.095]);
    for (let i=-5;i<=5;i++) {
      f.add(rboxG(.189,.024,.995,.011),color,[i*.193,.715,-.52]);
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
    shadow(cabinetX,UPPER,cabinetZ,1.85,.66,cabinetYaw,"base");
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
      const glide = createMotion(0, .56, .65);
      let open = false, slide = 0;
      sharedSwitch(`drawer:${suite.id}:${y}`,()=>open,v=>open=v);
      const hitX = cabinetX - Math.sin(cabinetYaw) * .34;
      interact([.72, .2, 1.5], { x: hitX, y: UPPER + y, z: cabinetZ }, "Guest dresser drawer", 2.2,
        p => Math.abs(p.y - UPPER - EYE) < .4 && (p.x - hitX) * -Math.sin(cabinetYaw) > -.04,
        () => { open = !open; });
      updates.push(dt => {
        const next = .27 * glide(open ? 1 : 0, dt);
        if (slide === next) return;
        slide = next;
        front(slide);
      });
      block(cabinetX - Math.sin(cabinetYaw) * .43, cabinetZ, .39, 1.53, UPPER, UPPER + .9, () => slide < .06);
    }
    block(cabinetX, cabinetZ, .54, 1.74, UPPER, UPPER + 1);
    table(onWest ? x - 1.85 : x + 1.85, rear ? -5.15 : 11.75, UPPER, .82, .8, .48);
  }
  return {
    animate: (dt: number) => updates.forEach(update => update(dt)),
  };
}
