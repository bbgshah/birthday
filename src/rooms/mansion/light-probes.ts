import { readGalleryBake } from "../auditorium/gallery-light";
import { AmbientLight, Data3DTexture, LinearFilter, type Group, type Scene } from "three";
import { AmbientLightNode, type NodeBuilder } from "three/webgpu";
import { float, If, normalWorld, positionWorld, texture3D, vec3 } from "three/tsl";
import lightingUrl from "../../assets/mansion-lighting.bin?url";
import { ORIGINAL_ORIGIN } from "./legacy-room/layout";
import { legacyView, legacyCeiling, bakedSupply, housePower } from "./power";
import {parseLightProbeData,type Triple,type ProbeVolume as Volume} from "./probe-format.ts";
import { BAKED_SCREEN_GAIN, createScreenGlow, spatialScreenTint, setAnalyticScreenLight } from "./screen-light";

// Each volume has its own extent so small studio and bedroom layers fit tightly.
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
      context.irradiance.addAssign(layer === "screen" ? light.mul(spatialScreenTint).mul(BAKED_SCREEN_GAIN) : light);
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
      }).Else(illuminate);
    }
    return null;
  }
}
ProbeLight.registerNode(ProbeLightNode);

async function loadProbes(signal:AbortSignal) {
  const response = await fetch(lightingUrl,{signal});
  if (!response.ok || !response.body) throw new Error("Mansion probe download failed");
  const data = await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  signal.throwIfAborted();
  // Parse and validate all layout boundaries before creating a single GPU
  // texture. A corrupt/duplicate header cannot leave a partial light set.
  const {volumes,galleryOffset}=parseLightProbeData(data);
  const probes=volumes.map(({layout,offset})=>{
    const field=new Data3DTexture(new Uint8Array(data,offset,layout.bytes),...layout.size);
    field.minFilter=field.magFilter=LinearFilter;field.needsUpdate=true;
    return new ProbeLight(field,layout);
  });
  readGalleryBake(data,galleryOffset);
  return probes;
}

export async function installLightProbes(scene: Scene, roots: Group[],external?:AbortSignal) {
  for (const root of roots) root.traverse(object => {
    if (object.userData.bakeLayer) object.visible = false;
  });
  let bedroom: ProbeLight | undefined;
  scene.add(createScreenGlow());
  const controller=new AbortController(),cancel=()=>controller.abort();
  external?.addEventListener("abort",cancel,{once:true});if(external?.aborted)cancel();
  const timer=window.setTimeout(cancel,20000);
  try {
    const probes=await Promise.race([loadProbes(controller.signal),new Promise<never>((_,reject)=>{
      if(controller.signal.aborted)reject(new DOMException("Lighting load aborted","AbortError"));
      else controller.signal.addEventListener("abort",()=>reject(new DOMException("Lighting load aborted","AbortError")),{once:true});
    })]);
    scene.add(...probes);
    setAnalyticScreenLight(!probes.some(light => light.volume.layer === "screen"));
    bedroom = probes.find(light => light.volume.layer === "bedroom");
  } catch (error) {
    if(external?.aborted)throw error;
    console.warn("Using ambient lighting because the mansion probe data could not load", error);
    const fallback = new AmbientLight(0xffe6cb, housePower.on("master") ? .38 : 0);
    housePower.listen(() => { fallback.intensity = housePower.on("master") ? .38 : 0; });
    scene.add(fallback);
  }finally{clearTimeout(timer);external?.removeEventListener("abort",cancel);}
  return (strength: number) => { if (bedroom) bedroom.intensity = strength; };
}
