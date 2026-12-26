import { setDisplayReflectionMode } from "./display-glass";
import { bakedReflection, requestHighReflection } from "./baked-reflections";
import { chooseEstateProbe, chooseDetailedEstateProbe, shouldSwitchReflection, type EstateProbe, type ReflectionRoom } from "./reflection-probes.ts";
import { CONTROL_ROOMS, TIER_Y } from "../auditorium/layout";
import { cinemaLocal } from "./basement";
import * as THREE from "three";
import { CORE, UPPER, within } from "./layout";
import { housePower } from "./power";
import { reflectionCircuit,reflectionExposure,easeReflectionExposure } from "./reflection-exposure.ts";
import { brushedMetalAnisotropy } from "../auditorium/metal-detail.ts";
import { isMobileScreen } from "../../video-render";
import type { Reflections } from "../../graphics-settings";
import type {MeshStandardNodeMaterial} from "three/webgpu";
import {BoxReflectionNode} from "./box-reflection";
import {reflectionProxy} from "./reflection-capture-layout";

const finishes = {
  // Reflection strength for Baked and High. Preserve authored PBR roughness.
  floor: [1.08, 1.36],
  wall: [.32, .48],
  glass: [1.24, 1.5],
  finish: [1.02, 1.28],
  satin: [.56, .76],
} as const;

// Renderer recovery reuses the scene materials, even if Off has cleared their maps.
const baseFinishes = new WeakMap<THREE.MeshStandardMaterial, {
  map: THREE.Texture | null;
  intensity: number;
  roughness: number;
}>();

