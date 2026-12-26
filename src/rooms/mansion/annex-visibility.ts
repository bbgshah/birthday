import * as THREE from "three";

// Conservative runtime hierarchy culling. Native mesh frustum tests remain
// intact. Offline capture builders never opt in, and live shadow maps keep
// all their off-camera casters (including very long dawn/dusk shadows).
const GEOMETRY_MARGIN=5;
const KEEP_NEAR=7;
const HIDE_AFTER=3;
export class AnnexGroup extends THREE.Group {
 private skipped=false;
 override updateMatrixWorld(force?:boolean){
  if(!this.visible){this.skipped=true;return;}
  super.updateMatrixWorld(force||this.skipped);
  this.skipped=false;
 }
}
type Entry={group:AnnexGroup;box:THREE.Box3|null;misses:number;initial:boolean;prepared:boolean};

// Box3.setFromObject already computed local position extrema for the static
// annex batches at registration. Three's standard computeBoundingSphere
// would scan those positions again for exactly the same center before its
// radius pass. Reuse the exact cached Box3 only for immutable merged meshes.
// A sphere produced this way matches the native algorithm; this never
// substitutes a tighter approximation or changes geometry.
export function prepareCachedStaticSphere(mesh:THREE.Mesh):number{
 if(mesh instanceof THREE.InstancedMesh||mesh instanceof THREE.SkinnedMesh||mesh.matrixAutoUpdate||!mesh.userData.st||!mesh.frustumCulled)return 0;
 const geometry=mesh.geometry,position=geometry.getAttribute("position"),box=geometry.boundingBox;
 if(geometry.boundingSphere||!box||box.isEmpty()||!(position instanceof THREE.BufferAttribute)||position.itemSize!==3||
    !(position.array instanceof Float32Array)||position.usage!==THREE.StaticDrawUsage||position.count===0||geometry.morphAttributes.position?.length)return 0;
 const center=box.getCenter(new THREE.Vector3());
 if(!center.toArray().every(Number.isFinite))return 0;
 let radiusSq=0;
 for(let i=0;i<position.count;i++){
  const x=position.getX(i)-center.x,y=position.getY(i)-center.y,z=position.getZ(i)-center.z;
  const distance=x*x+y*y+z*z;
  if(!Number.isFinite(distance))return 0;
  radiusSq=Math.max(radiusSq,distance);
 }
 geometry.boundingSphere=new THREE.Sphere(center,Math.sqrt(radiusSq));
 return position.count;
}
export function createAnnexVisibility(enabled:boolean){
 const entries:Entry[]=[],frustum=new THREE.Frustum(),vp=new THREE.Matrix4(),eye=new THREE.Vector3();
 let firstViewCulled=0,sphereVertexVisitsAvoided=0,sphereBatchesPrepared=0;
 const finiteBox=(box:THREE.Box3)=>!box.isEmpty()&&[...box.min.toArray(),...box.max.toArray()].every(Number.isFinite);
 function register(group:AnnexGroup){
  // Keep static offline capture construction unchanged: only the runtime
  // registry needs expensive world bounds. Never guess invalid bounds.
  let box:THREE.Box3|null=null;
  if(enabled){
   try{
    group.updateWorldMatrix(true,true);
    const candidate=new THREE.Box3().setFromObject(group);
    if(finiteBox(candidate))box=candidate.expandByScalar(GEOMETRY_MARGIN);
   }catch{/* a missing or malformed dynamic bound must never hide the room */}
  }
  entries.push({group,box,misses:0,initial:true,prepared:false});
 }
 function restore(){
  for(const e of entries){e.misses=0;if(!e.group.visible){e.group.visible=true;e.group.updateMatrixWorld(true);}}
 }
 function update(camera:THREE.Camera,retainCasters=false){
  if(!enabled||retainCasters){restore();return;}
  // The first frame after renderer backend changes or a viewport resize
  // obtains current camera matrices and the backend's clip-depth convention.
  camera.updateWorldMatrix(true,false);
  vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  eye.setFromMatrixPosition(camera.matrixWorld);
  if(!vp.elements.every(Number.isFinite)||![eye.x,eye.y,eye.z].every(Number.isFinite)){restore();return;}
  try{frustum.setFromProjectionMatrix(vp,camera.coordinateSystem,camera.reversedDepth);}
  catch{restore();return;}
  for(const e of entries){
   // Near room geometry is retained even when looking away. That covers
   // doorway swing, turns, local interactions and small dynamic bounds.
   const visible=!e.box||e.box.distanceToPoint(eye)<=KEEP_NEAR||frustum.intersectsBox(e.box);
   if(visible){
    e.misses=0;
    if(!e.group.visible){e.group.visible=true;e.group.updateMatrixWorld(true);}
    // Only the visible render set needs its native frustum sphere now.
    // Far annex geometry retains its unprepared bounds until first reveal.
    if(!e.prepared){
     e.prepared=true;
     e.group.traverseVisible(object=>{
      if(!(object instanceof THREE.Mesh)||!camera.layers.test(object.layers)||Array.isArray(object.material)||!object.material.visible)return;
      try{const visits=prepareCachedStaticSphere(object);
        if(visits){sphereBatchesPrepared++;sphereVertexVisitsAvoided+=visits;}
      }catch{/* optional CPU preparation: let native geometry bounds handle it */}
     });
    }
   }else if(e.initial){
    // There is no previously displayed frame to stabilize on the first
    // valid view. Do not submit off-screen, uncullable annex effects for
    // two more frames (or include them in the native startup compile).
    e.misses=HIDE_AFTER;e.group.visible=false;firstViewCulled++;
   }else if(++e.misses>=HIDE_AFTER)e.group.visible=false;
   e.initial=false;
  }
 }
 function stats(){let visible=0;for(const e of entries)if(e.group.visible)visible++;return {registered:entries.length,visible,culled:entries.length-visible,enabled,firstViewCulled,sphereBatchesPrepared,sphereVertexVisitsAvoided};}
 return {register,update,restore,stats};
}
