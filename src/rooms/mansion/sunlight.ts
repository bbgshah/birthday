import { ShaderChunk } from "three";
import type { Material, MeshStandardMaterial } from "three";
import { cinemaBounds } from "./basement";

import { CORE } from "./layout";

const mask = (bounds: { x1: number; x2: number; z1: number; z2: number }, height: number, bottom = -.28) => {
  const vec = (x: number, y: number, z: number) => `vec3(${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)})`;
  return `daylightInside(p, ${vec(bounds.x1, bottom, bounds.z1)}, ${vec(bounds.x2, height, bounds.z2)})`;
};

const estateMask = mask(CORE, 8.85);
const estateNight = { value: 0 };

export function updateEstateLighting(daylight: number) {
  estateNight.value = 1 - Math.min(1, Math.max(0, (daylight - .04) / .52));
}

const building = [
  mask(CORE, 8.7),
  mask(cinemaBounds(), cinemaBounds().y2, cinemaBounds().y1),
].join(" + ");

const fragment = `
varying vec3 vDaylightPosition;
uniform float estateNight;
float daylightInside(vec3 p, vec3 lo, vec3 hi) {
  vec3 edge = min(p - lo, hi - p);
  return smoothstep(-0.025, 0.055, min(edge.x, min(edge.y, edge.z)));
}
vec3 estateBounce(vec3 p) {
  float aboveGround = smoothstep(-0.45, -0.16, p.y);
  float interior = ${estateMask};
  vec3 garden = vec3(0.035, 0.047, 0.065) * estateNight;
  vec3 rooms = vec3(0.125, 0.105, 0.086) + vec3(0.068, 0.052, 0.038) * estateNight;
  return aboveGround * mix(garden, rooms, interior);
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
    shader.uniforms.estateNight = estateNight;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vDaylightPosition;")
      .replace("#include <project_vertex>", "vDaylightPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;\n#include <project_vertex>");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\n" + fragment)
      .replace("#include <lights_fragment_end>",
        "#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += estateBounce(vDaylightPosition) * material.diffuseColor;")
      .replace("#include <lights_fragment_begin>", ShaderChunk.lights_fragment_begin.replace(
        "getDirectionalLightInfo( directionalLight, directLight );",
        "getDirectionalLightInfo( directionalLight, directLight );\n directLight.color *= directDaylight(vDaylightPosition);"
      ));
  };
  material.customProgramCacheKey = () => key + ":world-daylight";
  material.userData.worldDaylight = true;
  material.needsUpdate = true;
}
