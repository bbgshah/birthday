import * as THREE from "three";
import {openRoomRenderer} from "../src/rooms/renderer";
import {bindPlantReflections} from "../src/rooms/auditorium/plant-reflection";

export async function checkPlantReflection(){
 const material=new THREE.MeshBasicMaterial({color:0x9f8d75,reflectivity:.5});
 const bound=bindPlantReflections([material]);
 bound.setMode("baked");
 const map=material.envMap as THREE.CubeTexture;
 if(map.images.length!==6||map.images.some(face=>!(face instanceof HTMLCanvasElement)||face.width!==1||face.height!==1))throw Error("Initial valid neutral cube missing");
 const scene=new THREE.Scene(),mesh=new THREE.Mesh(new THREE.SphereGeometry(1,24,16),material);scene.add(mesh);
 const camera=new THREE.PerspectiveCamera(50,1,.01,20);camera.position.z=3;
 const canvas=document.createElement("canvas");document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;
 renderer.setSize(100,100,false);
 const gl=renderer.getContext() as WebGL2RenderingContext;
 const draw=()=>{
  renderer.render(scene,camera);
  const px=new Uint8Array(4);gl.readPixels(50,50,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
  return [...px];
 };
 const fallback=draw();
 const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
 await sleep(250);
 if(material.envMap!==map||map.userData.reflectionResolution!==1)throw Error("Failed request did not preserve fallback");
 bound.setMode("off");
 if(material.envMap!==null)throw Error("Off must remove the reflection texture");
 // An invisible or disabled gallery must not retry in the background.
 for(let i=0;i<25;i++){bound.refresh();await sleep(100);}
 if(map.userData.reflectionResolution!==1)throw Error("Disabled gallery retried");
 bound.setMode("baked");
 if(material.envMap!==map)throw Error("Fallback handle was replaced");
 const deadline=performance.now()+15000;
 while(map.userData.reflectionResolution!==128&&performance.now()<deadline){bound.refresh();await sleep(50);}
 if(map.userData.reflectionResolution!==128||map.images.some(face=>!(face instanceof HTMLCanvasElement)||face.width!==128||face.height!==128))throw Error("Gallery map did not recover six complete faces");
 const recovered=draw();
 if(fallback[3]!==255||recovered[3]!==255)throw Error("Rendered gallery sphere incomplete");
 for(let i=0;i<10;i++)bound.refresh();
 bound.setMode("off");bound.setMode("baked");
 if(material.envMap!==map)throw Error("Recovered map must remain shared");
 return {fallback,recovered,resolution:map.userData.reflectionResolution,faces:map.images.length,retainedMap:true};
}
