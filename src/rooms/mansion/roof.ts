import { downlights } from "./downlights";
import { housePower } from "./power";
import * as THREE from "three";
import { boxG, cylG } from "../auditorium/prop";
import { rng } from "../auditorium/tex";
import { bakeFixture } from "./light-fixtures";
import { LIFT } from "./basement";
import { ROOF, ROOF_Y } from "./layout";
import type { Kit } from "./kit";

export function buildRoof(root: THREE.Group, { batch, block, box, materials: m }: Kit) {
  const { x1, x2, z1, z2 } = ROOF;
  const x = (x1 + x2) / 2, z = (z1 + z2) / 2, floor = ROOF_Y;
  const concrete = new THREE.MeshStandardMaterial({ color: 0x6e7069, roughness: .85 });
  const paving = new THREE.MeshStandardMaterial({ color: 0x908a79, roughness: .82 });
  const moss = new THREE.MeshStandardMaterial({ color: 0x3c5038, roughness: 1 });
  const olive = new THREE.MeshStandardMaterial({ color: 0x647055, roughness: 1 });
  const fields = [[x1, LIFT.x1, z1, z2], [LIFT.x2, x2, z1, z2],
    [LIFT.x1, LIFT.x2, z1, LIFT.z1], [LIFT.x1, LIFT.x2, LIFT.z2, z2]];
  for (const [left, right, back, front] of fields) {
    box(right - left, .034, front - back, [(left + right) / 2, floor - .016, (back + front) / 2], paving);
  }
  for (const edge of [z1, z2]) {
    box(x2 - x1, 1.14, .29, [x, floor + .57, edge], concrete);
    box(x2 - x1 + .05, .075, .36, [x, floor + 1.16, edge], m.iron);
  }
  for (const edge of [x1, x2]) {
    box(.29, 1.14, z2 - z1, [edge, floor + .57, z], concrete);
    box(.36, .075, z2 - z1, [edge, floor + 1.16, z], m.iron);
  }
  // Leave a clear axis from the lift to the front parapet.
  const joint = new THREE.MeshStandardMaterial({ color: 0x5e5b52, roughness: .9 });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) box(1.45, .014, .022, [x + side * .72, floor + .007, -1.65 + i * 1.78], joint);
    box(.025, .014, 21.7, [x + side * 1.45, floor + .007, 8.7], joint);
  }
  const random = rng(610);
  const leaves = new THREE.IcosahedronGeometry(1, 1);
  for (const [px, pz] of [[8, -1], [28, -1], [8, 13], [28, 13]]) {
    box(3.6, .53, 1.05, [px, floor + .265, pz], concrete);
    box(3.48, .035, .95, [px, floor + .54, pz], moss);
    block(px, pz, 3.6, 1.05, floor, floor + .65);
    for (let i = 0; i < 12; i++) {
      const size = .24 + random() * .24;
      batch.add(leaves, i % 3 ? moss : olive, [px + (i - 5.5) * .28, floor + .52 + size * .5, pz + .32 * (random() - .5)],
        [0, random() * Math.PI, 0], [size, size * .88, size]);
    }
    box(2.75, .105, .49, [px, floor + .48, pz + 1.35], m.walnut, .015);
    for (const side of [-1, 1]) box(.17, .43, .43, [px + side, floor + .215, pz + 1.35], m.iron);
    block(px, pz + 1.35, 2.75, .49, floor, floor + .54);
  }
  // A sheltered concrete seating bay, with dark steel beams and timber slats.
  const shelterX = 18, shelterZ = 15.65;
  box(7.4, .025, 5, [shelterX, floor + .013, shelterZ], paving);
  for (const side of [-1, 1]) {
    for (const dz of [-2.1, 2.1]) {
      box(.17, 2.68, .17, [shelterX + side * 3.45, floor + 1.34, shelterZ + dz], m.iron);
      block(shelterX + side * 3.45, shelterZ + dz, .17, .17, floor, floor + 2.68);
    }
    box(.19, .23, 4.55, [shelterX + side * 3.45, floor + 2.68, shelterZ], m.iron);
  }
  for (let i = 0; i < 10; i++) box(7.15, .10, .19, [shelterX, floor + 2.83, shelterZ + (i - 4.5) * .48], m.walnut);
  for (const side of [-1, 1]) {
    const bx = shelterX + side * 2.58;
    box(.47, .091, 2.56, [bx, floor + .47, shelterZ], m.walnut, .02);
    for (const end of [-1, 1]) box(.33, .43, .15, [bx, floor + .215, shelterZ + end], concrete);
    block(bx, shelterZ, .47, 2.56, floor, floor + .54);
  }
  const lights = downlights(root, batch, m.hardware);
  for (const dx of [-1.55, 1.55]) for (const dz of [-1.06, 1.06]) {
    lights.place(shelterX + dx, floor + 2.77, shelterZ + dz, floor + .08, "roof", { radius: .175, intensity: 26, range: 4.9 });
  }
  const marker = m.glow.clone();
  housePower.listen(() => marker.color.setHex(housePower.on("roof") ? 0xe7b982 : 0x3d3430));
  const housing = boxG(.15, .32, .24);
  const lens = cylG(.066, .066, .025, 12);
  for (const edge of [x1 + .18, x2 - .18]) for (const pz of [-6, 4, 15]) {
    const px = edge + Math.sign(x - edge) * .12;
    batch.add(housing, m.iron, [edge, floor + .61, pz]);
    batch.add(lens, marker, [px, floor + .52, pz], [0, 0, Math.PI / 2]);
    const light = bakeFixture(new THREE.PointLight(0xffd8a6, 12, 3.3), "fixed");
    light.position.set(px, floor + .51, pz);
    root.add(light);
  }
}
