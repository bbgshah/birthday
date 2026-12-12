// three r128 -> r187 compatibility: keeps the original art-directed look.
// r155+ removed "legacy lights" (x PI irradiance, linear cutoff falloff) and r152+
// enabled colour management. The scene was tuned for the old behaviour, so restore it here.
import { ColorManagement, ShaderChunk } from "three";

ColorManagement.enabled = false;

const patch = (chunk: keyof typeof ShaderChunk, from: string | RegExp, to: string) => {
  const src = ShaderChunk[chunk] as string;
  const out = src.replace(from, to);
  if (out === src) console.warn(`[legacy-lighting] no match in ${String(chunk)}`);
  (ShaderChunk as Record<string, string>)[chunk as string] = out;
};

// Legacy distance falloff: pow(1 - d / cutoff, decay), no inverse-square.
patch(
  "lights_pars_begin",
  /float getDistanceAttenuation\([\s\S]*?\n\}\n/,
  `float getDistanceAttenuation( const in float lightDistance, const in float cutoffDistance, const in float decayExponent ) {
\tif ( cutoffDistance > 0.0 && decayExponent > 0.0 ) {
\t\treturn pow( saturate( - lightDistance / cutoffDistance + 1.0 ), decayExponent );
\t}
\treturn 1.0;
}
`,
);

// Legacy lights were scaled by PI.
patch("lights_pars_begin", "vec3 irradiance = ambientLightColor;", "vec3 irradiance = ambientLightColor * PI;");
patch(
  "lights_pars_begin",
  "vec3 irradiance = mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );",
  "vec3 irradiance = PI * mix( hemiLight.groundColor, hemiLight.skyColor, hemiDiffuseWeight );",
);
for (const c of ["lights_physical_pars_fragment", "lights_lambert_pars_fragment", "lights_phong_pars_fragment", "lights_toon_pars_fragment"] as const) {
  patch(c, /vec3 irradiance = dotNL \* directLight\.color;/g, "vec3 irradiance = dotNL * directLight.color * PI;");
}

// Skip invisible lights (original scene toggles lights by distance/zone).
patch(
  "lights_fragment_begin",
  /RE_Direct\( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight \);/g,
  "if ( directLight.visible ) { RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }",
);
