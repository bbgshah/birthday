import * as THREE from "three";
import { AUDITORIUM, GARAGE } from "../auditorium/layout";
import { rboxG } from "../auditorium/prop";
import type { Kit } from "./kit";

export function buildPavilion({ batch, box, materials: m, column }: Kit) {
  const a = AUDITORIUM;
  const cx = (a.x1 + a.x2) / 2, cz = (a.z1 + a.z2) / 2;
  const w = a.x2 - a.x1, d = a.z2 - a.z1;
  const face = a.z2 + .25;
  for (const z of [a.z1 - .23, face]) {
    box(w + .45, a.height, .18, [cx, a.height / 2, z], m.limestone);
    for (const y of [.32, 4.05, 8.1, 11.77]) {
      box(w + .7, .24, .31, [cx, y, z + Math.sign(z - cz) * .09], m.trim, .045);
    }
  }
  for (const x of [a.x1 + .75, a.x2 - .75, cx - 3.45, cx + 3.45]) column(x, face + .24, 0, 11.6, .22);
  for (const x of [cx - 7, cx, cx + 7]) {
    for (const y of [1.1, 5, 8.85]) {
      const arch = new THREE.Shape();
      arch.moveTo(-.8, 0);
      arch.lineTo(.8, 0);
      arch.lineTo(.8, 1.25);
      arch.absarc(0, 1.25, .8, 0, Math.PI, false);
      arch.lineTo(-.8, 0);
      batch.add(new THREE.ShapeGeometry(arch, 14), m.iron, [x, y, face + .105]);
      const curve = new THREE.Path();
      curve.moveTo(-.86, 0);
      curve.lineTo(.86, 0);
      curve.lineTo(.86, 1.25);
      curve.absarc(0, 1.25, .86, 0, Math.PI, false);
      curve.lineTo(-.86, 0);
      const points = curve.getPoints(18).map(p => new THREE.Vector3(p.x, p.y, 0));
      batch.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 32, .085, 8, false), m.trim, [x, y, face + .12]);
      box(.049, 1.99, .046, [x, y + .99, face + .14], m.brass);
      box(1.64, .047, .046, [x, y + 1.23, face + .14], m.brass);
      box(2, .12, .4, [x, y - .08, face + .14], m.trim, .04);
    }
  }
  const roof = new THREE.SphereGeometry(1, 54, 16, 0, 2 * Math.PI, 0, Math.PI / 2);
  batch.add(roof, m.slate, [cx, a.height, cz], [0, 0, 0], [w * .525, 2.25, d * .55]);
  box(w + .9, .3, d + .9, [cx, a.height, cz], m.trim, .06);

  const g = GARAGE, gw = g.x2 - g.x1, gd = g.z2 - g.z1;
  const gx = (g.x1 + g.x2) / 2, gz = (g.z1 + g.z2) / 2;
  for (const z of [g.z1 - .2, g.z2 + .2]) box(gw + .5, g.height, .22, [gx, g.height / 2, z], m.limestone);
  box(.22, g.height, gd + .5, [g.x1 - .22, g.height / 2, gz], m.limestone);
  box(gw + .65, .35, gd + .65, [gx, g.height + .19, gz], m.slate, .12);
  for (const x of [gx - 5.7, gx + 5.7]) {
    const door = batch.frame(x, 0, g.z2 + .34);
    door.add(rboxG(7.5, 3.05, .13, .095), m.walnut, [0, 1.53, 0]);
    for (let i = 0; i < 10; i++) door.rod([-3.65, .19 + i * .3, .079], [3.65, .19 + i * .3, .079], .017, m.brass);
  }
}
