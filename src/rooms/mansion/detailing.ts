import * as THREE from "three";
import { cylG, rboxG } from "../auditorium/prop";
import { bakeFixture, type LightLayer } from "./light-fixtures";
import type { Kit } from "./kit";
import { CORE, LIFT_WALK, SUITES, UPPER } from "./layout";

export function buildEstateDetails(interior: Kit, exterior: Kit, root: THREE.Group) {
  const { batch, box, materials: m } = interior;
  const diffuser = new THREE.MeshBasicMaterial({ color: 0xffdfb4 });
  const bedroomDiffuser = diffuser.clone();
  const recess = new THREE.MeshStandardMaterial({ color: 0x69584a, roughness: .64 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0x665344, roughness: .42, metalness: .43 });
  const bedroomPanels: THREE.SpotLight[] = [];

  function panel(x: number, y: number, z: number, width: number, length: number, power: number, range: number,
    layer: LightLayer = "fixed") {
    const lens = layer === "bedroom" ? bedroomDiffuser : diffuser;
    box(width + .13, .074, length + .13, [x, y + .014, z], recess, .015);
    box(width + .05, .034, length + .05, [x, y - .018, z], bronze, .012);
    box(width, .018, length, [x, y - .041, z], lens, .008);
    const source = new THREE.SpotLight(0xffdeb3, power, range, 1.25, .52, 2);
    source.position.set(x, y - .10, z);
    source.target.position.set(x, y - 1, z);
    root.add(bakeFixture(source, layer, length), source.target);
    if (layer === "bedroom") bedroomPanels.push(source);
  }

  // Broad ceiling panels in the atrium, with a separate circuit underneath its bridge.
  for (const z of [.3, 5.65, 11, 16.35]) {
    panel(18, 8.65, z, .46, 2.45, 86, 9.1);
    panel(18, UPPER - .23, z, .37, 2.25, 64, 6.8);
  }
  for (const x of [LIFT_WALK.x1 + .11, LIFT_WALK.x2 - .11]) {
    box(.13, .10, 20.9, [x, UPPER - .20, 8.08], m.walnut, .012);
    box(.043, .028, 20.9, [x, UPPER - .259, 8.08], bronze);
  }

  // Side galleries and ground-floor lounge, dining, games and service rooms.
  for (const x of [8, 28]) {
    panel(x, 8.65, 2.1, .31, 3.5, 69, 7.1);
    for (const z of [-6.5, 1.7, 8.7, 15.15]) panel(x, UPPER - .28, z, .37, 2.85, 72, 6.8);
  }
  for (const x of [14.25, 21.75]) {
    for (const z of [6.8, 12.4]) panel(x, 8.63, z, .22, 3.65, 58, 7.5);
    panel(x, UPPER - .23, 17.8, .24, 1.65, 54, 6.8);
    panel(x, 8.64, -4.3, .29, 2.45, 64, 7.4);
  }
  for (const suite of SUITES) {
    const x = (suite.x1 + suite.x2) / 2;
    const z = (suite.z1 + suite.z2) / 2;
    panel(x - 2.36, 8.66, z, .17, 3.75, 44, 7.2, "bedroom");
    panel(x + 2.36, 8.66, z, .17, 3.75, 44, 7.2, "bedroom");
  }

  // A flush limestone lift surround, with two recessed reveal lights at each public landing.
  for (const floor of [0, UPPER]) for (const side of [-1, 1]) {
    const x = 18 + side * 1.98;
    box(.18, 2.62, .24, [x, floor + 1.31, -2.38], m.limestone, .017);
    box(.055, 1.85, .044, [x, floor + 1.48, -2.24], bronze, .011);
    box(.025, 1.32, .016, [x, floor + 1.49, -2.213], diffuser, .004);
    const light = new THREE.PointLight(0xffdeb3, 4.5, 3.8);
    light.position.set(x, floor + 1.8, -2.07);
    root.add(bakeFixture(light, "fixed"));
  }
  // Bronze thresholds and wall lights keep the walking route visible at night.
  for (const z of [CORE.z1 + .12, CORE.z2 - .12]) {
    const doorX = z < 0 ? 14 : 18;
    for (const dz of [-.18, .18]) box(2.66, .008, .025, [doorX, .009, z + dz], bronze);
    for (const x of [doorX - 1.75, doorX + 1.75]) {
      box(.15, .42, .12, [x, 2.62, z - Math.sign(z) * .16], bronze, .026);
      box(.072, .31, .07, [x, 2.62, z - Math.sign(z) * .22], diffuser, .02);
      const light = new THREE.PointLight(0xffdeb3, 5, 3.9);
      light.position.set(x, 2.62, z - Math.sign(z) * .45);
      root.add(bakeFixture(light, "fixed"));
    }
  }
  for (const x of [11.2, 24.8]) {
    for (const z of [-6.8, -1.1, 5.6, 12.4, 17.8]) {
      const side = x < 18 ? 1 : -1;
      box(.055, .39, .23, [x, 2.45, z], bronze, .018);
      batch.add(rboxG(.068, .28, .112, .027), diffuser, [x + side * .042, 2.45, z]);
      const light = new THREE.PointLight(0xffdeb3, 3, 3.2);
      light.position.set(x + side * .19, 2.45, z);
      root.add(bakeFixture(light, "fixed"));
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
      const light = new THREE.PointLight(0xffdeb3, 3.3, 2.6);
      light.position.set(x, .57, z);
      root.add(bakeFixture(light, "fixed"));
    }
  }
  return (strength: number) => {
    bedroomDiffuser.color.setHex(0xffdfb4).multiplyScalar(.07 + .93 * strength);
    for (const source of bedroomPanels) source.intensity = 44 * strength;
  };
}
