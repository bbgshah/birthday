import * as THREE from "three";
import { MeshBasicNodeMaterial, MeshStandardNodeMaterial } from "three/webgpu";
import { float, normalView, positionViewDirection, smoothstep, texture, uniform, uv } from "three/tsl";
import { Batch, cylG } from "../auditorium/prop";
import { paint } from "../auditorium/tex";
import { bakeFixture, type LightLayer } from "./light-fixtures";
import { housePower, type Circuit } from "./power";

let optics: ReturnType<typeof textures> | undefined;

function textures() {
  const size = 128;
  const lens = paint(size, size, (c, w, h) => {
    const gradient = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * .72);
    gradient.addColorStop(0, "#fff4df");
    gradient.addColorStop(.72, "#f9d7a7");
    gradient.addColorStop(1, "#a78063");
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
    for (let y = 2; y < h; y += 5) for (let x = 2; x < w; x += 5) {
      c.fillStyle = "#ffe7bd80";
      c.beginPath();
      c.arc(x + (y % 2 ? 2 : 0), y, 1.6, 0, 2 * Math.PI);
      c.fill();
    }
  });
  const bump = paint(size, size, (c, w, h) => {
    c.fillStyle = "#747474";
    c.fillRect(0, 0, w, h);
    for (let y = 2; y < h; y += 5) for (let x = 2; x < w; x += 5) {
      const gradient = c.createRadialGradient(x, y, 0, x, y, 2.5);
      gradient.addColorStop(0, "#ededed");
      gradient.addColorStop(1, "#747474");
      c.fillStyle = gradient;
      c.fillRect(x - 2.5, y - 2.5, 5, 5);
    }
  }, false);
  return { lens, bump };
}

export function downlights(root: THREE.Group, batch: Batch, trim: THREE.MeshStandardMaterial) {
  const maps = optics ??= textures();
  const baffle = new THREE.MeshStandardMaterial({ color: 0x36343a, metalness: .41, roughness: .5 });
  const holders = new Map<Circuit, { lens: MeshStandardNodeMaterial; aura: MeshBasicNodeMaterial; level: ReturnType<typeof uniform<"float">> }>();

  function materials(circuit: Circuit) {
    const cached = holders.get(circuit);
    if (cached) return cached;
    const level = uniform(1);
    const power = housePower.level(circuit).mul(level);
    const lens = new MeshStandardNodeMaterial({
      color: 0xb4a89a, roughness: .27, map: maps.lens, bumpMap: maps.bump, bumpScale: .009,
    });
    lens.emissiveNode = texture(maps.lens).rgb.mul(power.mul(2.4));

    const aura = new MeshBasicNodeMaterial({
      color: 0xffd8a8, transparent: true, depthWrite: false, side: THREE.BackSide,
      blending: THREE.AdditiveBlending, toneMapped: false,
    });
    // The cone renders one surface per ray. Depth testing clips it behind the furniture and walls.
    const v = uv().y;
    const axial = smoothstep(0, .38, v).mul(float(1).sub(smoothstep(.87, 1, v)));
    const feather = smoothstep(.08, .88, normalView.dot(positionViewDirection).abs());
    aura.opacityNode = power.mul(axial).mul(feather).mul(.028);
    const result = { lens, aura, level };
    holders.set(circuit, result);
    return result;
  }

  return {
    place(x: number, y: number, z: number, floor: number, circuit: Circuit,
      { radius = .22, intensity = 38, angle = .69, layer = "fixed", beam = true, range = 7.2, visualOnly = false }:
      { radius?: number; intensity?: number; angle?: number; layer?: LightLayer; beam?: boolean; range?: number; visualOnly?: boolean } = {}) {
      const { lens, aura } = materials(circuit);
      batch.add(cylG(radius * 1.32, radius * 1.32, .061, 32), trim, [x, y - .018, z]);
      batch.add(cylG(radius * 1.21, radius * 1.14, .037, 32), baffle, [x, y - .050, z]);
      batch.add(cylG(radius, radius * .96, .019, 32), lens, [x, y - .072, z]);
      const light = new THREE.SpotLight(0xffdfb9, intensity, range, angle, .65, 2);
      light.position.set(x, y - .11, z);
      light.target.position.set(x, floor, z);
      if (!visualOnly) root.add(bakeFixture(light, layer), light.target);
      if (beam) {
        const length = Math.max(.25, y - floor - .13);
        const cone = new THREE.CylinderGeometry(radius * .83, radius + length * Math.tan(angle), length, 32, 1, true);
        batch.add(cone, aura, [x, y - .098 - length / 2, z]);
        cone.dispose();
      }
      return light;
    },
    setStrength(circuit: Circuit, strength: number) { materials(circuit).level.value = strength; },
  };
}
