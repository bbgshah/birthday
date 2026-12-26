import {CHEF} from "./chef-layout.ts";
import {SPA} from "./spa-layout.ts";
import {suiteSkylightNode,wellnessSkylightNode,spaPrivacyNode} from "./window-daylight-node";
import {ART} from "./art-layout.ts";
import {WORKSHOP} from "./workshop-layout.ts";
import {RECEPTION} from "./reception-layout.ts";
import {FITNESS} from "./fitness-layout.ts";
import {ARCADE} from "./arcade-layout.ts";
import {SCREENING} from "./screening-layout.ts";
import {MUSIC} from "./music-layout.ts";
import { AmbientLight, DirectionalLight, Vector3, type Group, type Light, type Material, type Mesh, type MeshPhysicalMaterial, type MeshStandardMaterial, type Object3D, type Scene } from "three";
import { AmbientLightNode, DirectionalLightNode, EnvironmentNode, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, type NodeBuilder, type Node } from "three/webgpu";
import { materialColor, materialEmissive, materialOpacity, min, normalView, normalWorld, positionViewDirection, positionWorld, smoothstep, uniform, renderGroup, vec3 } from "three/tsl";
import { CORE } from "./layout";
import { WELLNESS } from "./wellness-layout.ts";
import { ATELIER } from "./atelier-layout.ts";
import {CHESS} from "./chess-layout.ts";
import {LIBRARY} from "./library-layout.ts";
import { bakedSupply, legacyView } from "./power";
import { GRAZING_EXPONENT } from "./glazing-profile.ts";
import { LEAF_BACKSCATTER,leafDaylightStrength } from "./leaf-light-model.ts";
import {applyArchitecturalOptics} from "./glass-optics-node";
import {applyDecorativeOptics} from "./decorative-optics-node";
import {applyGlassRain} from "./glass-rain";
import {applyPuddleShading} from "./puddle-shading";
import {isMobileScreen} from "../../video-render";

