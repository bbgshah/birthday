import * as THREE from "three";
import {RenderPipeline} from "three/webgpu";
import {pass} from "three/tsl";
import {bloom} from "three/addons/tsl/display/BloomNode.js";
import {openRoomRenderer,createRoomPostFX} from "../src/rooms/renderer";
import {roomBloomProfile} from "../src/rooms/display-photometry.ts";

// Actual GPU regression, with synthetic linear radiance cards only.
// Run in an isolated browser; native mode explicitly rejects fallback.
export async function checkDisplayPhotometry(){
 const params=new URLSearchParams(location.search),native=params.has("native"),mobile=params.has("mobile");
 const canvas=document.createElement("canvas");document.body.append(canvas);
 const opened=await openRoomRenderer(canvas,{forceWebGL:!native,mode:0}),{output}=opened,renderer=output.renderer;
 if(opened.canvas!==canvas)canvas.replaceWith(opened.canvas);
 if(native&&!output.native){await output.retire();throw Error("Requested native WebGPU is unavailable");}
 const W=192,H=96;renderer.setPixelRatio(1);renderer.setSize(W,H,false);
 const scene=new THREE.Scene();scene.background=new THREE.Color(0);
 const camera=new THREE.PerspectiveCamera(45,W/H,.1,20);camera.position.z=4;camera.updateMatrixWorld();
 const material=new THREE.MeshBasicMaterial({color:new THREE.Color()});
 const card=new THREE.Mesh(new THREE.PlaneGeometry(.36,.36),material);scene.add(card);
 const scratch=document.createElement("canvas");scratch.width=W;scratch.height=H;
 const ctx=scratch.getContext("2d",{willReadFrequently:true})!;
 async function pixels(){
  if(output.native)await (renderer.getContext() as GPUCanvasContext).getConfiguration()?.device.queue.onSubmittedWorkDone();
  ctx.clearRect(0,0,W,H);ctx.drawImage(opened.canvas,0,0);
  return ctx.getImageData(0,0,W,H).data;
 }
 const sample=(data:Uint8ClampedArray,x:number,y:number)=>(data[4*(x+y*W)]+data[4*(x+y*W)+1]+data[4*(x+y*W)+2])/3;
 function meanHalo(data:Uint8ClampedArray){
  let sum=0,count=0;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
   const d=Math.hypot(x-W/2,y-H/2);if(d>=10&&d<=23){sum+=sample(data,x,y);count++;}
  }
  return sum/count;
 }
 let effects:ReturnType<typeof createRoomPostFX>|undefined;
 // Three's frame-scoped scene and bloom nodes are evaluated once per
 // animation frame. A synthetic test must advance rAF between captures
 // rather than testing several changed materials against the first pass.
 async function drawEffects(){
  await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
  effects!.render();return pixels();
 }
 try{
  material.color.setRGB(.018,.018,.018);
  const shadows:number[]=[];
  for(const exposure of [.225,.9,3.6]){
   renderer.toneMappingExposure=exposure;renderer.render(scene,camera);shadows.push(sample(await pixels(),W/2,H/2));
  }
  if(!(shadows[0]<shadows[1]&&shadows[1]<shadows[2]))throw Error("Exposure did not change dark material: "+shadows);
  material.color.setRGB(0,0,0);renderer.render(scene,camera);
  if(sample(await pixels(),W/2,H/2)>1)throw Error("True black lifted");
  renderer.toneMappingExposure=.9;effects=createRoomPostFX(renderer,scene,camera,mobile,false);
  const halos:number[]=[];
  for(const intensity of [1,12,3000]){
   material.color.setRGB(intensity,intensity,intensity);halos.push(meanHalo(await drawEffects()));
  }
  if(!(halos[1]>halos[0]+1))throw Error("Bright source did not generate a selective halo: "+halos);
  if(halos[2]>(mobile?90:120))throw Error("Extreme source generated uncontrolled halo: "+halos);
  // Compare to the old stock bloom, not the moderate-source ratio (a
  // quarter-sized pass mixes very bright subpixel boundaries differently).
  // The black surround receives no AO either way. Dispose its targets before
  // resuming the candidate pipeline.
  const stockPass=pass(scene,camera,{samples:renderer.samples});
  stockPass.renderTarget.samples=renderer.samples;
  const stockHalo=bloom(stockPass.getTextureNode(),.13,.35,1.8);
  stockHalo.smoothWidth.value=.45;stockHalo.setResolutionScale(mobile?.25:.5);
  const stock=new RenderPipeline(renderer,stockPass.getTextureNode().add(stockHalo));
  let stockExtreme:number;
  try{
   await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
   stock.render();stockExtreme=meanHalo(await pixels());
  }finally{stock.dispose();stockHalo.dispose();stockPass.dispose();}
  if(!(halos[2]<stockExtreme*.75))throw Error("Halo compression failed comparative stock check: "+JSON.stringify({halos,stockExtreme}));
  // The same pipeline instance must accept and restore temporary exposure
  // changes (e.g. photographic EV) without shader replacement.
  renderer.toneMappingExposure=.225;material.color.setRGB(12,12,12);
  const dimHalo=meanHalo(await drawEffects());
  renderer.toneMappingExposure=.9;const restored=meanHalo(await drawEffects());
  if(!(dimHalo<restored&&Math.abs(restored-halos[1])<3))throw Error("Bloom exposure failed to restore");
  return{backend:output.native?"webgpu":"webgl2",dynamicRange:output.hdr?"hdr":"sdr",mobile,shadows,halos,stockExtreme,dimHalo,restored,bloom:roomBloomProfile(.9)};
 }finally{effects?.dispose();card.geometry.dispose();material.dispose();await output.retire();opened.canvas.remove();scratch.width=scratch.height=1;}
}
