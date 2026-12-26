import * as T from "three";
import silverMap from "../src/assets/brushed-silver.png?url";
import { staticCubemapCameras } from "./bake-cube-camera.ts";
import {galleryShell} from "../src/rooms/auditorium/speaker-gallery";
import {galleryBake,readGalleryBake} from "../src/rooms/auditorium/gallery-light";

export async function bakePlant(data:Uint8Array){
  T.ColorManagement.enabled=false;
  readGalleryBake(data.slice().buffer,0);
  // Capture actual brushed conduit texture pixels, never the pending
  // image placeholder from the runtime loader.
  const finish=await new T.TextureLoader().loadAsync(silverMap);
  const {shell,movers}=galleryShell(true,finish);
  const bake=galleryBake(true,shell.vertexCount(),movers.length);
  if(!bake)throw Error("Missing compact gallery lighting");
  const root=new T.Group(),scene=new T.Scene();
  shell.flush(root,bake.vertices);
  scene.background=new T.Color(0x29232a);
  scene.add(root);
  const renderer=new T.WebGLRenderer({preserveDrawingBuffer:true});
  const size=128, atlas=document.createElement("canvas");
  atlas.width=size*6;atlas.height=size;
  const c=atlas.getContext("2d")!;
  const camera=staticCubemapCameras(.08,80);
  camera.position.set(-21,1.54,-6.63);
  camera.updateMatrixWorld(true);
  renderer.setSize(size,size,false);
  for(let i=0;i<6;i++){
    renderer.render(scene,camera.children[i] as T.Camera);
    c.drawImage(renderer.domElement,i*size,0);
  }
  renderer.dispose();finish.dispose();
  return atlas.toDataURL("image/png").split(",")[1];
}
