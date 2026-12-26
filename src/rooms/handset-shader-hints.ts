import * as THREE from "three";
const MAX_VERTICES=2048,MAX_TOTAL=4096,MAX_MAP_EDGE=512,MAX_HINTS=2;
export type HandsetHint={mesh:THREE.Mesh<THREE.BufferGeometry,THREE.Material>;vertices:number};
function mapPixels(texture:THREE.Texture|null|undefined){
 if(!texture)return 0;
 // Never allocate a live screen, video or render target in a hidden warmup.
 if((texture as THREE.VideoTexture).isVideoTexture||texture.isRenderTargetTexture)return Infinity;
 const images=(Array.isArray(texture.image)?texture.image:[texture.image]) as ({width?:number;height?:number}|undefined)[];
 let pixels=0;
 for(const image of images){
  if(!image||!Number.isFinite(image.width)||!Number.isFinite(image.height)||image.width! <= 0||image.height! <= 0||image.width! > MAX_MAP_EDGE||image.height! > MAX_MAP_EDGE)return Infinity;
  pixels+=image.width!*image.height!;
 }
 return images.length?pixels:Infinity;
}
function safeMesh(object:THREE.Object3D):HandsetHint|undefined{
 if(!(object instanceof THREE.Mesh)||object instanceof THREE.InstancedMesh||object instanceof THREE.SkinnedMesh||!object.visible||Array.isArray(object.material)||!object.material.visible)return;
 const geometry:THREE.BufferGeometry=object.geometry,vertices=geometry.getAttribute("position")?.count??0;
 if(vertices<=0||vertices>MAX_VERTICES||(geometry.index?.count??vertices)>MAX_VERTICES*3)return;
 const mat=object.material as THREE.MeshStandardMaterial;
 // These are the actual tiny handset parts, not generic shaders or
 // synthetic material clones. Skip any large/unready/dynamic map.
 if([...new Set([mat.map,mat.normalMap,mat.bumpMap,mat.roughnessMap,mat.metalnessMap,mat.emissiveMap,mat.alphaMap,mat.envMap])].reduce((sum,map)=>sum+mapPixels(map),0)>MAX_MAP_EDGE**2)return;
 return {mesh:object as HandsetHint["mesh"],vertices};
}
export function handsetShaderHints(handset:THREE.Object3D):HandsetHint[]{
 const eligible:HandsetHint[]=[];
 handset.traverse(o=>{const hint=safeMesh(o);if(hint)eligible.push(hint);});
 // First the mapped cutout/display, then cheapest other exact material.
 const weight=(hint:HandsetHint)=>((hint.mesh.material as THREE.MeshStandardMaterial).map?0:1)*MAX_TOTAL+hint.vertices;
 eligible.sort((a,b)=>weight(a)-weight(b));
 const materials=new Set<THREE.Material>(),result:HandsetHint[]=[];
 let vertices=0;
 for(const hint of eligible){
  if(materials.has(hint.mesh.material)||vertices+hint.vertices>MAX_TOTAL)continue;
  materials.add(hint.mesh.material);vertices+=hint.vertices;result.push(hint);
  if(result.length===MAX_HINTS)break;
 }
 return result;
}
// Compile one existing mesh, not its hidden ancestor or the estate. A
// detached camera frames its current world bounds; no visibility, parenting,
// material, scene or actual player camera state is changed.
export function handsetHintCamera(hint:HandsetHint,viewer:THREE.PerspectiveCamera,handset:THREE.Object3D){
 let ancestor:THREE.Object3D|null=hint.mesh;
 while(ancestor&&ancestor!==handset)ancestor=ancestor.parent;
 if(!ancestor||!safeMesh(hint.mesh))return;
 const source=hint.mesh;
 source.updateWorldMatrix(true,false);
 const sphere=source.geometry.boundingSphere;
 if(!sphere)return; // native batched phone meshes already own their bounds
 const bounds=sphere.clone().applyMatrix4(source.matrixWorld);
 if(!Number.isFinite(bounds.radius)||bounds.radius<=0||!bounds.center.toArray().every(Number.isFinite))return;
 const camera=viewer.clone(),forward=viewer.getWorldDirection(new THREE.Vector3());
 const vertical=camera.getEffectiveFOV()*Math.PI/360;
 if(!Number.isFinite(vertical)||!Number.isFinite(camera.aspect)||camera.aspect<=0)return;
 const angle=Math.min(Math.PI/4,vertical,Math.atan(Math.tan(vertical)*camera.aspect));
 if(angle<=.01)return;
 const distance=Math.max(camera.near*3,bounds.radius/Math.sin(angle)*1.6,.45);
 if(distance+bounds.radius>=camera.far)return;
 camera.position.copy(bounds.center).addScaledVector(forward,-distance);
 camera.lookAt(bounds.center);
 camera.updateMatrixWorld(true);
 return camera;
}
