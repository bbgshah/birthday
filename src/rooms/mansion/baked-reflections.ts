import { CubeTexture, SRGBColorSpace } from "three";
import { isMobileScreen } from "../../video-render";
import { REFLECTION_ROOMS, detailParent, isDetailedProbe, type CompactReflectionRoom, type ReflectionRoom } from "./reflection-probes.ts";
export type { ReflectionRoom } from "./reflection-probes.ts";

let maps: Partial<Record<ReflectionRoom, CubeTexture>> | undefined;
let atlasReady: Promise<void> | undefined;
const requestedHD = new Set<ReflectionRoom>();
const highUrls = {
  estate: () => import("../../assets/mansion-reflections-estate-hd.png?url"),
  upper: () => import("../../assets/mansion-reflections-upper-hd.png?url"),
  cinema: () => import("../../assets/mansion-reflections-cinema-hd.png?url"),
  studio: () => import("../../assets/mansion-reflections-studio-hd.png?url"),
  garden: () => import("../../assets/mansion-reflections-garden-hd.png?url"),
  conservatory: () => import("../../assets/mansion-reflections-conservatory-hd.png?url"),
  wellness: () => import("../../assets/mansion-reflections-wellness-hd.png?url"),
  "suite-l2": () => import("../../assets/mansion-reflections-suite-l2-hd.png?url"),
  "suite-l3": () => import("../../assets/mansion-reflections-suite-l3-hd.png?url"),
  "suite-l4": () => import("../../assets/mansion-reflections-suite-l4-hd.png?url"),
  "suite-l5": () => import("../../assets/mansion-reflections-suite-l5-hd.png?url"),
  "west-ground": () => import("../../assets/mansion-reflections-west-ground-hd.png?url"),
  "east-ground": () => import("../../assets/mansion-reflections-east-ground-hd.png?url"),
  observatory: () => import("../../assets/mansion-reflections-observatory-hd.png?url"),
};

function setRow(map: CubeTexture,image: HTMLImageElement,size: number,row: number) {
  map.images = Array.from({ length: 6 }, (_, i) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    canvas.getContext("2d")!.drawImage(image, i * size, row * size, size, size, 0, 0, size, size);
    return canvas;
  });
  map.userData.reflectionResolution=size;
  map.needsUpdate = true;
  map.needsPMREMUpdate = true;
}

async function decode(url: string) {
  const image=new Image();
  image.src=url;
  await image.decode();
  return image;
}

export function whenBakedReflectionsReady() {
  bakedReflection("estate");
  return atlasReady!;
}

export function bakedReflection(environment: ReflectionRoom): CubeTexture {
  if (!maps) {
    const face = document.createElement("canvas");
    face.width = face.height = 1;
    const c = face.getContext("2d")!;
    c.fillStyle = "#8c8881";
    c.fillRect(0, 0, 1, 1);
    const blank = (name: ReflectionRoom) => {
      const map = new CubeTexture(Array.from({ length: 6 }, () => face));
      map.colorSpace = SRGBColorSpace;
      map.userData.probe=name;
      map.userData.reflectionResolution=1;
      map.needsUpdate = true;
      return map;
    };
    const textures = maps = Object.fromEntries(REFLECTION_ROOMS.map(name=>[name,blank(name)])) as Record<CompactReflectionRoom,CubeTexture>;
    atlasReady = import("../../assets/mansion-reflections.png?url").then(({default:url})=>decode(url)).then(image=>{
      const size=image.naturalWidth/6;
      if(!Number.isInteger(size)||image.naturalHeight!==size*REFLECTION_ROOMS.length)throw Error("Invalid reflection atlas");
      REFLECTION_ROOMS.forEach((name,row)=>setRow(textures[name],image,size,row));
    }).catch(error=>console.warn("Using neutral mansion reflections because the atlas could not load",error));
  }
  // Until a desktop detail row has actually decoded, use the parent
  // texture itself. No duplicate canvas, GPU upload or PMREM is needed.
  const map = maps[environment];
  if (map) return map;
  if (isDetailedProbe(environment)) return bakedReflection(detailParent(environment));
  throw Error("Unknown reflection probe: "+environment);
}

// Start from the small atlas on every device. Only visit the HD row on
// desktop with High reflections, after the compact map is ready.
export function requestHighReflection(environment: ReflectionRoom) {
  if (isMobileScreen(navigator) || requestedHD.has(environment)) return;
  requestedHD.add(environment);
  bakedReflection(environment);
  void atlasReady!.then(()=>highUrls[environment]()).then(({default:url})=>decode(url)).then(image=>{
    const size=image.naturalWidth/6;
    if(!Number.isInteger(size)||image.naturalHeight!==size||size!==256)throw Error("Invalid HD reflection row");
    const map = isDetailedProbe(environment) ? new CubeTexture() : bakedReflection(environment);
    map.colorSpace = SRGBColorSpace;
    map.userData.probe = environment;
    setRow(map,image,size,0);
    maps![environment] = map;
    window.dispatchEvent(new Event("reflection:detail-ready"));
  }).catch(error=>console.warn("Keeping compact reflection probe",environment,error));
}
