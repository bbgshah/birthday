import * as THREE from "three";
import {mobilePhoneShade} from "./phone-model-profile.ts";

type Bucket={material:THREE.Material;geometries:THREE.BufferGeometry[];color:boolean};
// Preserve the desktop model's own materials. Mobile uses one baked
// vertex-colour BasicMaterial for all opaque components, plus the logo
// cutout. This drastically reduces first-visible draw/pipeline work.
export function batchPhoneParts(group:THREE.Group,mobile:boolean){
  const buckets=new Map<string,Bucket>(),originals=new Set<THREE.BufferGeometry>(),sourceMaterials=new Set<THREE.Material>();
  const opaque=mobile?new THREE.MeshBasicMaterial({vertexColors:true}):undefined;
  for(const child of group.children.slice()){
    const mesh=child as THREE.Mesh<THREE.BufferGeometry,THREE.MeshPhysicalMaterial>;
    if(!mesh.isMesh||Array.isArray(mesh.material))continue;
    mesh.updateMatrix();let geometry=mesh.geometry.clone();geometry.applyMatrix4(mesh.matrix);
    if(geometry.index){const indexed=geometry;geometry=indexed.toNonIndexed();indexed.dispose();}
    const source=mesh.material;originals.add(mesh.geometry);sourceMaterials.add(source);
    const useBaked=mobile&&!source.map&&!source.transparent,key=useBaked?"opaque":source.uuid;
    let entry=buckets.get(key);
    if(!entry){
      const mat=useBaked?opaque!:mobile?new THREE.MeshBasicMaterial({color:source.color,map:source.map,alphaTest:source.alphaTest,transparent:source.transparent,depthWrite:source.depthWrite}):source;
      entry={material:mat,geometries:[],color:useBaked};buckets.set(key,entry);
    }
    if(useBaked){
      const normal=geometry.getAttribute("normal"),colors=new Float32Array(normal.count*3),base:[number,number,number]=[source.color.r,source.color.g,source.color.b];
      for(let i=0;i<normal.count;i++)colors.set(mobilePhoneShade(base,[normal.getX(i),normal.getY(i),normal.getZ(i)],source.metalness,source.roughness),i*3);
      geometry.setAttribute("color",new THREE.BufferAttribute(colors,3));
    }
    entry.geometries.push(geometry);group.remove(mesh);
  }
  for(const {material,geometries,color} of buckets.values()){
    const merged=new THREE.BufferGeometry();
    for(const attribute of color?["position","normal","uv","color"]:["position","normal","uv"]){
      const length=geometries.reduce((n,g)=>n+g.getAttribute(attribute).array.length,0),data=new Float32Array(length);
      let offset=0;for(const g of geometries){const a=g.getAttribute(attribute).array;data.set(a,offset);offset+=a.length;}
      merged.setAttribute(attribute,new THREE.BufferAttribute(data,geometries[0].getAttribute(attribute).itemSize));
    }
    merged.computeBoundingSphere();for(const g of geometries)g.dispose();
    group.add(new THREE.Mesh(merged,material));
  }
  for(const g of originals)g.dispose();
  if(mobile)for(const m of sourceMaterials)m.dispose();
}
