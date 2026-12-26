import * as THREE from "three";
import {isMobileScreen} from "../../video-render";
import {crystalCutMesh,tumblerMesh,decorativeOptics,TUMBLER,type DecorativeOptic} from "./decorative-optics-model.ts";
import type {Kit} from "./kit";

export function decorativeGlass(kind:DecorativeOptic,envMap:THREE.Texture|null,compact:boolean){
 const p=decorativeOptics(kind,compact);
 // No transmission render target, no transparent double pass. The walls
 // and facets provide real thickness, silhouette and competing normals.
 // Our transparent Fresnel envelope supplements the dielectric IOR; it
 // does not simulate refracted view rays or spectral splitting.
 const m=new THREE.MeshPhysicalMaterial({color:p.color,roughness:p.roughness,metalness:0,ior:p.ior,
  clearcoat:p.clearcoat,clearcoatRoughness:.14,transparent:true,opacity:p.opacity,
  depthWrite:false,side:THREE.FrontSide,forceSinglePass:true,envMap,envMapIntensity:1.18,
  userData:{estateReflection:"glass",glazing:"decorative",glazingGrazing:p.grazing,decorativeOptic:kind}});
 m.name="Decorative dielectric "+kind;return m;
}
export function cutCrystalGeometry(compact:boolean){
 const data=crystalCutMesh(compact),g=new THREE.BufferGeometry();
 g.setAttribute("position",new THREE.BufferAttribute(data.positions,3));g.setAttribute("uv",new THREE.BufferAttribute(data.uvs,2));
 g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}
export function cutTumblerGeometry(compact:boolean){
 const data=tumblerMesh(compact),g=new THREE.BufferGeometry();
 g.setAttribute("position",new THREE.BufferAttribute(data.positions,3));g.setAttribute("uv",new THREE.BufferAttribute(data.uvs,2));
 g.setIndex(new THREE.BufferAttribute(data.indices,1));g.computeVertexNormals();
 const n=g.attributes.normal,normal=new THREE.Vector3();
 // The first and last angular columns are identical seam positions.
 // Reconcile their normals except the poles at the outer and inner heel.
 for(let j=0;j<data.rings;j++){
  const k=j*(data.sides+1),last=k+data.sides;
  if(j===0||j===data.rings-1){
   for(let i=0;i<=data.sides;i++)n.setXYZ(k+i,0,j===0?-1:1,0);
  }else{
   normal.set(n.getX(k)+n.getX(last),n.getY(k)+n.getY(last),n.getZ(k)+n.getZ(last)).normalize();
   n.setXYZ(k,normal.x,normal.y,normal.z);n.setXYZ(last,normal.x,normal.y,normal.z);
  }
 }
 n.needsUpdate=true;g.computeBoundingBox();g.computeBoundingSphere();return g;
}
export function buildWellnessGlassware(kit:Kit){
 const compact=isMobileScreen(navigator),m=kit.materials,glass=decorativeGlass("tumbler",m.visionGlass.envMap,compact),water=decorativeGlass("water",m.visionGlass.envMap,compact);
 const body=cutTumblerGeometry(compact);
 // A shallow curved upper meniscus inside the hollow glass. The volume
 // underneath remains transparent; no extra water surface shader.
 const fluid=new THREE.LatheGeometry([
  new THREE.Vector2(TUMBLER.waterRadius,TUMBLER.waterY+.002),
  new THREE.Vector2(TUMBLER.waterRadius-.002,TUMBLER.waterY+.0008),
  new THREE.Vector2(TUMBLER.waterRadius-.007,TUMBLER.waterY),
  new THREE.Vector2(0,TUMBLER.waterY),
 ],compact?16:32);
 return {
  add(x:number,y:number,z:number){kit.batch.add(body,glass,[x,y,z]);kit.batch.add(fluid,water,[x,y,z]);},
  dispose(){body.dispose();fluid.dispose();},
 };
}
