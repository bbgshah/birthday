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
type Entry={group:AnnexGroup;box:THREE.Box3|null;misses:number};
export function createAnnexVisibility(enabled:boolean){
 const entries:Entry[]=[],frustum=new THREE.Frustum(),vp=new THREE.Matrix4(),eye=new THREE.Vector3();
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
  entries.push({group,box,misses:0});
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
   }else if(++e.misses>=HIDE_AFTER)e.group.visible=false;
  }
 }
 function stats(){let visible=0;for(const e of entries)if(e.group.visible)visible++;return {registered:entries.length,visible,culled:entries.length-visible,enabled};}
 return {register,update,restore,stats};
}