const low = vec3(CORE.x1, -.28, CORE.z1);
const high = vec3(CORE.x2, 8.85, CORE.z2);
const edge = min(positionWorld.sub(low), high.sub(positionWorld));
const mansionIndoors=smoothstep(-.16,.18,min(edge.x,min(edge.y,edge.z)));
const wellnessLow=vec3(WELLNESS.x1,-.28,WELLNESS.z1),wellnessHigh=vec3(WELLNESS.x2,WELLNESS.height+.14,WELLNESS.z2);
const wellnessEdge=min(positionWorld.sub(wellnessLow),wellnessHigh.sub(positionWorld));
const wellnessIndoors=smoothstep(-.16,.18,min(wellnessEdge.x,min(wellnessEdge.y,wellnessEdge.z)));
const atelierLow=vec3(ATELIER.x1,-.1,ATELIER.z1),atelierHigh=vec3(ATELIER.x2,ATELIER.height+.14,ATELIER.z2);
const atelierEdge=min(positionWorld.sub(atelierLow),atelierHigh.sub(positionWorld));
const atelierIndoors=smoothstep(-.16,.18,min(atelierEdge.x,min(atelierEdge.y,atelierEdge.z)));
const libraryLow=vec3(LIBRARY.x1,-.1,LIBRARY.z1),libraryHigh=vec3(LIBRARY.x2,LIBRARY.height+.14,LIBRARY.z2);
const libraryEdge=min(positionWorld.sub(libraryLow),libraryHigh.sub(positionWorld));
const libraryIndoors=smoothstep(-.16,.18,min(libraryEdge.x,min(libraryEdge.y,libraryEdge.z)));
const chessLow=vec3(CHESS.x1,-.1,CHESS.z1),chessHigh=vec3(CHESS.x2,CHESS.height+.14,CHESS.z2);
const chessEdge=min(positionWorld.sub(chessLow),chessHigh.sub(positionWorld));
const chessIndoors=smoothstep(-.16,.18,min(chessEdge.x,min(chessEdge.y,chessEdge.z)));
const musicLow=vec3(MUSIC.x1,-.1,MUSIC.z1),musicHigh=vec3(MUSIC.x2,MUSIC.height+.14,MUSIC.z2);
const musicEdge=min(positionWorld.sub(musicLow),musicHigh.sub(positionWorld));
const musicIndoors=smoothstep(-.16,.18,min(musicEdge.x,min(musicEdge.y,musicEdge.z)));
const screeningLow=vec3(SCREENING.x1,-.10,SCREENING.z1),screeningHigh=vec3(SCREENING.x2,SCREENING.height+.14,SCREENING.z2);
const screeningEdge=min(positionWorld.sub(screeningLow),screeningHigh.sub(positionWorld));
const screeningIndoors=smoothstep(-.12,.12,min(screeningEdge.x,min(screeningEdge.y,screeningEdge.z)));
const fitnessLow=vec3(FITNESS.x1,-.1,FITNESS.z1),fitnessHigh=vec3(FITNESS.x2,FITNESS.height+.14,FITNESS.z2);
const fitnessEdge=min(positionWorld.sub(fitnessLow),fitnessHigh.sub(positionWorld));
const fitnessIndoors=smoothstep(-.16,.18,min(fitnessEdge.x,min(fitnessEdge.y,fitnessEdge.z)));
const arcadeLow=vec3(ARCADE.x1,-.1,ARCADE.z1),arcadeHigh=vec3(ARCADE.x2,ARCADE.height+.14,ARCADE.z2);
const arcadeEdge=min(positionWorld.sub(arcadeLow),arcadeHigh.sub(positionWorld));
const arcadeIndoors=smoothstep(-.16,.18,min(arcadeEdge.x,min(arcadeEdge.y,arcadeEdge.z)));
const receptionLow=vec3(RECEPTION.x1,-.10,RECEPTION.z1),receptionHigh=vec3(RECEPTION.x2,RECEPTION.height+.14,RECEPTION.z2);
const receptionEdge=min(positionWorld.sub(receptionLow),receptionHigh.sub(positionWorld));
const receptionIndoors=smoothstep(-.12,.12,min(receptionEdge.x,min(receptionEdge.y,receptionEdge.z)));
const artLow=vec3(ART.x1,-.1,ART.z1),artHigh=vec3(ART.x2,ART.height+.14,ART.z2);
const artEdge=min(positionWorld.sub(artLow),artHigh.sub(positionWorld));
const artIndoors=smoothstep(-.12,.12,min(artEdge.x,min(artEdge.y,artEdge.z)));
const workshopLow=vec3(WORKSHOP.x1,-.1,WORKSHOP.z1),workshopHigh=vec3(WORKSHOP.x2,WORKSHOP.height+.14,WORKSHOP.z2);
const workshopEdge=min(positionWorld.sub(workshopLow),workshopHigh.sub(positionWorld));
const workshopIndoors=smoothstep(-.16,.18,min(workshopEdge.x,min(workshopEdge.y,workshopEdge.z)));
const spaLow=vec3(SPA.x1,-.28,SPA.z1),spaHigh=vec3(SPA.x2,SPA.height+.14,SPA.z2);
const spaEdge=min(positionWorld.sub(spaLow),spaHigh.sub(positionWorld));
const spaIndoors=smoothstep(-.16,.18,min(spaEdge.x,min(spaEdge.y,spaEdge.z)));
const chefLow=vec3(CHEF.x1,-.1,CHEF.z1),chefHigh=vec3(CHEF.x2,CHEF.height+.14,CHEF.z2);
const chefEdge=min(positionWorld.sub(chefLow),chefHigh.sub(positionWorld));
const chefIndoors=smoothstep(-.16,.18,min(chefEdge.x,min(chefEdge.y,chefEdge.z)));
const indoors=chefIndoors.max(mansionIndoors).max(fitnessIndoors).max(arcadeIndoors).max(wellnessIndoors).max(atelierIndoors).max(libraryIndoors).max(chessIndoors).max(musicIndoors).max(screeningIndoors).max(receptionIndoors).max(artIndoors).max(workshopIndoors).max(spaIndoors);
const outdoors = smoothstep(-.28, -.08, positionWorld.y).mul(indoors.max(legacyView).oneMinus());
// Direct interior sunlight is only enabled while the shadow-casting Ultra
// pipeline is active; mobile, recovery and indoor unshadowed devices retain
// the diffuse sky approximation and cannot receive sun through opaque walls.
// Render-scoped uniforms refresh the shared leaf materials together
// across WebGPU and WebGL2 pipelines. Sunlight is independent of breakers.
const leafSun=uniform(new Vector3(0,1,0)).setGroup(renderGroup);
const leafDay=uniform(0).setGroup(renderGroup);
export function setLeafDaylight(position:Vector3,target:Vector3,strength:number){
  leafSun.value.copy(position).sub(target).normalize();
  leafDay.value=leafDaylightStrength(strength);
}
const leafAngle=normalWorld.dot(leafSun).clamp(-1,1);
const leafScatter=leafAngle.negate().max(0).pow(2).mul(LEAF_BACKSCATTER.back)
  .add(leafAngle.abs().oneMinus().mul(LEAF_BACKSCATTER.grazing)).mul(leafDay);
