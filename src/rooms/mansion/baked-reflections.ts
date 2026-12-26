import { CubeTexture, SRGBColorSpace } from "three";
import { isMobileScreen } from "../../video-render";
import { REFLECTION_ROOMS, type ReflectionRoom } from "./reflection-probes.ts";
export type { ReflectionRoom } from "./reflection-probes.ts";

let maps: Record<ReflectionRoom, CubeTexture> | undefined;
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

export function bakedReflection(environment: ReflectionRoom) {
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
    const textures = maps = Object.fromEntries(REFLECTION_ROOMS.map(name=>[name,blank(name)])) as Record<ReflectionRoom,CubeTexture>;
    atlasReady = import("../../assets/mansion-reflections.png?url").then(({default:url})=>decode(url)).then(image=>{
      const size=image.naturalWidth/6;
      if(!Number.isInteger(size)||image.naturalHeight!==size*REFLECTION_ROOMS.length)throw Error("Invalid reflection atlas");
      REFLECTION_ROOMS.forEach((name,row)=>setRow(textures[name],image,size,row));
    }).catch(error=>console.warn("Using neutral mansion reflections because the atlas could not load",error));
  }
  return maps[environment];
}

// Start from the small atlas on every device. Only visit the HD row on
// desktop with High reflections, after the compact map is ready.
export function requestHighReflection(environment: ReflectionRoom) {
  if (isMobileScreen(navigator) || requestedHD.has(environment)) return;
  requestedHD.add(environment);
  const map=bakedReflection(environment);
  void atlasReady!.then(()=>highUrls[environment]()).then(({default:url})=>decode(url)).then(image=>{
    const size=image.naturalWidth/6;
    if(!Number.isInteger(size)||image.naturalHeight!==size||size!==256)throw Error("Invalid HD reflection row");
    window.dispatchEvent(new Event("reflection:detail-ready"));
    setRow(map,image,size,0);
  }).catch(error=>console.warn("Keeping compact reflection probe",environment,error));
}
