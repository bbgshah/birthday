import { AmbientLight, Data3DTexture, LinearFilter, type Group, type Scene } from "three";
import { AmbientLightNode, type NodeBuilder } from "three/webgpu";
import { float, If, normalWorld, positionWorld, texture3D, vec3 } from "three/tsl";
import lightingUrl from "../../assets/mansion-lighting.bin?url";
import { bakedSupply, housePower } from "./power";
import { LIGHT_LAYERS, type LightLayer } from "./light-fixtures";
import { BAKED_SCREEN_GAIN, createScreenGlow, screenTint, setAnalyticScreenLight } from "./screen-light";

// Each volume has its own extent so small studio and bedroom layers fit tightly.
type Triple = [number, number, number];
type Volume = { layer: LightLayer; origin: Triple; size: Triple; step: number; colors: Triple; bytes: number };
const RANGE = 24;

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
    const { colorNode } = this as unknown as { colorNode: ReturnType<typeof vec3> };
    const context = builder.context as { irradiance: ReturnType<typeof vec3> };
    const { layer } = volume;
    // The screen volume follows the cinema feed, not the house lights, and is tinted by the picture.
    const supply = layer === "screen" ? housePower.level("cinemaAV")
      : layer === "studioCeiling" || layer === "studioStrip" || layer === "foyerCove"
      ? housePower.level(layer).mul(bakedSupply) : layer === "hallPendant" ? housePower.level("auditorium") : bakedSupply;
    const illuminate = () => {
      const probe = texture3D(field, uv).level(float(0)).toVar();
      const direction = probe.rgb.mul(2).sub(1);
      // The nondirectional term preserves bounced light in recesses and between fixtures.
      const facing = normalWorld.dot(direction).mul(.43).add(.62).clamp(.19, 1.05);
      const irradiance = facing.mul(probe.a.mul(probe.a).mul(RANGE));
      const light = colorNode.mul(irradiance.mul(supply));
      context.irradiance.addAssign(layer === "screen" ? light.mul(screenTint).mul(BAKED_SCREEN_GAIN) : light);
    };
    if (layer === "foyerCove" || layer === "hallPendant") {
      // Skip the extra texture fetch outside the fixture volume.
      If(supply.greaterThan(0).and(uv.greaterThanEqual(0).all()).and(uv.lessThanEqual(1).all()), illuminate);
    } else {
      illuminate();
    }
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
  for (const root of roots) root.traverse(object => {
    if (object.userData.bakeLayer) object.visible = false;
  });
  let bedroom: ProbeLight | undefined;
  scene.add(createScreenGlow());
  try {
    const probes = await loadProbes();
    scene.add(...probes);
    // Until the lighting is rebaked there is no screen volume, so the analytic glow stays on.
    setAnalyticScreenLight(!probes.some(light => light.volume.layer === "screen"));
    bedroom = probes.find(light => light.volume.layer === "bedroom");
  } catch (error) {
    console.warn("Using ambient lighting because the mansion probe data could not load", error);
    const fallback = new AmbientLight(0xffe6cb, housePower.on("master") ? .38 : 0);
    housePower.listen(() => { fallback.intensity = housePower.on("master") ? .38 : 0; });
    scene.add(fallback);
  }
  return (strength: number) => { if (bedroom) bedroom.intensity = strength; };
}
