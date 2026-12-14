import { AmbientLight, Data3DTexture, LinearFilter, type Group, type Scene } from "three";
import { AmbientLightNode, type NodeBuilder } from "three/webgpu";
import { float, normalWorld, positionWorld, smoothstep, texture3D, vec3 } from "three/tsl";
import lightingUrl from "../../assets/mansion-lighting.bin?url";
import { bakedSupply, housePower } from "./power";
import { LIGHT_LAYERS, type Fixture, type LightLayer } from "./light-fixtures";
import { ROTUNDA, STAIR, UPPER } from "./layout";

// Each volume has its own extent so small studio and bedroom layers fit tightly.
type Triple = [number, number, number];
type Volume = { layer: LightLayer; origin: Triple; size: Triple; step: number; colors: Triple; bytes: number };
const RANGE = 24;
// The recessed gallery creates deep pockets beneath the stairs. Bound the minimum
// bounce to the entrance, where the tray and pendant illuminate the central hall.
const entrance = smoothstep(4.5, 6.5, positionWorld.x.sub(STAIR.x).abs()).oneMinus()
  .mul(smoothstep(ROTUNDA.back, ROTUNDA.back + 2, positionWorld.z))
  .mul(smoothstep(17.8, 19.8, positionWorld.z).oneMinus())
  .mul(smoothstep(UPPER - .25, UPPER + .18, positionWorld.y).oneMinus())
  .mul(smoothstep(-.24, -.05, positionWorld.y));

class ProbeLight extends AmbientLight {
  constructor(readonly field: Data3DTexture, readonly volume: Volume) {
    super();
    this.color.setRGB(...volume.colors);
  }
}
class ProbeLightNode extends AmbientLightNode {
  override setup(builder: NodeBuilder) {
    const { field, volume } = this.light as ProbeLight;
    const extent = volume.size.map(n => n * volume.step) as Triple;
    const uv = positionWorld.sub(vec3(...volume.origin)).div(vec3(...extent));
    const probe = texture3D(field, uv).level(float(0)).toVar();
    const direction = probe.rgb.mul(2).sub(1);
    // The nondirectional term preserves bounced light in recesses and between fixtures.
    const facing = normalWorld.dot(direction).mul(.43).add(.62).clamp(.19, 1.05);
    const irradiance = facing.mul(probe.a.mul(probe.a).mul(RANGE));
    const bounced = volume.layer === "fixed" ? irradiance.max(entrance.mul(.8)) : irradiance;
    const { colorNode } = this as unknown as { colorNode: ReturnType<typeof vec3> };
    const context = builder.context as { irradiance: ReturnType<typeof vec3> };
    const studioLayer = volume.layer === "studioCeiling" || volume.layer === "studioStrip";
    const supply = studioLayer ? housePower.level(volume.layer as "studioCeiling" | "studioStrip").mul(bakedSupply) : bakedSupply;
    context.irradiance.addAssign(colorNode.mul(bounced.mul(supply)));
    return null;
  }
}
ProbeLight.registerNode(ProbeLightNode);

async function loadProbes() {
  const response = await fetch(lightingUrl);
  if (!response.ok || !response.body) throw new Error("Mansion probe download failed");
  const data = await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const headerLength = new DataView(data).getUint32(0, true);
  const volumes = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, headerLength))) as Volume[];
  let offset = 4 + headerLength;
  return volumes.map(volume => {
    if (!LIGHT_LAYERS.includes(volume.layer) ||
        volume.bytes !== volume.size.reduce((a, b) => a * b, 4) || offset + volume.bytes > data.byteLength) {
      throw new Error("Invalid mansion probe volume");
    }
    const field = new Data3DTexture(new Uint8Array(data, offset, volume.bytes), ...volume.size);
    offset += volume.bytes;
    field.minFilter = field.magFilter = LinearFilter;
    field.needsUpdate = true;
    return new ProbeLight(field, volume);
  });
}

export async function installLightProbes(scene: Scene, roots: Group[]) {
  const layers = new Map<LightLayer, Fixture[]>();
  for (const root of roots) root.traverse(object => {
    const fixture = object as Fixture;
    const layer = fixture.userData.bakeLayer;
    if (!layer) return;
    const lights = layers.get(layer) ?? [];
    lights.push(fixture);
    layers.set(layer, lights);
  });
  const updates: (() => void)[] = [];
  try {
    const probes = await loadProbes();
    for (const light of probes) {
      const fixtures = layers.get(light.volume.layer) ?? [];
      const initial = fixtures.reduce((sum, fixture) => sum + fixture.intensity, 0);
      for (const fixture of fixtures) fixture.visible = false;
      scene.add(light);
      if (light.volume.layer !== "fixed" && initial > 0) updates.push(() => {
        light.intensity = fixtures.reduce((sum, fixture) => sum + fixture.intensity, 0) / initial;
      });
    }
  } catch (error) {
    console.warn("Using ambient lighting because the mansion probe data could not load", error);
    for (const fixtures of layers.values()) for (const fixture of fixtures) fixture.visible = false;
    const fallback = new AmbientLight(0xffe6cb, housePower.on("master") ? .38 : 0);
    housePower.listen(() => { fallback.intensity = housePower.on("master") ? .38 : 0; });
    scene.add(fallback);
  }
  return () => { for (const update of updates) update(); };
}
