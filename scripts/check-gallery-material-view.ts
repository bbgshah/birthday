import * as THREE from "three";
import {buildGallery} from "../src/rooms/auditorium/speaker-gallery";
import {readGalleryBake} from "../src/rooms/auditorium/gallery-light";
import {galleryMapSizes} from "../src/rooms/auditorium/gallery-material-model.ts";
import {openRoomRenderer,applyTextureFiltering} from "../src/rooms/renderer";
import {isMobileScreen} from "../src/video-render";
import {housePower} from "../src/rooms/mansion/power";
import {DECK_Y} from "../src/rooms/auditorium/layout.ts";
import {north} from "../src/rooms/auditorium/service-route.ts";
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
 const update=buildGallery(root,()=>{});housePower.set("master",true);housePower.set("auditorium",true);update(true);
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
 const camera=new THREE.PerspectiveCamera(66,W/H,.03,75);camera.position.set(-19.2,DECK_Y+1.62,north);camera.lookAt(-27.2,DECK_Y+.7,north-.15);
 const start=performance.now();
 while(performance.now()-start<2500){update(true);await new Promise(r=>setTimeout(r,50));}
 renderer.render(scene,camera);const gl=renderer.getContext() as WebGL2RenderingContext,pixels=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
 let mean=0,peak=0;for(let i=0;i<pixels.length;i+=4){const y=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];mean+=y;peak=Math.max(peak,y);}
 if(peak<30)throw Error("Gallery material view is blank");
 return {mobile,draws,vertices,lighting:gallery.userData.galleryLighting,texturePixels:allocations,baseTextureBytes:[...textures.values()].reduce((n,t)=>n+(t.image as HTMLCanvasElement).width*(t.image as HTMLCanvasElement).height*4,0),mean:mean/(W*H),peak,image:canvas.toDataURL("image/png")};
}