export function createRoomReflections(estate: THREE.Group, cinema: THREE.Group, lift: THREE.Group) {
  type Reflective = { material: THREE.MeshStandardMaterial; kind: keyof typeof finishes; zone: "estate" | "cinema" | "lift";
    map: THREE.Texture | null; intensity: number; roughness: number };
  const studioMeshes = new WeakSet<THREE.Object3D>();
  cinema.traverse(group => {
    if (group.userData.studioCapture) group.traverse(child => studioMeshes.add(child));
  });
  // Architectural materials are intentionally shared when building the
  // rooms. A reflection probe, however, belongs to the space it is in.
  // Split only materials used by multiple capture owners, keeping one
  // shared clone per owner instead of cloning by mesh.
  type Owner="estate"|"lift"|"cinema"|"studio";
  const owned=new WeakMap<THREE.Material,Map<Owner,THREE.Material>>();
  function own(source:THREE.Material,owner:Owner){
    if(!(source as THREE.MeshStandardMaterial).isMeshStandardMaterial)return source;
    let variants=owned.get(source);
    if(!variants){variants=new Map();owned.set(source,variants);}
    let material=variants.get(owner);
    if(!material){material=variants.size===0?source:source.clone();variants.set(owner,material);}
    return material;
  }
  const materials = new Map<THREE.MeshStandardMaterial, Reflective>();
  for (const [root, zone] of [[estate, "estate"], [lift, "lift"], [cinema, "cinema"]] as const) root.traverse(object => {
    if (!(object as THREE.Mesh).isMesh) return;
    const mesh=object as THREE.Mesh,source=mesh.material;
    const capture=zone==="cinema"&&studioMeshes.has(object)?"studio":zone;
    const local=Array.isArray(source)?source.map(m=>own(m,capture)):own(source,capture);
    if(Array.isArray(source)?(local as THREE.Material[]).some((m,i)=>m!==source[i]):local!==source)mesh.material=local;
    for (const candidate of Array.isArray(local) ? local : [local]) {
      const material = candidate as THREE.MeshStandardMaterial;
      if (!material.isMeshStandardMaterial || materials.has(material)) continue;
      const metal = material.metalness >= .3;
      const polished = metal || (!material.transparent && material.roughness <= .36);
      const kind = (zone === "cinema"
        ? material.userData.cinemaReflection ?? (material.transparent ? "glass" : polished || material.roughness < .66 ? "finish" : "")
        : material.userData.estateReflection ?? (polished ? "finish" : "")) as keyof typeof finishes;
      if (!Object.hasOwn(finishes, kind)) continue;
      let base = baseFinishes.get(material);
      if (!base) {
        // A cinema pane can inherit the mansion envMap in its authored
        // material; always use the correct local cube below ground.
        const map=zone==="cinema"?bakedReflection(capture as "cinema"|"studio",false):
          zone==="lift"?bakedReflection("estate",false):material.envMap??bakedReflection("estate");
        base = { map, intensity: material.envMapIntensity, roughness: material.roughness };
        baseFinishes.set(material, base);
      }
      materials.set(material, { material, kind, zone, ...base });
    }
  });

  const ground = bakedReflection("estate");
  let activeEstate: EstateProbe = "estate";
  let activeMap: ReflectionRoom = "estate";
  let activeTexture = ground;
  const mobile = isMobileScreen(navigator);
  const floorMaterials = Array.from(materials.values()).filter(entry =>
    entry.zone === "estate" && entry.map === ground);
  const estateMaterials=Array.from(materials.values()).filter(entry=>entry.zone==="estate");
  const liftMaterials=Array.from(materials.values()).filter(entry=>entry.zone==="lift");
  let liftProbe:ReflectionRoom="estate";
  const projectedMaterials=floorMaterials.filter(entry=>{
    const material=entry.material as unknown as MeshStandardNodeMaterial;
    return material.isNodeMaterial&&!material.envNode&&
      (entry.kind==="floor"||entry.kind==="glass"||entry.kind==="finish"&&(entry.roughness<=.35||material.metalness>.5));
  }).map(entry=>entry.material as unknown as MeshStandardNodeMaterial);
  let boxReflection:BoxReflectionNode|undefined;
  let mode: Reflections | undefined;
  let exposure=1,appliedExposure=1,lastExposure=NaN;
  function syncBoxProjection(){
    const enabled=mode==="high"&&!mobile;
    if(enabled){
      boxReflection??=new BoxReflectionNode(activeTexture);
      boxReflection.setProbe(activeTexture,reflectionProxy(activeTexture.userData.probe as ReflectionRoom|undefined));
    }
    for(const material of projectedMaterials){
      const target=enabled?boxReflection!:null;
      if(material.envNode!==target){material.envNode=target;material.needsUpdate=true;}
    }
  }
  const reflectionGain=(entry:Reflective)=>mode==="off"?entry.intensity:
    finishes[entry.kind][mode==="high"?1:0]*Math.min(1,entry.intensity/.6);
  function updateExposure(x:number,z:number,zone:string|null,strength:number){
    if(!mode||zone==="auditorium"||zone==="speaker-gallery"||zone==="archive"||zone==="L1")return;
    const now=performance.now();
    const target=reflectionExposure(zone,strength,housePower.on(reflectionCircuit(zone,x,z)));
    exposure=easeReflectionExposure(exposure,target,(now-lastExposure)/1000);
    lastExposure=now;
    if(Math.abs(exposure-appliedExposure)<.008&&exposure!==target)return;
    if(appliedExposure===exposure)return;
    appliedExposure=exposure;
    // Only estate IBL is day-dependent; leave the auditorium, studio
    // and their live screen-radiance shader untouched.
    for(const entry of estateMaterials)if(entry.material.envMap)
      entry.material.envMapIntensity=reflectionGain(entry)*appliedExposure;
  }
  return {
    setMode(quality: Reflections) {
      if (quality === mode) return;
      mode = quality;
      if (mode !== "high" || mobile) activeMap = activeEstate;
      activeTexture = bakedReflection(activeMap);
      setDisplayReflectionMode(mode);
      for (const entry of materials.values()) {
        const {material,map,roughness,zone}=entry;
        const target = mode === "off" && material.metalness < .3 ? null :
          zone === "estate" && map === ground ? activeTexture : zone==="lift"?bakedReflection(liftProbe,false):map;
        if (!!material.envMap !== !!target) material.needsUpdate = true;
        material.envMap = target;
        // Reflection quality must not make matte plaster, fabrics or timber
        // artificially glossy. Use the material's actual microfacet roughness.
        material.roughness = roughness;
        if(material.userData.brushedMetal && (material as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial){
          const physical=material as THREE.MeshPhysicalMaterial;
          const anisotropy=brushedMetalAnisotropy(mode,mobile);
          if(physical.anisotropy!==anisotropy){physical.anisotropy=anisotropy;physical.needsUpdate=true;}
        }
        material.envMapIntensity=reflectionGain(entry)*(zone==="estate"?appliedExposure:1);
      }
      syncBoxProjection();
    },
    dispose(){
      for(const material of projectedMaterials)if(material.envNode===boxReflection){material.envNode=null;material.needsUpdate=true;}
      boxReflection?.dispose();
      boxReflection=undefined;
    },
    update(eyeY: number, x: number, z: number, zone: string | null, dayStrength=1) {
      // The screen/AV glass keeps its stable neutral cube during exterior
      // startup. A basement-bound lift warms the hall/studio compact maps
      // before the landing opens, and an existing basement save loads them
      // from its first view.
      if(zone==="auditorium"||zone==="speaker-gallery"||zone==="elevator"&&eyeY< -1){
        bakedReflection("cinema");bakedReflection("studio");
      }
      if(zone==="elevator"){
        const nextLift:ReflectionRoom=eyeY< -1?"cinema":eyeY>UPPER+.25?"upper":"estate";
        if(nextLift!==liftProbe){
          liftProbe=nextLift;
          const texture=bakedReflection(liftProbe);
          for(const {material} of liftMaterials)if(material.envMap)material.envMap=texture;
        }
      }
      activeEstate=chooseEstateProbe(activeEstate,eyeY,x,z,zone,CORE,UPPER);
      const next=chooseDetailedEstateProbe(activeMap,activeEstate,x,z,zone,CORE,mode==="high"&&!mobile);
      activeMap=next;
      const target=bakedReflection(activeMap);
      // A detail row may resolve while the player stays still in the room.
      if(target!==activeTexture&&shouldSwitchReflection(activeTexture.userData.reflectionResolution,target.userData.reflectionResolution)){
        activeTexture=target;
        for(const {material} of floorMaterials)if(material.envMap)material.envMap=target;
        if(mode==="high"&&!mobile)boxReflection?.setProbe(target,reflectionProxy(target.userData.probe as ReflectionRoom|undefined));
      }
      updateExposure(x,z,zone,dayStrength);
      if(mode==="high"){
        if(zone==="auditorium"){
          const local=cinemaLocal({x,y:eyeY,z});
          requestHighReflection(local.y>=TIER_Y && within(CONTROL_ROOMS[0],local.x,local.z)?"studio":"cinema");
        }else if(zone!=="speaker-gallery"&&zone!=="archive"&&zone!=="L1")requestHighReflection(activeMap);
      }
    },
  };
}
