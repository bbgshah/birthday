import * as T from "three";
import {paint} from "./tex";
import {plantFinishMaps,plantFinishSize,metricFinishUV,type PlantFinish} from "./plant-finish-model.ts";
export type PlantReflective=T.MeshBasicMaterial|T.MeshPhysicalMaterial;
type Maps={color:T.Texture;linear:T.Texture|null};
const cache=new Map<string,Maps>();
function maps(kind:PlantFinish,compact:boolean){
 const key=kind+String(compact),cached=cache.get(key);if(cached)return cached;
 const size=plantFinishSize(compact),data=plantFinishMaps(kind,size,compact);
 function texture(bytes:Uint8ClampedArray,srgb:boolean){
  const t=paint(size,size,(c,w,h)=>{const image=c.createImageData(w,h);image.data.set(bytes);c.putImageData(image,0,0);},srgb);
  t.name="Plant "+kind+(srgb?" reflectance":" linear relief/roughness/metalness");
  t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=compact?2:4;return t;
 }
 const result={color:texture(data.color,true),linear:data.linear?texture(data.linear,false):null};cache.set(key,result);return result;
}
// Geometry count and vertices stay unchanged: only UVs are metrically
// remapped, and baked fallback vertex shading is added on the moving parts.
export function plantBox(g:T.BoxGeometry,tile:number,alignLong:boolean){
 const {width:w,height:h,depth:d}=g.parameters,uv=g.attributes.uv,faces=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
 for(let f=0;f<6;f++)for(let i=0;i<4;i++){
  const k=f*4+i;uv.setXY(k,...metricFinishUV(uv.getX(k),uv.getY(k),faces[f][0],faces[f][1],tile,alignLong));
 }
 return g;
}
export function plantTorus(g:T.TorusGeometry,tile:number){
 const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*Math.PI*2*g.parameters.radius/tile,uv.getY(i)*Math.PI*2*g.parameters.tube/tile);
 return g;
}
export function plantShade(g:T.BufferGeometry){
 // Existing moving parts used a flat unlit colour. A bounded local key
 // only darkens diffuse on mobile; desktop has actual room-local IBL.
 const n=g.attributes.normal,c=new Float32Array(n.count*3);
 for(let i=0;i<n.count;i++){const key=Math.max(0,n.getY(i)*.87+Math.abs(n.getZ(i))*.49);c.fill(.66+.40*key,i*3,i*3+3);}
 g.setAttribute("color",new T.BufferAttribute(c,3));return g;
}
export function plantFinish(kind:PlantFinish,compact:boolean):PlantReflective{
 const {color,linear}=maps(kind,compact);
 if(compact)return new T.MeshBasicMaterial({map:color,vertexColors:true,userData:{galleryLocalReflection:true,plantFinish:kind}});
 const m=new T.MeshPhysicalMaterial({map:color,roughnessMap:linear,metalnessMap:linear,bumpMap:linear,bumpScale:kind==="enamel"?.0010:.0006,
  roughness:kind==="enamel"?.86:.79,metalness:1,color:0xffffff,emissive:0xffffff,emissiveMap:color,emissiveIntensity:.72,
  clearcoat:kind==="enamel"?.24:0,clearcoatRoughness:.43,envMapIntensity:0,
  userData:{galleryLocalReflection:true,plantFinish:kind},});
 m.name="Gallery microdetail "+kind;return m;
}
// The emissive atlas remains the sole source of digits and graphs.
// Desktop gets subtle real dielectric optics on the face without extra
// glass polygons, transparency overdraw or a second face mesh.
export function plantDisplay(atlas:T.Texture,compact:boolean):PlantReflective{
 if(compact)return new T.MeshBasicMaterial({map:atlas,toneMapped:false,userData:{galleryLocalReflection:true,plantFinish:"display"}});
 const m=new T.MeshPhysicalMaterial({color:0x06090b,roughness:.30,metalness:0,ior:1.46,
  specularIntensity:.25,clearcoat:.20,clearcoatRoughness:.34,emissive:0xffffff,emissiveMap:atlas,emissiveIntensity:1,
  envMapIntensity:0,toneMapped:false,userData:{galleryLocalReflection:true,plantFinish:"display"}});
 m.name="Gallery anti-glare optical instrument face";return m;
}