const leafTransmissionNode=materialColor.rgb.mul(vec3(...LEAF_BACKSCATTER.tint)).mul(leafScatter);

export const interiorSunTransmission=uniform(0).setGroup(renderGroup);
const interiorSun=indoors.mul(chefIndoors.oneMinus()).mul(spaIndoors.oneMinus()).mul(artIndoors.oneMinus()).mul(screeningIndoors.oneMinus()).mul(musicIndoors.oneMinus()).mul(legacyView.oneMinus()).mul(interiorSunTransmission);

export class EstateSun extends DirectionalLight {}
class EstateSunNode extends DirectionalLightNode {
  setupDirect(builder: NodeBuilder) {
    const light = super.setupDirect(builder);
    const exposure=builder.renderer.shadowMap.enabled&&builder.object.receiveShadow ? outdoors.add(interiorSun) : outdoors;
    return light && { ...light, lightColor: vec3(light.lightColor as ReturnType<typeof vec3>).mul(exposure) };
  }
}
EstateSun.registerNode(EstateSunNode);

// Directional skylight wraps objects outdoors and enters the glass mansion
// from each facade. This is a low-cost approximation to diffuse daylight
// transport; artificial fixture probes and switchable circuits are unchanged.
export class EstateSkyLight extends AmbientLight {}
class EstateSkyLightNode extends AmbientLightNode {
  override setup(builder: NodeBuilder) {
    // Approximate the solid angle of each window wall as distance increases.
    // A broad diffuse component keeps indirect bounce on floors and ceilings.
    const aperture = (distance: Node<"float">, direction: Node<"vec3">) => {
      const falloff = distance.max(0).mul(.28).pow(2).add(1).reciprocal();
      const facing = normalWorld.dot(direction.normalize()).max(0).mul(.66).add(.34);
      return falloff.mul(facing);
    };
    const west=aperture(positionWorld.x.sub(low.x),vec3(-1,.45,0));
    const east=aperture(high.x.sub(positionWorld.x),vec3(1,.45,0));
    const north=aperture(positionWorld.z.sub(low.z),vec3(0,.45,-1));
    const south=aperture(high.z.sub(positionWorld.z),vec3(0,.45,1));
    const wallLight=west.add(east).add(north).add(south);
    // Upper suites have curtains, privacy glass and smaller apertures.
    const upper = smoothstep(4.12,4.42,positionWorld.y).mul(.48).oneMinus();
    // Upper suites admit sky only from their side/rear apertures and
    // their actual synchronized curtain opening. Other mansion surfaces
    // keep the authored broad fill.
    const suite=suiteSkylightNode(west,east,north,south);
    const interior=wallLight.mul(.66).clamp(.06,.82).mul(upper).mul(suite.mask.oneMinus())
      .add(suite.fill).mul(mansionIndoors);
    // The detached pavilion has privacy sides and a narrow central skylight.
    // Keep diffuse sky fill on mobile; only the shadowed Ultra path admits sun.
    const otherFill=normalWorld.y.max(0).mul(.34).add(.28).mul(atelierIndoors.mul(1.08).max(libraryIndoors.mul(.96)).max(chessIndoors.mul(.98)).max(arcadeIndoors.mul(.98)).max(fitnessIndoors.mul(.96)).max(receptionIndoors.mul(.94)).max(workshopIndoors.mul(.96)));
    const wellnessFill=wellnessSkylightNode(wellnessIndoors);
    const spaFill=spaPrivacyNode(spaIndoors);
    const exterior = normalWorld.y.mul(.35).add(.65).clamp(.25,1).mul(outdoors).mul(.58);
    const { colorNode } = this as unknown as { colorNode: ReturnType<typeof vec3> };
    const context = builder.context as { irradiance: ReturnType<typeof vec3> };
    context.irradiance.addAssign(colorNode.mul(interior.add(otherFill).add(wellnessFill).add(spaFill).add(exterior)).mul(legacyView.oneMinus()));
    return null;
  }
}
EstateSkyLight.registerNode(EstateSkyLightNode);

