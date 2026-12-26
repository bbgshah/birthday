import { CubeTexture, SRGBColorSpace } from "three";
import { isMobileScreen } from "../../video-render";
import { ReflectionRetry } from "./reflection-retry.ts";
import compactUrl from "../../assets/mansion-reflections.png?url";
import { REFLECTION_ROOMS, detailParent, isDetailedProbe, type CompactReflectionRoom, type ReflectionRoom } from "./reflection-probes.ts";
import hdEstate from "../../assets/mansion-reflections-estate-hd.png?url";
import hdUpper from "../../assets/mansion-reflections-upper-hd.png?url";
import hdCinema from "../../assets/mansion-reflections-cinema-hd.png?url";
import hdStudio from "../../assets/mansion-reflections-studio-hd.png?url";
import hdGarden from "../../assets/mansion-reflections-garden-hd.png?url";
import hdConservatory from "../../assets/mansion-reflections-conservatory-hd.png?url";
import hdWellness from "../../assets/mansion-reflections-wellness-hd.png?url";
import hdAtelier from "../../assets/mansion-reflections-atelier-hd.png?url";
import hdLibrary from "../../assets/mansion-reflections-library-hd.png?url";
import hdSuiteL2 from "../../assets/mansion-reflections-suite-l2-hd.png?url";
import hdSuiteL3 from "../../assets/mansion-reflections-suite-l3-hd.png?url";
import hdSuiteL4 from "../../assets/mansion-reflections-suite-l4-hd.png?url";
import hdSuiteL5 from "../../assets/mansion-reflections-suite-l5-hd.png?url";
import hdWestGround from "../../assets/mansion-reflections-west-ground-hd.png?url";
import hdEastGround from "../../assets/mansion-reflections-east-ground-hd.png?url";
import hdObservatory from "../../assets/mansion-reflections-observatory-hd.png?url";
export type { ReflectionRoom } from "./reflection-probes.ts";

let maps: Partial<Record<ReflectionRoom, CubeTexture>> | undefined;
let atlasReady: Promise<void> | undefined;
const compactRetry=new ReflectionRetry();
const retries=new Map<ReflectionRoom,ReflectionRetry>();
const highUrls:Record<ReflectionRoom,string> = {
  estate:hdEstate,
  upper:hdUpper,
  cinema:hdCinema,
  studio:hdStudio,
  garden:hdGarden,
  conservatory:hdConservatory,
  wellness:hdWellness,
  atelier:hdAtelier,
  library:hdLibrary,
  "suite-l2":hdSuiteL2,
  "suite-l3":hdSuiteL3,
  "suite-l4":hdSuiteL4,
  "suite-l5":hdSuiteL5,
  "west-ground":hdWestGround,
  "east-ground":hdEastGround,
  observatory:hdObservatory,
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

// A failed or hung image is not a permanent loss of quality. URL
// imports are strings; the PNG itself still loads only on demand.
async function decode(url:string) {
  const image=new Image();
  let timer:ReturnType<typeof setTimeout>|undefined;
  image.src=url;
  try {
    await Promise.race([image.decode(),new Promise<never>((_,reject)=>{
      timer=setTimeout(()=>reject(new Error("Reflection image timed out")),20000);
    })]);
    return image;
  } catch(error) {
    image.removeAttribute("src");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function requestCompact() {
  if(!compactRetry.begin(performance.now()))return;
  atlasReady=decode(compactUrl).then(image=>{
    const size=image.naturalWidth/6;
    if(!Number.isInteger(size)||size<1||image.naturalHeight!==size*REFLECTION_ROOMS.length)throw Error("Invalid reflection atlas");
    REFLECTION_ROOMS.forEach((name,row)=>{
      const map=maps![name]!;
      // An HD row may already have recovered while the atlas was offline.
      if(map.userData.reflectionResolution<=size)setRow(map,image,size,row);
    });
    compactRetry.finish(true,performance.now());
    window.dispatchEvent(new Event("reflection:detail-ready"));
  }).catch(error=>{
    compactRetry.finish(false,performance.now());
    console.warn("Keeping existing mansion reflections while the compact atlas is unavailable",error);
  });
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
    maps = Object.fromEntries(REFLECTION_ROOMS.map(name=>[name,blank(name)])) as Record<CompactReflectionRoom,CubeTexture>;
  }
  requestCompact();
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
  if (isMobileScreen(navigator)) return;
  let retry=retries.get(environment);
  if(!retry){retry=new ReflectionRetry();retries.set(environment,retry);}
  if(!retry.begin(performance.now()))return;
  bakedReflection(environment);
  void atlasReady!.then(()=>decode(highUrls[environment])).then(image=>{
    const size=image.naturalWidth/6;
    if(!Number.isInteger(size)||image.naturalHeight!==size||size!==256)throw Error("Invalid HD reflection row");
    const map = isDetailedProbe(environment) ? new CubeTexture() : bakedReflection(environment);
    map.colorSpace = SRGBColorSpace;
    map.userData.probe = environment;
    setRow(map,image,size,0);
    maps![environment] = map;
    retry.finish(true,performance.now());
    window.dispatchEvent(new Event("reflection:detail-ready"));
  }).catch(error=>{
    retry.finish(false,performance.now());
    console.warn("Keeping compact reflection probe",environment,error);
  });
}
