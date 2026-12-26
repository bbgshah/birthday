import * as THREE from "three";
import { wetSurfaceResponse,wetSurfaceKind,rainNormalScale,type WetSurfaceKind } from "./wet-model.ts";

// Clone only the outdoor use of a shared mansion finish. Interior slabs
// retain their existing material identity and never receive rain wetness.
const exterior=new WeakMap<THREE.MeshStandardMaterial,THREE.MeshStandardMaterial>();
export function wettableSurface<T extends THREE.MeshStandardMaterial>(material:T):T {
  let copy=exterior.get(material);
  if(!copy){
    copy=material.clone();
    copy.userData.weatherSurface="stone";
    exterior.set(material,copy);
  }
  return copy as T;
}

export function wetSurfaceController(root:THREE.Object3D){
  let entries:{material:THREE.MeshStandardMaterial;kind:WetSurfaceKind;color:THREE.Color;roughness:number;normalScale:THREE.Vector2|undefined}[]|undefined;
  let previous=0;
  function collect(){
    const unique=new Set<THREE.MeshStandardMaterial>();
    root.traverse(object=>{
      if(!(object as THREE.Mesh).isMesh)return;
      const m=(object as THREE.Mesh).material;
      for(const item of Array.isArray(m)?m:[m]){
        const p=item as THREE.MeshStandardMaterial;
        if(p.isMeshStandardMaterial&&!p.userData.weatherSheltered&&wetSurfaceKind(p.userData.weatherSurface))unique.add(p);
      }
    });
    return [...unique].map(material=>({material,kind:material.userData.weatherSurface as WetSurfaceKind,color:material.color.clone(),roughness:material.roughness,normalScale:material.userData.weatherSurface==="water"?material.normalScale.clone():undefined}));
  }
  return (amount:number)=>{
    if(!entries&&amount<=0)return;
    entries??=collect();
    if(amount===0&&previous===0)return;
    previous=amount;
    // Restore wet roughness after a quality toggle that may reapply authored
    // dry roughness. Only a few exterior materials participate.
    for(const {material,kind,color,roughness,normalScale} of entries){
      const next=wetSurfaceResponse(kind,roughness,amount);
      if(Math.abs(material.roughness-next.roughness)>.0005)material.roughness=next.roughness;
      material.color.copy(color).multiplyScalar(next.shade);
      if(normalScale)material.normalScale.copy(normalScale).multiplyScalar(rainNormalScale(amount));
    }
  };
}
