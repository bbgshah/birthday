import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping} from "three";
import type {MeshStandardNodeMaterial} from "three/webgpu";
import {Fn,If,float,materialColor,materialNormal,materialRoughness,mix,normalViewGeometry,normalWorldGeometry,positionWorld,renderGroup,smoothstep,texture,uniform} from "three/tsl";
import {PUDDLE as P,puddleField} from "./puddle-model.ts";

const pooledRain=uniform(0).setGroup(renderGroup);
let field:DataTexture|undefined;
export function setPuddleWetness(value:number){pooledRain.value=Math.max(0,Math.min(1,Number.isFinite(value)?value:0));}
export function puddleWetness(){return pooledRain.value;}
export function applyPuddleShading(material:MeshStandardNodeMaterial){
 field??=(()=>{
  const map=new DataTexture(puddleField(128),128,128);
  map.wrapS=map.wrapT=RepeatWrapping;map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter;map.generateMipmaps=map.needsUpdate=true;return map;
 })();
 const pool=Fn(()=>{
  const value=float(0).toVar();
  // Dry/low-quality rendering skips the texture lookup. Only exposed,
  // almost-horizontal fragments accumulate liquid in their low areas.
  If(pooledRain.greaterThan(P.start),()=>{
   const depth=texture(field!,positionWorld.xz.mul(P.scale)).r,threshold=mix(P.high,P.low,pooledRain);
   value.assign(smoothstep(threshold.sub(P.feather),threshold.add(P.feather),depth)
    .mul(smoothstep(P.start,P.full,pooledRain)).mul(smoothstep(.7,.96,normalWorldGeometry.y)));
  });
  return value;
 })();
 material.roughnessNode=mix(materialRoughness,materialRoughness.min(P.roughness),pool);
 material.colorNode=materialColor.rgb.mul(pool.mul(P.shade).oneMinus());
 material.normalNode=mix(materialNormal,normalViewGeometry,pool.mul(P.normalFlatten)).normalize();
 material.userData.puddleShading=true;
}
