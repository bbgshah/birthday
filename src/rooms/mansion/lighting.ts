import type { Group, Material, Mesh, MeshPhysicalMaterial, MeshStandardMaterial } from "three";
import { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial } from "three/webgpu";
import { materialColor, materialEmissive, max, min, mix, positionWorld, smoothstep, uniform, vec3 } from "three/tsl";
import { CORE } from "./layout";

const night = uniform(0);
const low = vec3(CORE.x1, -.28, CORE.z1);
const high = vec3(CORE.x2, 8.85, CORE.z2);
const edge = min(positionWorld.sub(low), high.sub(positionWorld));
const indoors = smoothstep(-.025, .055, min(edge.x, min(edge.y, edge.z)));
const aboveGround = smoothstep(-.45, -.16, positionWorld.y);
const garden = vec3(.021, .03, .045).mul(night);
const rooms = vec3(.074, .061, .05).add(vec3(.047, .034, .023).mul(night));
const bounce = mix(garden, rooms, indoors).mul(aboveGround);

export function updateEstateLighting(sunStrength: number) {
  night.value = 1 - Math.min(1, Math.max(0, (sunStrength - .04) / .52));
}

// Supply fixed wall and floor bounce independently from the live reflection map.
export function installEstateLighting(root: Group) {
  const converted = new Map<Material, Material>();
  function surface(source: Material) {
    const standard = source as MeshStandardMaterial;
    if (!standard.isMeshStandardMaterial) return source;
    const mapped = converted.get(source);
    if (mapped) return mapped;
    const target = (standard as MeshPhysicalMaterial).isMeshPhysicalMaterial
      ? new MeshPhysicalNodeMaterial() : new MeshStandardNodeMaterial();
    target.copy(source as typeof target);
    target.emissiveNode = materialEmissive.add(materialColor.rgb.mul(bounce).mul(max(0, 1 - standard.metalness)));
    converted.set(source, target);
    return target;
  }
  root.traverse(object => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(surface) : surface(mesh.material);
  });
}
