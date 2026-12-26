import * as THREE from "three";
import { paint } from "./tex";
import { brushedMetalMaps,brushedMetalSize } from "./metal-detail.ts";
import { isMobileScreen } from "../../video-render";

type MetalMaps={color:THREE.Texture;linear:THREE.Texture};
const maps=new Map<number,MetalMaps>();
function finishMaps(mobile:boolean){
  const size=brushedMetalSize(mobile);
  let result=maps.get(size);
  if(!result){
    const data=brushedMetalMaps(size);
    function texture(pixels:Uint8ClampedArray,srgb:boolean){
      const t=paint(size,size,(ctx,w,h)=>{
        const image=ctx.createImageData(w,h);image.data.set(pixels);ctx.putImageData(image,0,0);
      },srgb);
      t.wrapS=t.wrapT=THREE.RepeatWrapping;
      return t;
    }
    const color=texture(data.pixels,true),linear=texture(data.linear,false);
    color.name="Brushed steel reflectance";linear.name="Brushed steel microrelief";
    result={color,linear};maps.set(size,result);
  }
  return result;
}

export function silverSteel(){
  const mobile=isMobileScreen(navigator),{color,linear}=finishMaps(mobile);
  const options={color:0xd0d1d4,roughness:.34,metalness:.9,map:color,roughnessMap:linear};
  // Protected mobile hardware keeps the compact isotropic material. On
  // desktop High reflections can enable the physical directional lobe.
  if(mobile)return new THREE.MeshStandardMaterial(options);
  return new THREE.MeshPhysicalMaterial({...options,bumpMap:linear,bumpScale:.0014,userData:{brushedMetal:true}});
}
