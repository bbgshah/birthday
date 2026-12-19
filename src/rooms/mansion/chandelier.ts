import * as THREE from "three";
import { cylG, type V3 } from "../auditorium/prop";
import { bakeFixture } from "./light-fixtures";
import { circuitGlow, type Kit } from "./kit";
import type { Circuit } from "./power";

type Finish = { hardware: THREE.Material; trim: THREE.Material; polishedSteel?: Kit["materials"]["polishedSteel"] };

export function buildChandelier(batch: Kit["batch"], materials: Finish, at: V3 | { x: number; y: number; z: number }, circuit: Circuit) {
  const p = Array.isArray(at) ? { x: at[0], y: at[1], z: at[2] } : at;
  const frame = batch.frame(p.x, p.y, p.z);
  const silver = materials.hardware;
  // The crystal uses the baked room reflection to show facets without a refraction pass.
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xdce7ef, roughness: .13, metalness: .78, clearcoat: 1,
    clearcoatRoughness: .09, transparent: true, opacity: .56, depthWrite: false,
    envMap: materials.polishedSteel?.envMap ?? null, envMapIntensity: 1.06,
    userData: { estateReflection: "glass" },
  });
  const wax = materials.trim;
  const flame = circuitGlow(new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3.3, 1.94, .80) }), circuit);
  const pearl = new THREE.SphereGeometry(1, 10, 7);
  const drop = new THREE.LatheGeometry([
    new THREE.Vector2(0, -.9), new THREE.Vector2(.60, -.69), new THREE.Vector2(1, -.22),
    new THREE.Vector2(.73, .39), new THREE.Vector2(.24, .82), new THREE.Vector2(0, 1),
  ], 8);
  const bulb = new THREE.LatheGeometry([
    new THREE.Vector2(0, 0), new THREE.Vector2(.047, .022), new THREE.Vector2(.060, .11),
    new THREE.Vector2(.039, .21), new THREE.Vector2(0, .29),
  ], 12);
  const ring = new THREE.TorusGeometry(1, .095, 8, 28);
  function horizontalRing(radius: number, y: number) {
    frame.add(ring, glass, [0, y, 0], [Math.PI / 2, 0, 0], radius);
  }
  function pendant(x: number, y: number, z: number, size: number) {
    frame.add(pearl, glass, [x, y - size * .26, z], [0, 0, 0], size * .15);
    frame.add(drop, glass, [x, y - size * .87, z], [0, Math.PI / 8, 0], [size * .35, size * .55, size * .35]);
  }

  frame.add(cylG(.35, .38, .09, 32), silver, [0, 8.57, 0]);
  frame.add(cylG(.14, .20, .085, 24), glass, [0, 8.49, 0]);
  // Alternating clear oval links read as a glass chain against the lit ceiling.
  const link = new THREE.TorusGeometry(.059, .011, 7, 20);
  for (let i = 0; i < 10; i++) {
    frame.add(link, glass, [0, 8.38 - i * .137, 0], [0, i % 2 ? Math.PI / 2 : 0, 0], [.73, 1.49, .85]);
  }
  frame.rod([0, 7.13, 0], [0, 8.48, 0], .008, glass, 8);
  frame.add(cylG(.074, .108, 1.40, 16), glass, [0, 6.39, 0]);
  frame.add(cylG(.05, .06, 1.14, 12), silver, [0, 6.36, 0]);
  frame.add(pearl, glass, [0, 6.78, 0], [0, 0, 0], [.19, .21, .19]);
  frame.add(pearl, glass, [0, 5.77, 0], [0, 0, 0], [.23, .14, .23]);
  horizontalRing(.27, 7.07);
  horizontalRing(.28, 5.79);
  pendant(0, 5.63, 0, .29);

  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4, dx = Math.cos(angle), dz = Math.sin(angle);
    const height = i % 2 ? 6.14 : 6.00;
    const point = (r: number, y: number): V3 => [dx * r, y, dz * r];
    const arm = new THREE.CatmullRomCurve3([[.13, 5.94], [.34, 5.77], [.63, 5.69], [.92, 5.79], [1.06, height]]
      .map(([r, y]) => new THREE.Vector3(...point(r, y))));
    const tube = new THREE.TubeGeometry(arm, 24, .044, 8, false);
    frame.add(tube, glass, [0, 0, 0]);
    frame.add(cylG(.096, .062, .073, 12), silver, point(1.06, height - .066));
    // A strand joins neighbouring drip pans, alternating high and low.
    let prev = point(1.06, height);
    for (let j = 1; j <= 12; j++) {
      const u = j / 12, a = Math.atan2(dz, dx) + u * Math.PI / 4;
      const y = height + (i % 2 ? -.14 : .14) * u - .86 * u * (1 - u);
      const next: V3 = [1.06 * Math.cos(a), y, 1.06 * Math.sin(a)];
      frame.rod(prev, next, .005, silver, 5);
      if (j < 12) frame.add(pearl, glass, next, [0, 0, 0], j % 2 ? .016 : .026);
      if (j === 6) pendant(...next, .19);
      prev = next;
    }
    tube.dispose();
    frame.add(cylG(.17, .10, .07, 20), glass, point(1.06, height));
    frame.add(ring, glass, point(1.06, height + .037), [Math.PI / 2, 0, 0], .155);
    frame.add(cylG(.050, .057, .19, 16), wax, point(1.06, height + .123));
    frame.add(bulb, flame, point(1.06, height + .214));
    for (let j = -1; j <= 1; j++) {
      pendant(dx * 1.08 - dz * j * .106, height, dz * 1.08 + dx * j * .106, j === 0 ? .24 : .16);
    }
    pendant(dx * .63, 5.68, dz * .63, .17);
    pendant(dx * .23, 7.06, dz * .23, .18);
  }
  for (const geometry of [pearl, drop, bulb, ring, link]) geometry.dispose();
}

// Baked light sources for the foyer chandelier.
export function chandelierLights(root: THREE.Group, x: number, z: number) {
  const add = (power: number, color: number, px: number, py: number, pz: number) => {
    const light = bakeFixture(new THREE.PointLight(color, power, 9.6), "fixed");
    light.position.set(px, py, pz);
    root.add(light);
  };
  for (let i = 0; i < 8; i += 2) {
    const angle = i * Math.PI / 4;
    add(9, 0xffe2bd, x + Math.cos(angle) * .85, 6.24, z + Math.sin(angle) * .85);
  }
  add(14, 0xffdfb9, x, 5.62, z);
}
