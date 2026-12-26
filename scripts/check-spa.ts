import * as THREE from "three";
import {Batch} from "../src/rooms/auditorium/prop";
import {buildKit,finishes,type Block,type Seating} from "../src/rooms/mansion/kit";
import {buildSpa} from "../src/rooms/mansion/spa";
import {SPA as B,SPA_ENTRY as E,SPA_SAUNA,SPA_STEAM,SPA_LIGHTS,spaSteamBudget} from "../src/rooms/mansion/spa-layout.ts";
import {housePower} from "../src/rooms/mansion/power";
import {openRoomRenderer} from "../src/rooms/renderer";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {installLightProbes} from "../src/rooms/mansion/light-probes";
import {bakedReflection,whenBakedReflectionsReady} from "../src/rooms/mansion/baked-reflections";
import {createRoomReflections} from "../src/rooms/mansion/reflections";
import {isMobileScreen} from "../src/video-render";

export async function checkSpa(){
 const root=new THREE.Group(),batch=new Batch(),blocks:Block[]=[],seats:Seating[]=[],scene=new THREE.Scene();scene.add(root);
 const controls=new Map<string,{action:()=>void;available:(p:THREE.Vector3)=>boolean}>();
 const kit=buildKit(batch,finishes(),blocks);
 const step=buildSpa(root,kit,(_size,_p,label,_range,available,action)=>controls.set(label.startsWith("Rest in")?label+" "+controls.size:label,{action,available}),s=>seats.push(s));
 batch.flush(root,"Spa check");
 const mobile=isMobileScreen(navigator),budget=spaSteamBudget(mobile),p=new THREE.Vector3(B.x,1.6,B.z);
 const blocked=(x:number,z:number)=>blocks.some(b=>x>b.x1-.25&&x<b.x2+.25&&z>b.z1-.25&&z<b.z2+.25&&b.bottom<.34&&b.top>.06&&!b.open?.());
 // All interactions with the same seat category are independently registered.
 for(const d of [{x:E.x,z:E.z,label:"Spa entrance"},{x:SPA_SAUNA.doorX,z:52.05,label:"Sauna door"},{x:SPA_STEAM.doorX,z:52.05,label:"Steam room door"}]){
   const q=new THREE.Vector3(d.x,1.6,d.z);
   if(!blocked(q.x,q.z))throw Error(d.label+" missing closed collision");
   controls.get(d.label)!.action();for(let i=0;i<80;i++)step(q,.05);
   if(blocked(q.x,q.z))throw Error(d.label+" never released its doorway");
 }
 for(const [label,control] of controls)if(label.startsWith("Rest in"))control.action();
 if(seats.length!==10||seats.some(s=>blocked(s.out.x,s.out.z)))throw Error("Spa seat exit blocked "+JSON.stringify(seats.filter(s=>blocked(s.out.x,s.out.z))));
 const channels=(window as unknown as {SyncShared:Record<string,{get():{open:boolean};set(v:{open:boolean}):void}>}).SyncShared;
 housePower.set("master",true);housePower.set("spa",true);
 const steamPosition=new THREE.Vector3(SPA_STEAM.x,1.65,SPA_STEAM.z);
 channels["tap:spa-steam"].set({open:true});
 for(let i=0;i<10;i++)step(steamPosition,.08);
 const puffs:THREE.Object3D[]=[];
 root.traverse(o=>{if(o.name.startsWith("Spa localized steam "))puffs.push(o);});
 if(puffs.length!==budget.count||!puffs.every(o=>o.visible))throw Error("Incorrect localized steam budget");
 const outside=new THREE.Vector3(B.x,1.65,55.4);
 step(outside,.08);if(puffs.some(o=>o.visible))throw Error("Steam renders outside its own room");
 step(steamPosition,.08);housePower.set("spa",false);step(steamPosition,.08);
 if(puffs.some(o=>o.visible)||!channels["tap:spa-steam"].get().open)throw Error("Power must extinguish steam without resetting requested state");
 housePower.set("spa",true);channels["tap:spa-steam"].set({open:false});step(p,.08);
 // Verify actual generated reflection row used after the room bake.
 const files=import.meta.glob("../src/assets/mansion-reflections-spa-compact.png");
 if(!Object.keys(files).length)throw Error("Spa must ship its own baked compact row");
 bakedReflection("spa");await whenBakedReflectionsReady();
 const map=bakedReflection("spa");
 if(map.userData.reflectionResolution!==128)throw Error("Local spa capture did not decode");
 let fixtures=0,vertices=0,meshes=0;
 root.traverse(o=>{
   if(o.userData.spa&&o.userData.bakeLayer==="fixed")fixtures++;
   if((o as THREE.Mesh).isMesh){meshes++;vertices+=(o as THREE.Mesh).geometry.attributes.position?.count??0;}
 });
 if(fixtures!==SPA_LIGHTS.length)throw Error("Spa lights must be baked fixture emitters only");
 scene.background=new THREE.Color(0xa5c3d9);
 const sun=new THREE.DirectionalLight(0xffeed8,2.3),ambient=new THREE.HemisphereLight(0xddeafa,0x756149,1.85);
 sun.position.set(-4,12,-6);scene.add(sun,ambient);
 const canvas=document.createElement("canvas");document.body.append(canvas);
 const W=640,H=400,{output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;
 renderer.setSize(W,H,false);
 installFixtureLighting(root);await installLightProbes(scene,[root]);
 const controller=createRoomReflections(root,new THREE.Group(),new THREE.Group());
 controller.setMode("baked");controller.update(1.68,B.x,B.z,"spa");await whenBakedReflectionsReady();
 controller.update(1.68,B.x,B.z,"spa");
 let local=0;
 root.traverse(o=>{if((o as THREE.Mesh).isMesh){
    const m=(o as THREE.Mesh).material;if(!Array.isArray(m)&&(m as THREE.MeshStandardMaterial).envMap===map)local++;
 }});
 if(local===0)throw Error("Native glazing and metal finishes never selected spa cube");
 const camera=new THREE.PerspectiveCamera(70,W/H,.03,65);
 camera.position.set(B.x+.16,1.68,56.5);camera.lookAt(B.x-.15,1.45,51.8);
 const gl=renderer.getContext() as WebGL2RenderingContext;
 function render(){renderer.render(scene,camera);const data=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data);return data;}
 render();const image=canvas.toDataURL("image/png");
 sun.intensity=ambient.intensity=0;
 const on=render();housePower.set("spa",false);const off=render();housePower.set("spa",true);const back=render();
 let changed=0,restored=0,peak=0;
 for(let i=0;i<on.length;i+=4)for(let c=0;c<3;c++){
   const d=Math.abs(on[i+c]-off[i+c]);if(d>3)changed++;peak=Math.max(peak,d);restored=Math.max(restored,Math.abs(on[i+c]-back[i+c]));
 }
 if(changed<250||peak<8||restored>1)throw Error("Spa baked lighting or independent supply regression "+JSON.stringify({changed,peak,restored}));
 return {mobile,fixtures,vertices,meshes,controls:controls.size,seats:seats.length,local,puffs:budget.count,changed,peak,restored,image};
}
