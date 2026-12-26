import {DataTexture,LinearFilter,LinearMipmapLinearFilter,MeshPhysicalMaterial,PlaneGeometry,RepeatWrapping} from "three";
import type {MeshStandardNodeMaterial,Node} from "three/webgpu";
import {Fn,If,materialNormal,materialRoughness,mix,normalMap,renderGroup,smoothstep,texture,uniform,vec4} from "three/tsl";
import {GLASS_RAIN as R,glassRainField,rainGlassUV} from "./glass-rain-model.ts";
import {isMobileScreen} from "../../video-render";

const exposed=new WeakMap<MeshPhysicalMaterial,MeshPhysicalMaterial>();
// Only explicitly exposed clear architectural panes opt in. Interior
// partitions, glass furnishings and privacy glass keep their original finish.
export function rainExposedGlass(source:MeshPhysicalMaterial){
  let clone=exposed.get(source);
  if(!clone){clone=source.clone();clone.userData.cityExteriorReflection=true;if(!isMobileScreen(navigator))clone.userData.rainGlazing=true;exposed.set(source,clone);}
  return clone;
}
export function rainGlassPane(width:number,height:number,seed:number){
  const g=new PlaneGeometry(width,height);
  if(!isMobileScreen(navigator)){
    const uv=g.getAttribute("uv");
    for(let i=0;i<uv.count;i++)uv.setXY(i,...rainGlassUV(uv.getX(i),uv.getY(i),width,height,seed));
  }
  return g;
}
const wetness=uniform(0).setGroup(renderGroup);
let field:DataTexture|undefined;
export function setGlassRain(value:number){wetness.value=Math.max(0,Math.min(1,Number.isFinite(value)?value:0));}
export function glassRainWetness(){return wetness.value;}
export function applyGlassRain(material:MeshStandardNodeMaterial,baseOpacity:Node<"float">){
  field??=(()=>{
    const map=new DataTexture(glassRainField(512),512,512);
    map.wrapS=map.wrapT=RepeatWrapping;map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter;
    map.generateMipmaps=map.needsUpdate=true;return map;
  })();
  const amount=smoothstep(R.start,R.full,wetness);
  const drops=Fn(()=>{
    const sample=vec4(.5,.5,1,0).toVar();
    If(wetness.greaterThan(R.start),()=>{sample.assign(texture(field!));});
    return sample;
  })();
  const weight=drops.a.mul(amount);
  material.normalNode=mix(materialNormal,normalMap(drops.rgb),weight).normalize();
  material.roughnessNode=mix(materialRoughness,materialRoughness.max(R.roughness),weight);
  material.opacityNode=baseOpacity.add(weight.mul(R.opacity).mul(baseOpacity.oneMinus()));
  material.userData.glassRainShading=true;
}
