import { setDisplayReflectionMode } from "./display-glass";
import { bakedReflection, requestHighReflection, releaseHighReflections, setHighReflectionDemand } from "./baked-reflections";
import { chooseEstateProbe, chooseDetailedEstateProbe, shouldSwitchReflection, liftReflectionDestination, type EstateProbe, type ReflectionRoom } from "./reflection-probes.ts";
import { CONTROL_ROOMS, TIER_Y } from "../auditorium/layout";
import { cinemaLocal } from "./basement";
import * as THREE from "three";
import { CORE, UPPER, within } from "./layout";
import { housePower } from "./power";
import { reflectionCircuit,reflectionExposure,easeReflectionExposure,interiorReflectionExposure } from "./reflection-exposure.ts";
import { brushedMetalAnisotropy } from "../auditorium/metal-detail.ts";
import { isMobileScreen } from "../../video-render";
import type { Reflections } from "../../graphics-settings";
import type {MeshStandardNodeMaterial} from "three/webgpu";
import {BoxReflectionNode} from "./box-reflection";
import {reflectionProxy} from "./reflection-capture-layout";
import {compactStudioProjection,projectionEnabled} from "./box-reflection-model.ts";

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
  type Owner="estate"|"lift"|"cinema"|"studio";
  type Reflective = { material: THREE.MeshStandardMaterial; kind: keyof typeof finishes; zone: "estate" | "cinema" | "lift";
    capture:Owner;map: THREE.Texture | null; intensity: number; roughness: number };
  const studioMeshes = new WeakSet<THREE.Object3D>();
  cinema.traverse(group => {
    if (group.userData.studioCapture) group.traverse(child => studioMeshes.add(child));
  });
  // Architectural materials are intentionally shared when building the
  // rooms. A reflection probe, however, belongs to the space it is in.
  // Split only materials used by multiple capture owners, keeping one
  // shared clone per owner instead of cloning by mesh.
  const owned=new WeakMap<THREE.Material,Map<Owner,THREE.Material>>();
  function own(source:THREE.Material,owner:Owner){
    if(!(source as THREE.MeshStandardMaterial).isMeshStandardMaterial||source.userData.galleryLocalReflection)return source;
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
      if (!material.isMeshStandardMaterial || material.userData.galleryLocalReflection || materials.has(material)) continue;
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
      materials.set(material, { material, kind, zone, capture, ...base });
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
  type ProjectedOwner=Exclude<Owner,"lift">;
  const projectedMaterials=Array.from(materials.values()).filter(entry=>{
    const material=entry.material as unknown as MeshStandardNodeMaterial;
    return entry.capture!=="lift"&&(entry.capture!=="estate"||entry.map===ground)&&material.isNodeMaterial&&!material.envNode&&
      (entry.kind==="floor"||entry.kind==="glass"||entry.kind==="finish"&&(entry.roughness<=.35||material.metalness>.5));
  }).map(entry=>({material:entry.material as unknown as MeshStandardNodeMaterial,owner:entry.capture as ProjectedOwner,compact:compactStudioProjection(entry.kind,entry.roughness,entry.material.metalness)}));
  const boxReflections=new Map<ProjectedOwner,BoxReflectionNode>();
  let mode: Reflections | undefined;
  let exposure=1,appliedExposure=1,lastExposure=NaN;
  const localExposure={cinema:1,studio:1,lift:1};
  const appliedLocal={cinema:1,studio:1,lift:1};
  const localMaterials=Array.from(materials.values()).filter(entry=>entry.capture!=="estate");
  let lastLocal=NaN;
  function updateLocalExposure(){
    const now=performance.now(),elapsed=(now-lastLocal)/1000;lastLocal=now;
    const targets={cinema:interiorReflectionExposure("cinema",housePower.brightness("auditorium")),
      studio:interiorReflectionExposure("studio",housePower.brightness("studioCeiling"),housePower.brightness("studioStrip")),
      lift:interiorReflectionExposure("lift",housePower.on("lift"))};
    for(const key of ["cinema","studio","lift"] as const){
      const next=localExposure[key]=easeReflectionExposure(localExposure[key],targets[key],elapsed);
      if(Math.abs(next-appliedLocal[key])<.008&&next!==targets[key]||next===appliedLocal[key])continue;
      appliedLocal[key]=next;
      for(const entry of localMaterials)if(entry.capture===key&&entry.material.envMap)
        entry.material.envMapIntensity=reflectionGain(entry)*next;
    }
  }
  function projection(owner:ProjectedOwner){
    const texture=owner==="estate"?activeTexture:bakedReflection(owner,false);
    let node=boxReflections.get(owner);
    if(!node){node=new BoxReflectionNode(texture);boxReflections.set(owner,node);}
    node.setProbe(texture,reflectionProxy(texture.userData.probe as ReflectionRoom|undefined));
    return node;
  }
  function releaseProjectionNodes(){
    for(const node of boxReflections.values())try{node.dispose();}catch(error){console.warn("Disposing reflection projection after renderer loss",error);}
    boxReflections.clear();
  }
  function syncBoxProjection(){
    const targets=new Map<ProjectedOwner,BoxReflectionNode>();
    for(const {material,owner,compact} of projectedMaterials){
      const enabled=projectionEnabled(owner,mode,mobile,compact);
      if(enabled&&!targets.has(owner))targets.set(owner,projection(owner));
      const target=enabled?targets.get(owner)??null:null;
      if(material.envNode!==target){material.envNode=target;material.needsUpdate=true;}
    }
    // High→Compact retains the one studio node when appropriate. Release
    // inactive owner nodes after detaching their shader references.
    for(const [owner,node] of boxReflections)if(!targets.has(owner)){
      try{node.dispose();}catch(error){console.warn("Disposing reflection projection after renderer loss",error);}
      boxReflections.delete(owner);
    }
  }
  function selectEstateMap(next:ReflectionRoom){
    activeMap=next;
    const target=bakedReflection(next);
    // A detail row may resolve while the player stays still in the room.
    if(target!==activeTexture&&shouldSwitchReflection(activeTexture.userData.reflectionResolution,target.userData.reflectionResolution)){
      activeTexture=target;
      for(const {material} of floorMaterials)if(material.envMap)material.envMap=target;
      if(mode==="high"&&!mobile)projection("estate");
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
      if (mode !== "high" || mobile) {
        activeMap = activeEstate;
        activeTexture=bakedReflection(activeMap,false);
        releaseHighReflections();
      }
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
        material.envMapIntensity=reflectionGain(entry)*(entry.capture==="estate"?appliedExposure:appliedLocal[entry.capture]);
      }
      syncBoxProjection();
    },
    dispose(){
      for(const {material,owner} of projectedMaterials)if(material.envNode===boxReflections.get(owner)){material.envNode=null;material.needsUpdate=true;}
      releaseProjectionNodes();
      releaseHighReflections();
    },
    update(eyeY: number, x: number, z: number, zone: string | null, dayStrength=1,liftDestination?:number) {
      const high=mode==="high"&&!mobile;
      const displayed=()=>activeTexture.userData.probe as ReflectionRoom;
      if(zone==="elevator"){
        const nextLift:ReflectionRoom=eyeY< -1?"cinema":eyeY>UPPER+.25?"upper":"estate";
        if(nextLift!==liftProbe){
          liftProbe=nextLift;
          const texture=bakedReflection(liftProbe);
          for(const {material} of liftMaterials)if(material.envMap)material.envMap=texture;
        }
        // Warm the requested landing while the cabin is in transit, rather
        // than waiting for the eye to cross the destination height.
        const destination=liftReflectionDestination(liftDestination,UPPER)??nextLift;
        if(nextLift!=="cinema"){
          activeEstate=nextLift as EstateProbe;
          selectEstateMap(nextLift);
          updateExposure(x,z,nextLift==="upper"?"gallery":"foyer",dayStrength);
        }
        bakedReflection(destination);
        if(destination==="cinema")bakedReflection("studio");
        if(high){
          setHighReflectionDemand([destination],[displayed(),liftProbe]);
          requestHighReflection(destination);
        }
        updateLocalExposure();
        return;
      }
      if(zone==="auditorium"||zone==="speaker-gallery"){
        if(zone==="auditorium"){
          bakedReflection("cinema");bakedReflection("studio");
          const local=cinemaLocal({x,y:eyeY,z});
          const capture=local.y>=TIER_Y&&within(CONTROL_ROOMS[0],local.x,local.z)?"studio":"cinema";
          if(high){
            // Keep both basement captures while their panes are visible
            // across one another and protect the last estate fallback.
            setHighReflectionDemand([capture],[displayed(),"cinema","studio"]);
            requestHighReflection(capture);
          }
        }else if(high)setHighReflectionDemand([],[displayed()]);
        updateLocalExposure();
        return;
      }
      // Hidden estate meshes should not start a probe decode on basement or
      // archive world coordinates. Retain their most recent valid handle.
      if(zone==="archive"||zone==="L1"){
        if(high)setHighReflectionDemand([],[displayed()]);
        return;
      }
      activeEstate=chooseEstateProbe(activeEstate,eyeY,x,z,zone,CORE,UPPER);
      selectEstateMap(chooseDetailedEstateProbe(activeMap,activeEstate,x,z,zone,CORE,high));
      updateExposure(x,z,zone,dayStrength);
      if(high){
        setHighReflectionDemand([activeMap],[displayed()]);
        requestHighReflection(activeMap);
      }
    },
  };
}
