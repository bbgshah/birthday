import { CubeTexture, SRGBColorSpace } from "three";
import { isMobileScreen } from "../../video-render";
import { ReflectionRetry } from "./reflection-retry.ts";
import {ReflectionResidency} from "./reflection-residency.ts";
import { REFLECTION_ROOMS, detailParent, isDetailedProbe, type CompactReflectionRoom, type ReflectionRoom } from "./reflection-probes.ts";
export type { ReflectionRoom } from "./reflection-probes.ts";

let maps: Partial<Record<ReflectionRoom, CubeTexture>> | undefined;
let neutralFaces:HTMLCanvasElement[];
const compactFaces=new Map<CompactReflectionRoom,HTMLCanvasElement[]>();
const residency=new ReflectionResidency<ReflectionRoom>();
const hdDecoders=new Map<ReflectionRoom,AbortController>();
const compactReady=new Map<CompactReflectionRoom,Promise<void>>();
const compactRetries=new Map<CompactReflectionRoom,ReflectionRetry>();
// New room captures are discovered by filename. During an extension bake
// the room retains its own neutral cube until its actual local row exists;
// never substitute another room's capture just to satisfy a missing import.
// Only active indoor probes ship with the estate; retired garden/annex captures remain offline bake fixtures.
const captureUrls=import.meta.glob("../../assets/mansion-reflections-{estate,upper,cinema,studio,electrical,lift-cabin,east-ground,west-ground,suite-l2,suite-l3,suite-l4,suite-l5}-*.png",{
  eager:true,query:"?url",import:"default"
}) as Record<string,string>;
function captureUrl(room:ReflectionRoom,tier:"compact"|"hd"){
  return captureUrls["../../assets/mansion-reflections-"+room+"-"+tier+".png"];
}
const retries=new Map<ReflectionRoom,ReflectionRetry>();

function splitRow(image:HTMLImageElement,size:number,row=0){
  return Array.from({ length: 6 }, (_, i) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    canvas.getContext("2d")!.drawImage(image, i * size, row * size, size, size, 0, 0, size, size);
    return canvas;
  });
}
function setFaces(map:CubeTexture,faces:HTMLCanvasElement[],size:number){
  map.images=faces;
  map.userData.reflectionResolution=size;
  map.needsUpdate=true;
  map.needsPMREMUpdate=true;
}
function evictHD(room:ReflectionRoom){
  const map=maps?.[room];
  if(!map)return;
  // Three disposes both the native cube and its renderer-local filtered
  // PMREM on this event. Base handles stay stable for display shaders and
  // authored materials; a detail-only handle can be dropped completely.
  try{map.dispose();}catch(error){console.warn("Discarding reflection after renderer loss",room,error);}
  if(isDetailedProbe(room)){
    setFaces(map,neutralFaces,1);
    delete maps![room];
  }else{
    const fallback=compactFaces.get(room);
    setFaces(map,fallback??neutralFaces,fallback?128:1);
  }
  retries.delete(room);
}
export function setHighReflectionDemand(desired:Iterable<ReflectionRoom>,protectedRooms?:Iterable<ReflectionRoom>){
  const rooms=new Set(desired);
  residency.demand(rooms,protectedRooms??rooms);
  for(const [room,decoder] of hdDecoders)if(!rooms.has(room))decoder.abort();
}
export function releaseHighReflections(){
  for(const decoder of hdDecoders.values())decoder.abort();
  for(const room of residency.clear())evictHD(room);
}
export function reflectionCacheStats(){return {...residency.stats(),compact:[...compactFaces.keys()]};}

// A failed or hung image is not a permanent loss of quality. URL
// imports are strings; the PNG itself still loads only on demand.
async function decode(url:string,signal?:AbortSignal) {
  const image=new Image();
  let timer:ReturnType<typeof setTimeout>|undefined,abort:(()=>void)|undefined;
  image.src=url;
  try {
    const timeout=new Promise<never>((_,reject)=>{
      timer=setTimeout(()=>reject(new Error("Reflection image timed out")),20000);
      if(signal){
        abort=()=>reject(new DOMException("Reflection demand changed","AbortError"));
        signal.addEventListener("abort",abort,{once:true});
        if(signal.aborted)abort();
      }
    });
    await Promise.race([image.decode(),timeout]);
    return image;
  } catch(error) {
    image.removeAttribute("src");
    throw error;
  } finally {
    clearTimeout(timer);
    if(abort)signal?.removeEventListener("abort",abort);
  }
}

