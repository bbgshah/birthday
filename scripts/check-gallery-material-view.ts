import * as THREE from "three";
import {buildGallery} from "../src/rooms/auditorium/speaker-gallery";
import {readGalleryBake} from "../src/rooms/auditorium/gallery-light";
import {galleryMapSizes} from "../src/rooms/auditorium/gallery-material-model.ts";
import {openRoomRenderer,applyTextureFiltering} from "../src/rooms/renderer";
import {isMobileScreen} from "../src/video-render";
import {housePower} from "../src/rooms/mansion/power";
import {DECK_Y} from "../src/rooms/auditorium/layout.ts";
import {north} from "../src/rooms/auditorium/service-route.ts";
import {simple} from "../src/rooms/auditorium/studio/motion";
import {plantTextureBudget} from "../src/rooms/auditorium/plant-finish-model.ts";
import lightingUrl from "../src/assets/mansion-lighting.bin?url";

export async function checkGalleryMaterialView(){
 const response=await fetch(lightingUrl);if(!response.ok||!response.body)throw Error("Missing gallery baked data");
 const raw=await new Response(response.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(),n=new DataView(raw).getUint32(0,true);
 const layers=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,n))),offset=layers.reduce((sum:number,l:{bytes:number})=>sum+l.bytes,4+n);
 readGalleryBake(raw,offset);
 const mobile=isMobileScreen(navigator),W=640,H=360,canvas=document.createElement("canvas");document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer,scene=new THREE.Scene(),root=new THREE.Group();
 renderer.setSize(W,H,false);scene.add(root);scene.background=new THREE.Color(0x241a1b);
 scene.userData.prepareGallery=(r:THREE.Group)=>{r.userData.setReflectionMode("baked");applyTextureFiltering(r,renderer,4);};
 const actions=new Map<string,()=>void>();
 const update=buildGallery(root,(_s,_p,label,_range,_available,action)=>actions.set(label,action));housePower.set("master",true);housePower.set("auditorium",true);housePower.set("powerRoom",true);update(true);
 const gallery=root.getObjectByName("B • Speaker gallery")!;
 if(gallery.userData.galleryLighting!=="file")throw Error("Gallery topology no longer matches baked lighting");
 const textures=new Map<string,THREE.Texture>();let vertices=0,draws=0;
 gallery.traverse(o=>{
   if(!(o as THREE.Mesh).isMesh)return;const mesh=o as THREE.Mesh;draws++;vertices+=mesh.geometry.getAttribute("position")?.count??0;
   for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
     const t=(m as THREE.MeshBasicMaterial).map;if(t?.name.startsWith("Gallery "))textures.set(t.name,t);
   }
 });
 const expected=galleryMapSizes(mobile),allocations=Object.fromEntries([...textures].map(([name,t])=>[name,(t.image as HTMLCanvasElement).width]));
 for(const [name,size] of Object.entries(expected))if(allocations["Gallery "+name]!==size)throw Error("Missing/wrong material tile "+name);
 const gauge=gallery.getObjectByName("Plant analogue pressure needles") as THREE.InstancedMesh;
 const wheel=gallery.getObjectByName("Isolation handwheel 1")!;
 const valve=actions.get("Isolation valve 1");
 const sleeves=gallery.getObjectByName("Cable termination ID sleeves") as THREE.InstancedMesh;
 if(!sleeves?.isInstancedMesh||sleeves.count!==132||!Array.from(sleeves.instanceMatrix.array).every(Number.isFinite))throw Error("Cable identification sleeves unavailable or invalid");
 if(!gauge?.isInstancedMesh||!wheel||!valve)throw Error("Gallery dynamic plant details unavailable");
 const matrix=new THREE.Matrix4(),angle=()=>{gauge.getMatrixAt(0,matrix);return Math.atan2(matrix.elements[1],matrix.elements[0]);};
 const before=angle(),wheelBefore=wheel.rotation.z;
 valve();const closed=angle(),wheelClosed=wheel.rotation.z;
 housePower.set("powerRoom",false);const unpowered=angle();housePower.set("powerRoom",true);
 valve();const restored=angle(),wheelRestored=wheel.rotation.z;
 if(Math.abs(before-closed)<.1||Math.abs(closed-unpowered)<.1||Math.abs(before-restored)>.001||wheelBefore===wheelClosed||wheelRestored!==wheelBefore)throw Error("Live plant gauge or valve regression");
 // Actual material and cube ownership check. Geometry and bake count must
 // remain exactly the same; quality only changes close-up shader features.
 const plant=new Set<THREE.MeshBasicMaterial|THREE.MeshPhysicalMaterial>();
 gallery.traverse(o=>{
   if(!(o as THREE.Mesh).isMesh)return;
   for(const m of Array.isArray((o as THREE.Mesh).material)?(o as THREE.Mesh).material as THREE.Material[]:[(o as THREE.Mesh).material as THREE.Material]){
     if(m.userData.plantFinish)plant.add(m as THREE.MeshBasicMaterial|THREE.MeshPhysicalMaterial);
   }
 });
 const compact=simple(),allocation=plantTextureBudget(compact);
 const physical=[...plant].filter(m=>(m as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) as THREE.MeshPhysicalMaterial[];
 if(plant.size!==4||physical.length!==(compact?0:4))throw Error("Wrong gallery close-up material tier/count");
 const unique=new Set<THREE.Texture>();
 for(const m of plant)if(m.userData.plantFinish!=="display"){
   if(!m.map||m.map.colorSpace!==THREE.SRGBColorSpace||(m.map.image as HTMLCanvasElement).width!==allocation.size)throw Error("Invalid close-up colour map");
   unique.add(m.map);
   if((m as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial){
     const p=m as THREE.MeshPhysicalMaterial;
     if(!p.roughnessMap||p.roughnessMap!==p.metalnessMap||p.roughnessMap!==p.bumpMap||p.roughnessMap.colorSpace!==THREE.NoColorSpace)throw Error("Unpacked or incorrectly decoded microdetail");
     unique.add(p.roughnessMap);
   }
 }
 if(unique.size!==allocation.textures)throw Error("Close-up map allocation regression");
 const setMode=gallery.userData.setReflectionMode as (mode:string)=>void;
 setMode("high");const steel=physical.find(m=>m.userData.plantFinish==="machined");
 if(steel&&Math.abs(steel.anisotropy-.56)>1e-8)throw Error("Missing directional high-tier steel response");
 if([...plant].some(m=>Boolean(m.envMap)===compact))throw Error("Local reflection mode or compact texture budget regressed");
 const cube=steel?.envMap;
 if(cube&&physical.some(m=>m.envMap!==cube))throw Error("Gallery optical surfaces do not share their local capture");
 setMode("off");
 if([...plant].some(m=>m.envMap!==null)||steel&&steel.anisotropy!==0)throw Error("Off did not release gallery microdetail IBL");
 setMode("baked");
 if(steel&&steel.anisotropy!==0)throw Error("Baked must not enable extra directional BRDF");
 const camera=new THREE.PerspectiveCamera(66,W/H,.03,75);
 const start=performance.now();
 while(performance.now()-start<2500){update(true);await new Promise(r=>setTimeout(r,50));}
 const chart:Record<string,{mean:number,peak:number,image:string}>={};
 for(const [name,eye,aim] of [
  ["rails",[-19.2,DECK_Y+1.62,north],[-27.2,DECK_Y+.7,north-.15]],
  ["pumps",[-26.5,1.52,16.8],[-28,.92,19.65]],
  ["meters",[-27.1,1.6,-7.4],[-28.4,1.32,-4.93]],
 ] as const){
  camera.position.set(eye[0],eye[1],eye[2]);camera.lookAt(aim[0],aim[1],aim[2]);renderer.render(scene,camera);
  const gl=renderer.getContext() as WebGL2RenderingContext,pixels=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  let mean=0,peak=0;for(let i=0;i<pixels.length;i+=4){const y=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];mean+=y;peak=Math.max(peak,y);}
  if(peak<30)throw Error(name+" gallery view is blank");
  chart[name]={mean:mean/(W*H),peak,image:canvas.toDataURL("image/png")};
 }
 return {mobile,plantPBR:{compact,materialCount:plant.size,physicalCount:physical.length,textureBytes:allocation.bytes,probeResolution:cube?.userData.reflectionResolution??0},draws,vertices,lighting:gallery.userData.galleryLighting,texturePixels:allocations,baseTextureBytes:[...textures.values()].reduce((n,t)=>n+(t.image as HTMLCanvasElement).width*(t.image as HTMLCanvasElement).height*4,0),gauge:{before,closed,unpowered,restored,wheelBefore,wheelClosed,wheelRestored},chart};
}
