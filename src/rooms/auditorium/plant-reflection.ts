import { CubeTexture, SRGBColorSpace } from "three";
import type { MeshBasicMaterial } from "three";

// Lazy, gallery-local cube. No render targets or scene captures in the game.
function plantReflection(){
  const cube=new CubeTexture();
  cube.colorSpace=SRGBColorSpace;
  void import("../../assets/gallery-reflection.png?url").then(async({default:url})=>{
    const image=new Image();
    image.src=url;
    await image.decode();
    const size=image.height;
    cube.images=Array.from({length:6},(_,i)=>{
      const face=document.createElement("canvas");
      face.width=face.height=size;
      face.getContext("2d")!.drawImage(image,-i*size,0);
      return face;
    });
    cube.needsUpdate=true;
  }).catch(()=>console.warn("Gallery reflection unavailable"));
  return cube;
}

export function bindPlantReflections(materials: MeshBasicMaterial[]){
  let cube:CubeTexture|undefined;
  return (mode:string)=>{
    const map=mode==="off"?null:(cube??=plantReflection());
    for(const material of materials){
      if(material.envMap===map)continue;
      material.envMap=map;
      material.needsUpdate=true;
    }
  };
}
