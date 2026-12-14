import * as THREE from "three";
import { cylG } from "../auditorium/prop";
import { bakeFixture } from "./light-fixtures";
import { trayCeiling } from "./tray-ceiling";
import { type Circuit } from "./power";
import { circuitGlow, type Kit } from "./kit";
import { buildVaseLight } from "./vase-light";
import { CORE, STAIR, SUITES, UPPER } from "./layout";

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
  trayCeiling(root,batch,{x:STAIR.x,z:STAIR.z,y:8.69,width:9.65,depth:12.5,circuit:"foyer",
    drop:.36,output:11,range:10.4});
  buildVaseLight(root,interior);
  // Soft baked room fills are separate from the decorative tray in the entrance.
  function fill(x: number, y: number, z: number, output: number, range: number, bedroom = false) {
    const light = bakeFixture(new THREE.PointLight(0xffdfbd,output,range),bedroom ? "bedroom" : "fixed");
    light.position.set(x,y,z);
    root.add(light);
    return light;
  }
  for (const x of [7.35,28.6]) for (const z of [-6.5,1.2,8.4,15.7]) fill(x,3.07,z,15,5.8);
  for (const z of [-5.5,17.9]) fill(STAIR.x,3.04,z,13,6.4);
  const bedroomLights = SUITES.map(suite =>
    fill((suite.x1+suite.x2)/2,7.40,(suite.z1+suite.z2)/2,22,6.4,true));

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
  for (const z of [CORE.z1 + .12, CORE.z2 - .12]) {
    const doorX = z < 0 ? 14 : 18;
    for (const dz of [-.18, .18]) box(2.66, .008, .025, [doorX, .009, z + dz], bronze);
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
  return (strength: number) => bedroomLights.forEach(light => { light.intensity = 22 * strength; });
}
