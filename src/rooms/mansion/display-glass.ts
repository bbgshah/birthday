import type { MeshBasicMaterialParameters } from "three";
import { MeshBasicNodeMaterial } from "three/webgpu";
import { cubeTexture, materialColor, normalView, positionViewDirection, smoothstep, uniform, vec3 } from "three/tsl";
import { bakedReflection, type ReflectionRoom } from "./baked-reflections";
import type { Reflections } from "../../graphics-settings";
import { housePower, type Circuit } from "./power";

const reflectionGain = uniform(1);

export function setDisplayReflectionMode(mode: Reflections) {
  reflectionGain.value = mode === "off" ? 0 : mode === "baked" ? .82 : 1;
}

// Use the room's reflection capture as a thin optical layer over the emitted image.
export function displayGlass(options: MeshBasicMaterialParameters, room: ReflectionRoom, circuit: Circuit, strength: number) {
  const material = new MeshBasicNodeMaterial({ ...options, toneMapped: false });
  const reflection = cubeTexture(bakedReflection(room,false)).rgb;
  const facing = normalView.dot(positionViewDirection).abs();
  const grazing = facing.oneMinus().pow(2);
  const peak = smoothstep(.30, .92, reflection.dot(vec3(.2126,.7152,.0722)));
  material.colorNode = materialColor.add(
    reflection.mul(peak).mul(grazing.mul(.75).add(.25)).mul(strength).mul(reflectionGain).mul(housePower.level(circuit)),
  ).clamp(0, 1);
  return material;
}
