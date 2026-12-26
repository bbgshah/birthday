import * as THREE from "three";
import type {MeshStandardNodeMaterial} from "three/webgpu";
import {openRoomRenderer} from "../src/rooms/renderer";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {createEstateWeather} from "../src/rooms/mansion/weather";
import {bakedReflection,whenBakedReflectionsReady} from "../src/rooms/mansion/baked-reflections";

export async function checkPuddleShading(){
 const W=520,H=340,canvas=document.createElement("canvas");document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;renderer.setSize(W,H,false);
 bakedReflection("garden");await whenBakedReflectionsReady();
 const scene=new THREE.Scene(),root=new THREE.Group();scene.add(root);scene.background=new THREE.Color(0x546675);
 const c=document.createElement("canvas");c.width=c.height=128;const ctx=c.getContext("2d")!;
 ctx.fillStyle="#9d9384";ctx.fillRect(0,0,128,128);let seed=123;
 for(let i=0;i<4000;i++){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;const x=(seed>>>8)%128;
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;const y=(seed>>>8)%128;
  ctx.fillStyle=i%2?"#322b2540":"#e4dfce40";ctx.fillRect(x,y,2,1.5);
 }
 const grain=new THREE.CanvasTexture(c);grain.wrapS=grain.wrapT=THREE.RepeatWrapping;grain.repeat.set(12,10);
 const source=new THREE.MeshStandardMaterial({color:0xa19a8b,map:grain,bumpMap:grain,bumpScale:.016,roughness:.88,envMap:bakedReflection("garden"),envMapIntensity:1.1,userData:{weatherSurface:"aggregate"}});
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(13,12),source);floor.rotation.x=-Math.PI/2;floor.position.set(18,0,30);root.add(floor);
 const wall=new THREE.Mesh(new THREE.PlaneGeometry(13,3.5),source);wall.position.set(18,1.75,24);root.add(wall);
 const indoor=new THREE.Mesh(new THREE.PlaneGeometry(3,4),source.clone());indoor.material.userData={};indoor.rotation.x=-Math.PI/2;indoor.position.set(26,0,30);root.add(indoor);
 const sun=new THREE.DirectionalLight(0xfff5e5,1.1);sun.position.set(24,14,25);scene.add(sun,new THREE.AmbientLight(0xc4d3e6,.8));installFixtureLighting(root);
 const material=floor.material as unknown as MeshStandardNodeMaterial,inside=indoor.material as unknown as MeshStandardNodeMaterial;
 if(!material.userData.puddleShading||inside.userData.puddleShading)throw Error("Exterior-only pooling tags changed");
 const camera=new THREE.PerspectiveCamera(65,W/H,.01,80);camera.position.set(18,1.85,35.2);camera.lookAt(18,0,28.2);
 const gl=renderer.getContext() as WebGL2RenderingContext,weather=createEstateWeather(scene);
 const hideRain=()=>{const rain=scene.getObjectByName("Estate rain streaks");if(rain)rain.visible=false;};
 function draw(quality:string,now:number){
  weather.draw(camera,quality,true,now);hideRain();renderer.render(scene,camera);
  const pixels=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);return pixels;
 }
 function diff(a:Uint8Array,b:Uint8Array,wallOnly=false){
  let sum=0,count=0;
  for(let y=wallOnly?Math.floor(H*.66):0;y<(wallOnly?Math.floor(H*.82):H);y++)for(let x=wallOnly?Math.floor(W*.27):0;x<(wallOnly?Math.floor(W*.73):W);x++){
   const i=4*(x+y*W);for(let c=0;c<3;c++){sum+=Math.abs(a[i+c]-b[i+c]);count++;}
  }
  return sum/count;
 }
 const color=material.colorNode,rough=material.roughnessNode,normal=material.normalNode;
 material.colorNode=material.roughnessNode=material.normalNode=null;material.needsUpdate=true;
 const original=draw("high",0);
 material.colorNode=color;material.roughnessNode=rough;material.normalNode=normal;material.needsUpdate=true;
 const dry=draw("high",40);
 const channels=(window as unknown as {SyncShared:Record<string,{set(v:{open:boolean}):void}>}).SyncShared;
 channels["tap:weather-rain"].set({open:true});
 for(let i=0;i<48;i++)weather.step(.25);
 const baseWet=draw("low",80),pooled=draw("high",120),ultra=draw("ultra",160),baseRestored=draw("med",200);
 channels["tap:weather-rain"].set({open:false});
 for(let i=0;i<48;i++)weather.step(.25);
 const restored=draw("high",240);
 const results={dryOriginal:diff(original,dry),pool:diff(baseWet,pooled),vertical:diff(baseWet,pooled,true),ultra:diff(pooled,ultra),qualityRestore:diff(baseWet,baseRestored),dryRestore:diff(dry,restored),insideRoughness:inside.roughness};
 if(results.dryOriginal>.1||results.pool<.2||results.vertical>.1||results.ultra>.1||results.qualityRestore>.1||results.dryRestore>.1||inside.roughness!==.88)
  throw Error("Actual pooled weather regression: "+JSON.stringify(results));
 return {...results,backend:canvas.dataset.renderer};
}
