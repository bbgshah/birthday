import { bakeFixture } from "./baked-lighting";
import * as THREE from "three";
import { cylG, rboxG } from "../auditorium/prop";
import type { Kit } from "./kit";
import { CORE, UPPER } from "./layout";

export function buildEstateDetails(interior: Kit, exterior: Kit, root: THREE.Group) {
  const { batch, box, materials: m } = interior;
  const diffuser = new THREE.MeshBasicMaterial({ color: 0xffe2ba, toneMapped: false });
  const insert = new THREE.MeshPhysicalMaterial({ color: 0x272d34, roughness: .22, metalness: .25, clearcoat: .7 });
  insert.userData.estateReflection = "finish";
  insert.envMap = m.marble.envMap;
  insert.envMapIntensity = .36;
  const tip = cylG(.078, .078, .022, 24);
  const trim = cylG(.122, .122, .04, 24);
  for (const x of [8.6, 27.4]) {
    // The same layout extends across the two side halls.
    for (const delta of [-1.17, 1.17]) {
      box(.037, .008, 5.64, [x + delta, UPPER + .006, 2.19], m.steel);
      box(.057, .009, 5.64, [x + delta * 1.09, UPPER + .006, 2.19], insert);
      box(.065, .075, 5.8, [x + delta, 8.49, 2.18], m.trim, .014);
      box(.025, .032, 5.55, [x + delta * .91, 8.43, 2.18], diffuser, .006);
      box(.036, .008, 26.54, [x + delta, .004, 4.8], m.brass);
    }
    for (const z of [.15, 2.18, 4.19]) {
      batch.add(trim, m.steel, [x, 8.56, z]);
      batch.add(tip, diffuser, [x, 8.53, z]);
      const light = new THREE.SpotLight(0xffead0, 34, 6.4, .94, .79, 2);
      light.position.set(x, 8.47, z);
      light.target.position.set(x, UPPER, z);
      root.add(bakeFixture(light, "fixed"), light.target);
    }
    for (const z of [-3, 10.5]) {
      batch.add(trim, m.steel, [x, 4.16, z]);
      batch.add(tip, diffuser, [x, 4.13, z]);
      const light = new THREE.SpotLight(0xffead0, 73, 8, .99, .83, 2);
      light.position.set(x, 4.07, z);
      light.target.position.set(x, 0, z);
      root.add(bakeFixture(light, "fixed"), light.target);
    }
  }

  for (const z of [-1.8, 3.6, 9.0, 14.4]) {
    batch.add(trim, m.iron, [18, 8.686, z]);
    batch.add(tip, diffuser, [18, 8.658, z]);
    const light = new THREE.SpotLight(0xffead0, 48, 7.4, .92, .83, 2);
    light.position.set(18, 8.61, z);
    light.target.position.set(18, UPPER, z);
    root.add(bakeFixture(light, "fixed"), light.target);
  }

  // Stone thresholds articulate the full-height entrance and veranda glazing.
  for (const z of [CORE.z1 + .12, CORE.z2 - .12]) {
    const doorX = z < 0 ? 14 : 18;
    for (const dz of [-.18, .18]) box(2.66, .008, .025, [doorX, .009, z + dz], m.steel);
    for (const x of [doorX - 1.75, doorX + 1.75]) {
      box(.15, .42, .12, [x, 2.62, z - Math.sign(z) * .16], m.steel, .026);
      box(.072, .31, .07, [x, 2.62, z - Math.sign(z) * .22], diffuser, .02);
    }
  }
  for (const x of [11.2, 24.8]) {
    for (const z of [-6.8, -1.1, 5.6, 12.4, 17.8]) {
      const s = x < 18 ? 1 : -1;
      box(.055, .39, .23, [x, 2.45, z], m.steel, .018);
      batch.add(rboxG(.068, .28, .112, .027), diffuser, [x + s * .042, 2.45, z]);
    }
  }

  const garden = exterior.batch;
  for (const z of [-13.4, -17.6, -21.8, -26, -28.4]) {
    for (const side of [-1, 1]) {
      const x = (z > -20 ? 14 : 18) + side * 1.57;
      garden.add(cylG(.12, .16, .10, 12), m.limestone, [x, .052, z]);
      garden.add(cylG(.048, .064, .51, 12), m.steel, [x, .32, z]);
      garden.add(cylG(.063, .063, .09, 12), diffuser, [x, .56, z]);
      garden.add(cylG(.079, .075, .027, 12), m.steel, [x, .618, z]);
    }
  }
}
