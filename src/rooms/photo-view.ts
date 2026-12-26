import {Quaternion,Vector3,Matrix4,type PerspectiveCamera} from "three";
import {photoVerticalFov,type PhotoCameraPose} from "./photo-pose.ts";

type ExposureRenderer={toneMappingExposure:number};
// The existing scene/effect pipeline is keyed to the original camera.
// Apply the *separate* photo pose for exactly one draw, then restore the
// real camera and exposure before input, audio, save or network code runs.
export function createPhotoView(){
 const position=new Vector3(),quaternion=new Quaternion(),projection=new Matrix4(),inverse=new Matrix4();
 return <T>(camera:PerspectiveCamera,renderer:ExposureRenderer,pose:PhotoCameraPose,draw:()=>T):T=>{
   position.copy(camera.position);quaternion.copy(camera.quaternion);
   projection.copy(camera.projectionMatrix);inverse.copy(camera.projectionMatrixInverse);
   const oldFov=camera.fov,oldZoom=camera.zoom,oldOrder=camera.rotation.order,oldSystem=camera.coordinateSystem;
   const exposure=renderer.toneMappingExposure;
   try{
     camera.position.set(pose.x,pose.y,pose.z);
     camera.rotation.set(pose.pitch,pose.yaw,0,"YXZ");
     camera.fov=photoVerticalFov(pose.focal,camera.aspect);
     camera.zoom=1;
     camera.updateProjectionMatrix();
     camera.updateMatrixWorld(true);
     renderer.toneMappingExposure=exposure*2**pose.exposure;
     return draw();
   }finally{
     renderer.toneMappingExposure=exposure;
     camera.position.copy(position);
     camera.rotation.order=oldOrder;camera.quaternion.copy(quaternion);
     camera.fov=oldFov;camera.zoom=oldZoom;
     // A renderer can change the coordinate system when drawing its first
     // frame. Keep that backend's projection convention if it changed.
     if(camera.coordinateSystem===oldSystem){
       camera.projectionMatrix.copy(projection);camera.projectionMatrixInverse.copy(inverse);
     }else camera.updateProjectionMatrix();
     camera.updateMatrixWorld(true);
   }
 };
}