// Environment maps contribute specular reflections. Surface illumination comes from fixtures and the outdoor sun.
class SpecularEnvironment extends EnvironmentNode {
  setup(builder: NodeBuilder) {
    const context = builder.context as { iblIrradiance: unknown };
    const original = context.iblIrradiance;
    context.iblIrradiance = vec3(0).toVar();
    try { return super.setup(builder); } finally { context.iblIrradiance = original; }
  }
}
class FixtureStandard extends MeshStandardNodeMaterial {
  setupEnvironment(builder: NodeBuilder) {
    const node = super.setupEnvironment(builder);
    return node instanceof EnvironmentNode ? new SpecularEnvironment(node.envNode) : node;
  }
}
class FixturePhysical extends MeshPhysicalNodeMaterial {
  setupEnvironment(builder: NodeBuilder) {
    const node = super.setupEnvironment(builder);
    return node instanceof EnvironmentNode ? new SpecularEnvironment(node.envNode) : node;
  }
}

export function installFixtureLighting(...roots: Group[]) {
  const converted = new Map<Material, Material>();
  function surface(source: Material) {
    const standard = source as MeshStandardMaterial;
    if (!standard.isMeshStandardMaterial || converted.has(source)) return converted.get(source) ?? source;
    const target = (standard as MeshPhysicalMaterial).isMeshPhysicalMaterial ? new FixturePhysical() : new FixtureStandard();
    target.copy(source as typeof target);
    if (!target.emissiveNode && standard.emissive.getHex() !== 0) target.emissiveNode = materialEmissive.mul(bakedSupply);
    if(source.userData.weatherSurface==="foliage"){
      // Transmitted light is diffuse and very dim at sunset. Existing
      // artificial emission still follows the room/grounds circuit.
      target.emissiveNode=target.emissiveNode?vec3(target.emissiveNode as Node<"vec3">).add(leafTransmissionNode):leafTransmissionNode;
    }
    if(!isMobileScreen(navigator)&&(source.userData.weatherSurface==="stone"||source.userData.weatherSurface==="aggregate"))applyPuddleShading(target);
    if(source.userData.decorativeOptic&&target instanceof MeshPhysicalNodeMaterial){
      applyDecorativeOptics(target,source.userData.decorativeOptic);
    }else if (source.userData.glazing) {
      const grazing = normalView.dot(positionViewDirection).abs().clamp(0, 1).oneMinus();
      const limit=Number(source.userData.glazingGrazing ?? .98);
      const kind=source.userData.glazing;
      const architectural=source.userData.architecturalGlazing&&(kind==="clear"||kind==="vision")&&target instanceof MeshPhysicalNodeMaterial;
      const opacity=architectural?applyArchitecturalOptics(target,kind,isMobileScreen(navigator)):materialOpacity.add(grazing.pow(GRAZING_EXPONENT).mul(materialOpacity.oneMinus().sub(1-limit))).min(limit);
      target.opacityNode=opacity;
      if(source.userData.rainGlazing&&!isMobileScreen(navigator))applyGlassRain(target,opacity);
    }
    converted.set(source, target);
    return target;
  }
  for (const root of roots) root.traverse(object => {
    const mesh = object as Mesh;
    if (mesh.isMesh) mesh.material = Array.isArray(mesh.material) ? mesh.material.map(surface) : surface(mesh.material);
  });
}

// Three.js keys the light pipelines on object IDs. Culling scenery must never change the light list.
export function keepFixtureLights(scene: Scene, fixed: Group[], moving: Object3D[]) {
  const pending: { source: Light; followVisibility: boolean; proxy: Light }[] = [];
  for (const root of fixed) root.traverse(object => {
    const source = object as Light;
    if (source.isLight && !source.userData.bakeLayer) pending.push({ source, followVisibility: false, proxy: source.clone() });
  });
  for (const root of moving) root.traverse(object => {
    const source = object as Light;
    if (source.isLight) pending.push({ source, followVisibility: true, proxy: source.clone() });
  });
  for (const { source, proxy } of pending) {
    source.visible = false;
    proxy.visible = true;
    // Stock spotlights read a world-space target from the original fixture.
    if ("target" in source && "target" in proxy) proxy.target = source.target;
    scene.add(proxy);
  }
  return () => {
    for (const { source, proxy, followVisibility } of pending) {
      proxy.intensity = followVisibility && !source.parent?.visible ? 0 : source.intensity;
      if (proxy.intensity !== 0) {
        source.getWorldPosition(proxy.position);
        proxy.color.copy(source.color);
      }
    }
  };
}
