import * as THREE from "three";
import type {MeshPhysicalNodeMaterial,MeshStandardNodeMaterial} from "three/webgpu";
import {openRoomRenderer} from "../src/rooms/renderer";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {BoxReflectionNode} from "../src/rooms/mansion/box-reflection";
import {REFLECTION_CAPTURE_POINTS,reflectionProxy,type ReflectionProxy} from "../src/rooms/mansion/reflection-capture-layout";
import {bakedReflection,whenBakedReflectionsReady} from "../src/rooms/mansion/baked-reflections";
import {createRoomReflections} from "../src/rooms/mansion/reflections";

export async function checkBoxReflection(){
 const W=400,H=260,canvas=document.createElement("canvas");document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;
 renderer.setSize(W,H,false);
 const faces=Array.from({length:6},(_,i)=>{
  const c=document.createElement("canvas");c.width=c.height=128;const ctx=c.getContext("2d")!;
  ctx.fillStyle=["#4e2d20","#26384b","#4a4a4a","#141820","#4b3931","#202d43"][i];ctx.fillRect(0,0,128,128);
  ctx.fillStyle="#daf7ff";ctx.fillRect(44,8,33,104);ctx.fillStyle="#3e5161";ctx.fillRect(60,8,2,104);ctx.fillRect(44,58,33,3);return c;
 });
 const map=new THREE.CubeTexture(faces);map.colorSpace=THREE.SRGBColorSpace;map.needsUpdate=true;
 const scene=new THREE.Scene(),root=new THREE.Group();scene.add(root);scene.background=new THREE.Color(0x171a1d);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(9,9),new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.06,metalness:1,envMap:map,envMapIntensity:1.5}));floor.rotation.x=-Math.PI/2;root.add(floor);
 installFixtureLighting(root);const material=floor.material as unknown as MeshPhysicalNodeMaterial;
 const box=new BoxReflectionNode(map),proxy:ReflectionProxy={min:[-4.5,-.25,-4.5],max:[4.5,3.5,4.5],capture:[0,1.6,0],strength:1};
 const camera=new THREE.PerspectiveCamera(64,W/H,.01,40);camera.position.set(1.5,1.65,3.2);camera.lookAt(0,0,0);
 const gl=renderer.getContext() as WebGL2RenderingContext;
 function draw(){
  renderer.render(scene,camera);
  const p=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,p);return p;
 }
 function diff(a:Uint8Array,b:Uint8Array){
  let sum=0;for(let i=0;i<a.length;i+=4)for(let k=0;k<3;k++)sum+=Math.abs(a[i+k]-b[i+k]);
  return sum/(W*H*3);
 }
 const ordinary=draw();material.envNode=box;material.needsUpdate=true;
 box.setProbe(map);const disabled=draw();
 box.setProbe(map,proxy);const corrected=draw();
 box.setProbe(map,{min:[30,30,30],max:[40,40,40],capture:[35,35,35],strength:1});const outside=draw();
 box.setProbe(map);const restore=draw();
 material.roughness=.98;const matte=draw();box.setProbe(map,proxy);const matteCorrected=draw();
 const results={original:diff(ordinary,disabled),projection:diff(disabled,corrected),outside:diff(disabled,outside),restore:diff(disabled,restore),matte:diff(matte,matteCorrected)};
 if(results.original>.1||results.projection<2||results.outside>.1||results.restore>.1||results.matte>.1)throw Error("Box reflection shader regression: "+JSON.stringify(results));

 // Exercise the real quality and probe controller with the actual baked
 // atlas. An unloaded detail row must keep its parent's original direction.
 bakedReflection("atelier");bakedReflection("garden");await whenBakedReflectionsReady();
 const estate=new THREE.Group(),mesh=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({metalness:.6,roughness:.22,envMap:bakedReflection("estate"),userData:{estateReflection:"floor"}}));estate.add(mesh);
 installFixtureLighting(estate);
 const m=mesh.material as unknown as MeshStandardNodeMaterial,controller=createRoomReflections(estate,new THREE.Group(),new THREE.Group());
 controller.setMode("high");
 controller.update(1.65,42.5,28.5,"atelier",1.1);
 const env=()=>m.envNode as BoxReflectionNode|null;
 const n=env()!;
 const influence=()=>Number(n.influence.value);
 if(!(n instanceof BoxReflectionNode)||n.value.userData.probe!=="atelier"||influence()!==1||!n.capture.value.equals(new THREE.Vector3(...REFLECTION_CAPTURE_POINTS.atelier)))throw Error("Local capture and room proxy diverged");
 controller.update(1.65,52,31,"grounds",1.1);
 if(influence()!==0||n.value.userData.probe!=="garden")throw Error("Open garden is incorrectly box projected");
 controller.setMode("baked");
 if(env()!==null)throw Error("Baked quality retains the extra shader");
 controller.setMode("high");controller.update(1.65,42.5,28.5,"atelier",1.1);
 const restored=env();
 if(!(restored instanceof BoxReflectionNode)||restored.influence.value!==1||restored.value.userData.probe!=="atelier")throw Error("Re-enabled high reflection did not restore its proxy");
 controller.dispose();
 if(env()!==null)throw Error("Renderer disposal retains a projected environment");
 for(const key of ["conservatory","wellness","atelier","library","suite-l2","suite-l3","suite-l4","suite-l5","cinema","studio"] as const){
  const p=reflectionProxy(key)!;
  if(p.capture!==REFLECTION_CAPTURE_POINTS[key]||p.capture.some((v,i)=>v<=p.min[i]||v>=p.max[i]))throw Error("Invalid proxy or capture "+key);
 }
 box.dispose();
 return {...results,backend:canvas.dataset.renderer,localProbeRestored:true,openProbeUnchanged:true};
}
