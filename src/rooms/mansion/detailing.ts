import * as THREE from "three";
import { cylG } from "../auditorium/prop";
import { bakeFixture } from "./light-fixtures";
import { trayCeiling } from "./tray-ceiling";
import { type Circuit } from "./power";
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
  trayCeiling(root, batch, { x: 18, z: 8.5, y: 8.69, width: 9.7, depth: 15.8, circuit: "gallery",
    drop: .40, output: 16, range: 11.5 });
  for (const z of [-5.45, -.2, 18.2]) {
    trayCeiling(root, batch, { x: 18, z, y: 3.99, width: 11.7, depth: z === -5.45 ? 4.6 : 2.2,
      circuit: "foyer", output: 8.5 });
  }
  for (const [x, circuits] of [[7.45,["kitchen","westGames","westLounge"]], [28.55,["bath","eastGames","eastLounge"]]] as const) {
    const spans = [[-6.48,4.9],[4.35,12.9],[15.63,6.5]];
    spans.forEach(([z,depth], i) => {
      trayCeiling(root, batch, { x,z,y:3.95,width:5.1,depth,circuit:circuits[i],output:8.8 });
    });
  }
  const bedroomLights = SUITES.map(suite => trayCeiling(root,batch, {
    x:(suite.x1+suite.x2)/2,z:(suite.z1+suite.z2)/2,y:8.69,
    width:suite.x2-suite.x1-1.38,depth:suite.z2-suite.z1-1.38,
    circuit:suite.id,layer:"bedroom",output:9,
  }));
  for (const z of [-.55,17.93]) trayCeiling(root,batch, {
    x:18,z,y:8.69,width:9,depth:1.72,circuit:"gallery",output:7.7,
  });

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
  return (strength: number) => bedroomLights.forEach(dim => dim(strength));
}
