import * as THREE from "three";
import { cylG, rboxG } from "../auditorium/prop";
import { bakeFixture } from "./light-fixtures";
import { downlights } from "./downlights";
import { circuitAt, type Circuit } from "./power";
import { circuitGlow, type Kit } from "./kit";
import { CORE, SUITES, UPPER } from "./layout";

export function buildEstateDetails(interior: Kit, exterior: Kit, root: THREE.Group) {
  const { batch, box, materials: m } = interior;
  const diffuser = new THREE.MeshBasicMaterial({ color: 0xffdfb4 });
  const lenses = new Map<Circuit, THREE.MeshBasicMaterial>();
  function lens(circuit: Circuit) {
    let material = lenses.get(circuit);
    if (!material) lenses.set(circuit, material = circuitGlow(diffuser, circuit));
    return material;
  }
  const bronze = new THREE.MeshStandardMaterial({ color: 0x665344, roughness: .42, metalness: .43 });
  const fixtures = downlights(root, batch, m.hardware);
  const bedroomLights: THREE.SpotLight[] = [];

  // Stagger the upper lights over the open gallery rather than aiming through the marble slabs.
  for (const z of [3.5, 8.5, 13.5]) {
    for (const x of [16.2, 19.8]) fixtures.place(x, 8.69, z, .1, "gallery",
      { radius: .29, intensity: 116, range: 11.4, angle: .56, beam: z !== 8.5 });
  }
  for (const x of [7, 9.55, 12.35, 23.65, 26.45, 29]) {
    for (const z of [-6.2, .3, 7.3, 14.6, 17.9]) {
      const circuit = circuitAt({ x, y: 2.5, z });
      if ((x === 12.35 || x === 23.65) && z === 7.3) continue;
      fixtures.place(x, 3.94, z, .08, circuit, { beam: z !== .3 && z !== 17.9 });
    }
  }
  for (const x of [14.4, 18, 21.6]) {
    fixtures.place(x, 3.99, -.8, .05, "foyer", { radius: .28, intensity: 49 });
    fixtures.place(x, 3.99, 18.35, .05, "foyer", { radius: .24, intensity: 49, beam: false });
    fixtures.place(x, 8.69, 17.9, UPPER + .05, "gallery", { radius: .25, intensity: 51 });
    fixtures.place(x, 8.69, -2.25, UPPER + .05, "gallery", { radius: .25, intensity: 51, beam: false });
  }
  for (const suite of SUITES) {
    const x = (suite.x1 + suite.x2) / 2, z = (suite.z1 + suite.z2) / 2;
    for (const dx of [-1.7, 1.7]) for (const dz of [-1.9, 1.9]) {
      bedroomLights.push(fixtures.place(x + dx, 8.69, z + dz, UPPER + .05, suite.id,
        { radius: .18, intensity: 33, layer: "bedroom", beam: dz < 0 }));
    }
  }

  // Fill the long rear corridor and the dark ends of the upper gallery.
  for (const x of [13.3, 22.7]) {
    fixtures.place(x, 3.94, -7.25, .08, "foyer",
      { radius: .19, intensity: 33, angle: .76, range: 6.2, beam: false });
    fixtures.place(x, 8.69, 2.55, UPPER + .08, "gallery",
      { radius: .18, intensity: 31, angle: .78, range: 6.2, beam: false });
  }
  // Low-intensity cove bounce reveals the rotunda walls and underside of the gallery.
  for (const x of [12.8, 23.2]) for (const z of [3.3, 9.3, 15.7]) {
    const fill = new THREE.PointLight(0xffe7cd, 6.8, 5.8);
    fill.position.set(x, 3.77, z);
    root.add(bakeFixture(fill, "fixed"));
  }

  // A flush limestone lift surround, with two recessed reveal lights at each public landing.
  for (const floor of [0, UPPER]) for (const side of [-1, 1]) {
    const x = 18 + side * 1.98;
    box(.18, 2.62, .24, [x, floor + 1.31, -2.38], m.limestone, .017);
    box(.055, 1.85, .044, [x, floor + 1.48, -2.24], bronze, .011);
    box(.025, 1.32, .016, [x, floor + 1.49, -2.213], lens("lift"), .004);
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
      box(.072, .31, .07, [x, 2.62, z - Math.sign(z) * .22], lens("foyer"), .02);
      const light = new THREE.PointLight(0xffdeb3, 5, 3.9);
      light.position.set(x, 2.62, z - Math.sign(z) * .45);
      root.add(bakeFixture(light, "fixed"));
    }
  }
  for (const x of [11.2, 24.8]) {
    for (const z of [-6.8, -1.1, 5.6, 12.4, 17.8]) {
      const side = x < 18 ? 1 : -1;
      box(.055, .39, .23, [x, 2.45, z], bronze, .018);
      batch.add(rboxG(.068, .28, .112, .027), lens("foyer"), [x + side * .042, 2.45, z]);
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
      garden.add(cylG(.063, .063, .09, 12), lens("grounds"), [x, .56, z]);
      garden.add(cylG(.079, .075, .027, 12), m.steel, [x, .618, z]);
      const light = new THREE.PointLight(0xffdeb3, 3.3, 2.6);
      light.position.set(x, .57, z);
      root.add(bakeFixture(light, "fixed"));
    }
  }
  return (strength: number) => {
    for (const suite of SUITES) fixtures.setStrength(suite.id, strength);
    for (const source of bedroomLights) source.intensity = 33 * strength;
  };
}
