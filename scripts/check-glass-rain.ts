import * as THREE from "three";
import {openRoomRenderer} from "../src/rooms/renderer";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {createEstateWeather} from "../src/rooms/mansion/weather";
import {GLAZING} from "../src/rooms/mansion/glazing-profile.ts";
import {rainExposedGlass,rainGlassPane,glassRainWetness} from "../src/rooms/mansion/glass-rain";
import {isMobileScreen} from "../src/video-render";
import {buildMansion} from "../src/rooms/mansion";
import {bakedReflection,whenBakedReflectionsReady} from "../src/rooms/mansion/baked-reflections";

export async function checkGlassRain(){
 const W=640,H=360,canvas=document.createElement("canvas");document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;renderer.setSize(W,H,false);
 const scene=new THREE.Scene(),root=new THREE.Group();scene.add(root);scene.background=new THREE.Color(0x738ca0);
 const mobile=isMobileScreen(navigator),{grazing,...profile}=GLAZING.vision;
 const source=new THREE.MeshPhysicalMaterial({...profile,transparent:true,side:THREE.DoubleSide,forceSinglePass:true,userData:{glazing:"vision",glazingGrazing:grazing,architecturalGlazing:true}});
 source.envMap=bakedReflection("garden");source.envMapIntensity=1;await whenBakedReflectionsReady();
 const exposed=rainExposedGlass(source);
 const pane=new THREE.Mesh(rainGlassPane(1.5,2.1,31),exposed);pane.position.set(-.85,0,0);root.add(pane);
 const interior=new THREE.Mesh(new THREE.PlaneGeometry(1.5,2.1),source);interior.position.set(.85,0,0);root.add(interior);
 const back=new THREE.Mesh(new THREE.PlaneGeometry(5,4), new THREE.MeshBasicMaterial({color:0x78978d}));back.position.z=-.9;root.add(back);
 for(let i=0;i<9;i++){const m=new THREE.Mesh(new THREE.BoxGeometry(.08,3,.05),new THREE.MeshBasicMaterial({color:i%2?0xe0ceb9:0x475f69}));m.position.set(-2+i*.5,0,-.8);root.add(m);}
 const sun=new THREE.DirectionalLight(0xfff6dc,2);sun.position.set(1,3,4);scene.add(sun,new THREE.AmbientLight(0xb9d0e1,1));
 installFixtureLighting(root);
 if(Boolean(pane.material.userData.glassRainShading)===mobile||interior.material.userData.glassRainShading)throw Error("Wet glazing tags were not isolated");
 const camera=new THREE.PerspectiveCamera(48,W/H,.01,30);camera.position.set(0,0,1.75);camera.lookAt(0,0,0);
 const weather=createEstateWeather(scene),gl=renderer.getContext() as WebGL2RenderingContext;
 const channels=(window as unknown as {SyncShared:Record<string,{set(v:{open:boolean}):void}>}).SyncShared;
 function draw(quality:string,now:number){
  weather.draw(camera,quality,true,now);const rain=scene.getObjectByName("Estate rain streaks");if(rain)rain.visible=false;
  renderer.render(scene,camera);
  const pixels=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);return pixels;
 }
 function diff(a:Uint8Array,b:Uint8Array,side:number){
  let sum=0,max=0,changed=0,count=0;
  for(let y=75;y<H-75;y++)for(let x=side<0?105:W/2+40;x<(side<0?W/2-40:W-105);x++)for(let c=0;c<3;c++){
   const i=(y*W+x)*4+c,d=Math.abs(a[i]-b[i]);sum+=d;max=Math.max(max,d);if(d>2)changed++;count++;
  }
  return {mean:sum/count,max,changed};
 }
 const decorated=pane.material;pane.material=interior.material;const original=draw("high",0);pane.material=decorated;
 const dry=draw("high",40);
 channels["tap:weather-rain"].set({open:true});for(let i=0;i<48;i++)weather.step(.25);
 const low=draw("low",80),wet=draw("high",120),amount=glassRainWetness(),ultra=draw("ultra",160),medium=draw("med",200);
 channels["tap:weather-rain"].set({open:false});for(let i=0;i<48;i++)weather.step(.25);
 const restored=draw("high",240);
 const estate=new THREE.Group();buildMansion(estate,()=>{});let wetMeshes=0,indoorMeshes=0;
 estate.traverse(o=>{if(o instanceof THREE.Mesh&&!Array.isArray(o.material)){
  if(o.material.userData.rainGlazing)wetMeshes++;
  else if(o.material.userData.glazing)indoorMeshes++;
 }});
 const result={mobile,dry:diff(original,dry,-1),wet:diff(low,wet,-1),inside:diff(low,wet,1),ultra:diff(wet,ultra,-1),quality:diff(low,medium,-1),restored:diff(dry,restored,-1),amount,wetMeshes,indoorMeshes};
 if(result.dry.mean>.1||(mobile?result.wet.max!==0:result.wet.changed<100)||result.inside.max!==0||result.ultra.max!==0||result.quality.max!==0||result.restored.max!==0||(mobile?wetMeshes!==0:wetMeshes<4)||indoorMeshes<4)
   throw Error("Actual rain glazing regression: "+JSON.stringify(result));
 return result;
}
