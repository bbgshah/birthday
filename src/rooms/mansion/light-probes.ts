import { readGalleryBake } from "../auditorium/gallery-light";
import { AmbientLight, Data3DTexture, LinearFilter, type Group, type Scene } from "three";
import { AmbientLightNode, type NodeBuilder } from "three/webgpu";
import { float, If, normalWorld, positionWorld, texture3D, vec3 } from "three/tsl";
import lightingUrl from "../../assets/mansion-lighting.bin?url";
import { ORIGINAL_ORIGIN } from "./legacy-room/layout";
import { legacyView, legacyCeiling, bakedSupply, housePower } from "./power";
import { LIGHT_LAYERS, type LightLayer } from "./light-fixtures";
import { BAKED_SCREEN_GAIN, createScreenGlow, screenTint, setAnalyticScreenLight } from "./screen-light";

// Each volume has its own extent so small studio and bedroom layers fit tightly.
type Triple = [number, number, number];
type Volume = { layer: LightLayer; origin: Triple; size: Triple; step: number; colors: Triple; bytes: number };
const RANGE = 24;

// Precompute separate fill and switchable lamp channels once. L1 overlaps
// the garden in world space, so it cannot share the outdoor probe values.
const origin = [ORIGINAL_ORIGIN.x - 5, -.5, ORIGINAL_ORIGIN.z - 5] as Triple;
const extentL1: Triple = [14, 4, 14];
function bakeLegacy() {
  const pixels = new Uint8Array(28 * 8 * 28 * 4);
  let i = 0;
  for (let z=0;z<28;z++) for (let y=0;y<8;y++) for (let x=0;x<28;x++) {
    const u=(x+.5)*.5-5, v=(y+.5)*.5-.5, w=(z+.5)*.5-5;
    const lamp=(dx:number,h:number,dz:number,power:number) =>
      power/(1+(u-dx)**2+(v-h)**2+(w-dz)**2);
    pixels[i++] = Math.min(255,16*(1.35+lamp(5.9,2.28,-2.1,8)+lamp(-3.02,2.5,5.3,12)));
    pixels[i++] = Math.min(255,16*lamp(0,2.54,0,21));
    i+=2;
  }
  const field = new Data3DTexture(pixels,28,8,28);
  field.minFilter = field.magFilter = LinearFilter;
  field.needsUpdate = true;
  return field;
}
const legacyField = bakeLegacy();

// One static outdoor irradiance field. Include the mansion shadow and a soft
// falloff under the front balcony. Its zero bottom slice keeps the hall dark.
function bakeGarden(){
  const size=96, height=16;
  const bytes=new Uint8Array(size*height*size*4);
  let i=0;
  for(let z=0;z<size;z++)for(let y=0;y<height;y++)for(let x=0;x<size;x++){
    const u=x-29.5,v=y-2.5,w=z-45.5;
    const inside=u>4&&u<32&&w>-10&&w<20&&v<9;
    const shade=u>11&&u<25&&w>=20&&w<23&&v<4;
    bytes[i]=v<-.6||inside?0:shade?68:142;
    i+=4;
  }
  const field=new Data3DTexture(bytes,size,height,size);
  field.minFilter=field.magFilter=LinearFilter;
  field.needsUpdate=true;
  return field;
}
const gardenField=bakeGarden();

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
    if (layer !== "fixed") {
      // Only the fixed volume spans the estate. Skip unrelated room samples.
      If(supply.greaterThan(0).and(uv.greaterThanEqual(0).all()).and(uv.lessThanEqual(1).all()), illuminate);
    } else {
      If(legacyView.greaterThan(0), () => {
        const coord = positionWorld.sub(vec3(...origin)).div(vec3(...extentL1));
        const sample = texture3D(legacyField,coord).level(float(0)).toVar();
        const energy = sample.r.add(sample.g.mul(legacyCeiling)).mul(16).mul(housePower.level("L1"));
        context.irradiance.addAssign(vec3(1,.79,.71).mul(energy));
      }).Else(()=>{
        illuminate();
        const gardenUV=positionWorld.add(vec3(30,3,46)).div(vec3(96,16,96));
        const sky=texture3D(gardenField,gardenUV).level(float(0)).r;
        context.irradiance.addAssign(vec3(1,.78,.86).mul(sky));
      });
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
  const probes = volumes.map(volume => {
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
  readGalleryBake(data,offset);
  return probes;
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