function requestCompact(room:CompactReflectionRoom) {
  const map=maps![room]!;
  // An independently recovered HD capture needs no compact network retry.
  if(map.userData.reflectionResolution>=128)return;
  const url=captureUrl(room,"compact");if(!url)return;
  let retry=compactRetries.get(room);
  if(!retry){retry=new ReflectionRetry();compactRetries.set(room,retry);}
  if(!retry.begin(performance.now()))return;
  const task=decode(url).then(image=>{
    const size=image.naturalWidth/6;
    if(size!==128||image.naturalHeight!==size)throw Error("Invalid compact room reflection");
    const faces=splitRow(image,size);
    compactFaces.set(room,faces);
    if(map.userData.reflectionResolution<=size){setFaces(map,faces,size);window.dispatchEvent(new Event("reflection:detail-ready"));}
    retry.finish(true,performance.now());
  }).catch(error=>{
    retry.finish(false,performance.now());
    console.warn("Keeping existing reflection while compact room is unavailable",room,error);
  });
  compactReady.set(room,task);
}

export function whenBakedReflectionsReady() {
  // Only the rooms requested by the current assembly may delay startup.
  // The combined atlas remains a bake/verification artifact, not a
  // mandatory live download.
  bakedReflection("estate");
  return Promise.all(compactReady.values()).then(()=>{});
}

export function bakedReflection(environment: ReflectionRoom, request=true): CubeTexture {
  if (!maps) {
    const face = document.createElement("canvas");
    face.width = face.height = 1;
    const c = face.getContext("2d")!;
    c.fillStyle = "#8c8881";
    c.fillRect(0, 0, 1, 1);
    neutralFaces=Array.from({length:6},()=>face);
    const blank = (name: ReflectionRoom) => {
      const map = new CubeTexture(neutralFaces);
      map.colorSpace = SRGBColorSpace;
      map.userData.probe=name;
      map.userData.reflectionResolution=1;
      map.needsUpdate = true;
      return map;
    };
    maps = Object.fromEntries(REFLECTION_ROOMS.map(name=>[name,blank(name)])) as Record<CompactReflectionRoom,CubeTexture>;
  }
  // Until a desktop detail row has actually decoded, use the parent
  // texture itself. No duplicate canvas, GPU upload or PMREM is needed.
  const map = maps[environment];
  if(map){
    residency.touch(environment);
    if(request&&!isDetailedProbe(environment))requestCompact(environment);
    return map;
  }
  if (isDetailedProbe(environment)) return bakedReflection(detailParent(environment),request);
  throw Error("Unknown reflection probe: "+environment);
}

// Compact rows load independently. An explicitly requested desktop HD row
// may recover before a slow or failed compact request; never downgrade it.
export function requestHighReflection(environment: ReflectionRoom) {
  if (isMobileScreen(navigator)||maps?.[environment]?.userData.reflectionResolution===256||!residency.canRequest(environment)) return;
  const url=captureUrl(environment,"hd");if(!url)return;
  let retry=retries.get(environment);
  if(!retry){retry=new ReflectionRetry();retries.set(environment,retry);}
  if(!retry.begin(performance.now()))return;
  residency.begin(environment);
  bakedReflection(environment);
  const decoder=new AbortController();hdDecoders.set(environment,decoder);
  void decode(url,decoder.signal).then(image=>{
    if(decoder.signal.aborted){residency.forget(environment);retries.delete(environment);return;}
    const size=image.naturalWidth/6;
    if(!Number.isInteger(size)||image.naturalHeight!==size||size!==256)throw Error("Invalid HD reflection row");
    const admitted=residency.finish(environment,true);
    if(!admitted.accepted){retries.delete(environment);return;}
    for(const room of admitted.evicted)evictHD(room);
    const faces=splitRow(image,size);
    const map = isDetailedProbe(environment) ? new CubeTexture() : bakedReflection(environment,false);
    map.colorSpace = SRGBColorSpace;
    map.userData.probe = environment;
    setFaces(map,faces,size);
    maps![environment] = map;
    retry.finish(true,performance.now());
    window.dispatchEvent(new Event("reflection:detail-ready"));
  }).catch(error=>{
    residency.forget(environment);
    if(decoder.signal.aborted){retries.delete(environment);return;}
    retry.finish(false,performance.now());
    console.warn("Keeping compact reflection probe",environment,error);
  }).finally(()=>{if(hdDecoders.get(environment)===decoder)hdDecoders.delete(environment);});
}
