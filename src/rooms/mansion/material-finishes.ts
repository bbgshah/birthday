import * as THREE from "three";
import { paint, powderCoatSurface } from "../auditorium/tex";
import { isMobileScreen } from "../../video-render";
import { detailMapSize, generateDetailMaps, type DetailFinish } from "./material-model.ts";

type Maps={color:THREE.Texture;linear:THREE.Texture};
const cache=new Map<string,Maps>();
export function assertTextureColorSpaces(color:THREE.Texture,linear:THREE.Texture){
  if(color.colorSpace!==THREE.SRGBColorSpace||linear.colorSpace!==THREE.NoColorSpace)
    throw Error("Material texture channel color space mismatch");
}
export function finishDetailMaps(kind:DetailFinish,mobile=isMobileScreen(navigator)):Maps{
  const size=detailMapSize(kind,mobile),key=kind+":"+size;
  let result=cache.get(key);
  if(!result){
    const data=generateDetailMaps(size,kind);
    function texture(pixels:Uint8ClampedArray,srgb:boolean){
      const t=paint(size,size,(c,w,h)=>{
        const image=c.createImageData(w,h);image.data.set(pixels);c.putImageData(image,0,0);
      },srgb);
      t.wrapS=t.wrapT=THREE.RepeatWrapping;
      t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;
      t.anisotropy=mobile?2:4;t.name=kind+(srgb?" sRGB reflectance":" linear packed height/roughness/metalness");
      return t;
    }
    result={color:texture(data.pixels,true),linear:texture(data.linear,false)};
    assertTextureColorSpaces(result.color,result.linear);
    cache.set(key,result);
  }
  return result;
}
export function detailFinish(kind:DetailFinish,mobile=isMobileScreen(navigator)){
  const {color,linear}=finishDetailMaps(kind,mobile);
  const metal=kind!=="endGrain";
  return new THREE.MeshPhysicalMaterial({map:color,roughnessMap:linear,bumpMap:mobile?null:linear,
    bumpScale:kind==="endGrain"?.0011:.0004,roughness:metal?.83:1,metalness:metal?1:0,
    metalnessMap:metal?linear:null,clearcoat:kind==="endGrain"?.24:kind==="touchSteel"?.15:0,
    clearcoatRoughness:.28});
}
export function mattePolymer(color=0x171a21) {
  const {color:coating,linear}=powderCoatSurface();
  assertTextureColorSpaces(coating,linear);
  return new THREE.MeshStandardMaterial({color,roughness:.91,map:coating,roughnessMap:linear,
    bumpMap:isMobileScreen(navigator)?null:linear,bumpScale:.00065,metalness:0});
}
