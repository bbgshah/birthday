import { CubeTexture, SRGBColorSpace } from "three";
import type { MeshPhysicalMaterial } from "three";
import type {PlantReflective} from "./plant-finishes";
import {plantOptics} from "./plant-finish-model.ts";
import { ReflectionRetry } from "../mansion/reflection-retry.ts";

function neutralCube(){
  const face=document.createElement("canvas");
  face.width=face.height=1;
  const c=face.getContext("2d")!;
  c.fillStyle="#8c8881";c.fillRect(0,0,1,1);
  const cube=new CubeTexture(Array.from({length:6},()=>face));
  cube.colorSpace=SRGBColorSpace;
  cube.userData.reflectionResolution=1;
  cube.needsUpdate=true;
  return cube;
}

async function decode(url:string){
  const image=new Image();image.src=url;
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{
    await Promise.race([image.decode(),new Promise<never>((_,reject)=>{
      timer=setTimeout(()=>reject(Error("Gallery reflection timed out")),20000);
    })]);
    return image;
  }catch(error){image.removeAttribute("src");throw error;}
  finally{clearTimeout(timer);}
}

// Lazy gallery-local cube with valid faces even during network/decode failure.
// Refresh only while the gallery is visible: one request, capped backoff,
// no live render targets and no shader/material churn while pixels recover.
export function bindPlantReflections(materials: PlantReflective[]){
  let cube:CubeTexture|undefined,mode="off",powered=true;
  const retry=new ReflectionRetry();
  function refresh(){
    if(mode==="off"||!cube||!retry.begin(performance.now()))return;
    const map=cube;
    void import("../../assets/gallery-reflection.png?url").then(async({default:url})=>{
      const image=await decode(url),size=image.naturalHeight;
      if(size!==128||image.naturalWidth!==6*size)throw Error("Invalid gallery reflection dimensions");
      const faces=Array.from({length:6},(_,i)=>{
        const face=document.createElement("canvas");face.width=face.height=size;
        face.getContext("2d")!.drawImage(image,-i*size,0);
        return face;
      });
      map.images=faces;map.userData.reflectionResolution=size;map.needsUpdate=true;
      retry.finish(true,performance.now());
    }).catch(error=>{
      retry.finish(false,performance.now());
      console.warn("Keeping existing gallery reflection",error);
    });
  }
  function applyOptics(){
    const optics=plantOptics(mode,false,powered);
    for(const candidate of materials){
      const kind=candidate.userData.plantFinish;
      // Mobile retains a single prelit texture: no cubemap or additional
      // sampler for these new close-up parts. Existing shell still gets IBL.
      if(!kind)continue;
      const material=candidate as MeshPhysicalMaterial;
      if(!material.isMeshPhysicalMaterial){
        if(kind!=="display")candidate.color.setScalar(powered?1:.12);
        continue;
      }
      material.envMapIntensity=kind==="machined"?optics.metal:kind==="enamel"?optics.paint:optics.display;
      if(kind!=="display")material.emissiveIntensity=powered?.72:.0864;
      if(kind==="machined"&&material.anisotropy!==optics.anisotropy){
        material.anisotropy=optics.anisotropy;material.needsUpdate=true;
      }
    }
  }
  return {
    setPower(next:boolean){if(powered!==next){powered=next;applyOptics();}},
    setMode(next:string){
      mode=next;
      const map=mode==="off"?null:(cube??=neutralCube());
      for(const material of materials){
        const desired=material.userData.plantFinish&&!(material as MeshPhysicalMaterial).isMeshPhysicalMaterial?null:map;
        if(material.envMap===desired)continue;
        material.envMap=desired;material.needsUpdate=true;
      }
      applyOptics();refresh();
    },
    refresh,
  };
}
