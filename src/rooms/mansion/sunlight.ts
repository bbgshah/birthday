import { ShaderChunk } from "three";
import type { Material, MeshStandardMaterial } from "three";
import { AUDITORIUM, GARAGE } from "../auditorium/layout";
import { HALL_FAR, HALL_NEAR } from "../index";
import { CORE } from "./layout";

const mask = (bounds: { x1: number; x2: number; z1: number; z2: number }, height: number) => {
  const vec = (x: number, y: number, z: number) => `vec3(${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)})`;
  return `daylightInside(p, ${vec(bounds.x1, -.28, bounds.z1)}, ${vec(bounds.x2, height, bounds.z2)})`;
};

const building = [
  mask(CORE, 8.7),
  mask({ x1: -4, x2: 4, z1: -4, z2: 4 }, 3.2),
  mask({ x1: AUDITORIUM.x2, x2: CORE.x1, z1: HALL_NEAR, z2: HALL_FAR }, 3.2),
  mask(AUDITORIUM, AUDITORIUM.height),
  mask(GARAGE, GARAGE.height),
].join(" + ");

const fragment = `
varying vec3 vDaylightPosition;
float daylightInside(vec3 p, vec3 lo, vec3 hi) {
  vec3 edge = min(p - lo, hi - p);
  return smoothstep(-0.025, 0.055, min(edge.x, min(edge.y, edge.z)));
}
float directDaylight(vec3 p) {
  return 1.0 - 0.96 * clamp(${building}, 0.0, 1.0);
}
`;

export function applyWorldDaylight(material: Material) {
  if (!(material as MeshStandardMaterial).isMeshStandardMaterial || material.userData.worldDaylight) return;
  const compile = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vDaylightPosition;")
      .replace("#include <project_vertex>", "vDaylightPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + fragment)
      .replace("#include <lights_fragment_begin>", ShaderChunk.lights_fragment_begin.replace(
        "getDirectionalDirectLightIrradiance( directionalLight, geometry, directLight );",
        "getDirectionalDirectLightIrradiance( directionalLight, geometry, directLight );\n directLight.color *= directDaylight(vDaylightPosition);"
      ));
  };
  material.customProgramCacheKey = () => key + ":world-daylight";
  material.userData.worldDaylight = true;
  material.needsUpdate = true;
}
