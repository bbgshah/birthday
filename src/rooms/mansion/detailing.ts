import * as THREE from "three";
import { cylG } from "../auditorium/prop";
import { bakeFixture } from "./light-fixtures";
import { trayCeiling } from "./tray-ceiling";
import { type Circuit } from "./power";
import { circuitGlow, type Kit } from "./kit";
import { buildChandelier, chandelierLights } from "./chandelier";
import { GARDEN_BOLLARDS } from "./garden-path-lights.ts";
import { CORE, STAIR, SUITES } from "./layout";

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
  trayCeiling(root, batch, { x: STAIR.x, z: STAIR.z, y: 8.69, width: 9.65, depth: 12.5 });
  buildChandelier(batch, m, { x: STAIR.x, y: 0, z: STAIR.z }, "foyer");
  chandelierLights(root, STAIR.x, STAIR.z);
  // Soft baked room fills are separate from the decorative tray in the entrance.
  function fill(x: number, y: number, z: number, output: number, range: number, bedroom = false) {
    const light = bakeFixture(new THREE.PointLight(0xffdfbd,output,range),bedroom ? "bedroom" : "fixed");
    light.position.set(x,y,z);
    root.add(light);
  }
  for (const x of [7.35,28.6]) for (const z of [-6.5,1.2,8.4,15.7]) fill(x,3.07,z,15,5.8);
  for (const z of [-5.5,17.9]) fill(STAIR.x,3.04,z,13,6.4);
  for (const suite of SUITES) fill((suite.x1+suite.x2)/2,7.40,(suite.z1+suite.z2)/2,22,6.4,true);

  // Flush downlights sit just below the slab. The wider reflector ring
  // remains visible with the circuit off and shares the other metal finishes.
  function downlight(x: number, y: number, z: number, circuit: Circuit) {
    batch.add(cylG(.127,.123,.023,24), bronze,[x,y-.012,z]);
    batch.add(cylG(.106,.101,.013,24),m.iron,[x,y-.029,z]);
    batch.add(cylG(.079,.083,.006,24),lens(circuit),[x,y-.037,z]);
  }
  function slot(x:number, y:number, z:number, span:number, circuit:Circuit) {
    box(span,.052,.165,[x,y-.027,z],m.iron);
    box(span-.04,.014,.119,[x,y-.058,z],bronze);
    box(span-.09,.015,.069,[x,y-.067,z],lens(circuit));
  }
  // Ground-floor landing and foyer only.
  slot(18,3.998,-1.68,2.85,"foyer");
  fill(18,3.058,-1.67,12,5.6);
  for (const x of [16.85,19.15]) downlight(x,3.998,.15,"foyer");
  fill(18,2.898,.55,9,5.5);
  for (const sign of [-1,1]) {
    for (const z of [-.28,2.72]) {
      downlight(18+sign*4.15,3.999,z,"foyer");
      fill(18+sign*4.15,3.06,z,7,4.8);
    }
  }
  for (const x of [7.35,28.6]) for (const z of [-6.5,1.2,8.4,15.7]) {
    const circuit = x < 18 ? (z < 0 ? "kitchen" : z < 11.7 ? "westGames" : "westLounge")
      : (z < 0 ? "bath" : z < 11.7 ? "eastGames" : "eastLounge");
    for (const dx of [-1.35,1.35]) downlight(x+dx,z > 0 && z < 5.35 ? 3.986 : 3.935,z,circuit);
  }
  // Suspended opal pendants over the island and dining table.
  for (const [x,z,top,circuit] of [[7.5,-7.48,2.14,"kitchen"],[28.6,15.7,2.07,"eastLounge"]] as const) {
    box(.18,.045,2.1,[x,3.91,z],bronze,.012);
    for (const offset of [-.77,0,.77]) {
      batch.rod([x,3.9,z+offset],[x,top+.16,z+offset],.009,m.iron);
      batch.add(cylG(.044,.061,.105,16),m.brass,[x,top+.15,z+offset]);
      batch.add(cylG(.105,.205,.17,32),bronze,[x,top+.032,z+offset]);
      batch.add(cylG(.198,.191,.025,32),lens(circuit),[x,top-.059,z+offset]);
    }
    fill(x,top-.2,z,3.1,2.8);
  }
  for (const z of [CORE.z1 + .12, CORE.z2 - .12]) {
    const doorX = z < 0 ? 14 : 18;
    for (const dz of [-.18, .18]) box(2.66, .008, .025, [doorX, .009, z + dz], bronze);
  }

  const garden = exterior.batch;
  for(const {x,z,range,power} of GARDEN_BOLLARDS){
    garden.add(cylG(.12,.16,.10,16),m.limestone,[x,.052,z]);
    garden.add(cylG(.048,.064,.51,16),m.steel,[x,.32,z]);
    garden.add(cylG(.063,.063,.09,20),lens("grounds"),[x,.56,z]);
    garden.add(cylG(.071,.069,.015,20),m.hardware,[x,.505,z]);
    garden.add(cylG(.079,.075,.027,20),m.steel,[x,.618,z]);
    exterior.block(x,z,.31,.31,0,.65);
    const light=bakeFixture(new THREE.PointLight(0xffdeb3,power,range),"fixed");
    light.position.set(x,.57,z);
    light.userData.gardenPathLight=true;
    root.add(light);
  }
}
