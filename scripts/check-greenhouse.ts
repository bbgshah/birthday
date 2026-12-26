import * as THREE from "three";
import {Batch} from "../src/rooms/auditorium/prop";
import {buildKit,finishes,type Block,type Seating} from "../src/rooms/mansion/kit";
import {buildGreenhouse} from "../src/rooms/mansion/greenhouse";
import {GREENHOUSE as B,GREENHOUSE_ENTRY as E,GREENHOUSE_BEDS,GREENHOUSE_LIGHTS,greenhousePlantBudget} from "../src/rooms/mansion/greenhouse-layout.ts";
import {housePower} from "../src/rooms/mansion/power";
import {openRoomRenderer} from "../src/rooms/renderer";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {installLightProbes} from "../src/rooms/mansion/light-probes";
import {bakedReflection,whenBakedReflectionsReady} from "../src/rooms/mansion/baked-reflections";
import {createRoomReflections} from "../src/rooms/mansion/reflections";
import {isMobileScreen} from "../src/video-render";

export async function checkGreenhouse(){
 const root=new THREE.Group(),batch=new Batch(),blocks:Block[]=[],seats:Seating[]=[],scene=new THREE.Scene();scene.add(root);
 const controls=new Map<string,{action:()=>void;available:(p:THREE.Vector3)=>boolean}>();
 const kit=buildKit(batch,finishes(),blocks);
 const step=buildGreenhouse(root,kit,(_size,_p,label,_range,available,action)=>controls.set(label,{action,available}),s=>seats.push(s));
 batch.flush(root,"Greenhouse check");
 const mobile=isMobileScreen(navigator),budget=greenhousePlantBudget(mobile),p=new THREE.Vector3(B.x,1.6,B.z);
 const blocked=(x:number,z:number)=>blocks.some(b=>x>b.x1-.25&&x<b.x2+.25&&z>b.z1-.25&&z<b.z2+.25&&b.bottom<.34&&b.top>.06&&!b.open?.());
 const doorway=new THREE.Vector3(E.x,1.6,E.z);
 if(!blocked(doorway.x,doorway.z)||blocked(B.x,B.z)||GREENHOUSE_BEDS.some(b=>!blocked(b.x,b.z)))throw Error("Greenhouse collision/opening bounds regressed");
 const entrance=controls.get("Botanical greenhouse entrance")!;entrance.action();
 for(let i=0;i<70;i++)step(doorway,.05);
 if(blocked(doorway.x,doorway.z))throw Error("Native greenhouse entrance did not release its collision");
 for(const [label,control] of controls)if(label.startsWith("Observe plants"))control.action();
 if(seats.length!==2||seats.some(s=>blocked(s.out.x,s.out.z)))throw Error("Invalid greenhouse seats or blocked exits");
 const channels=(window as unknown as {SyncShared:Record<string,{get():{open:boolean};set(v:{open:boolean}):void}>}).SyncShared;
 housePower.set("master",true);housePower.set("greenhouse",true);
 const vents=root.children[0].children.filter(o=>o.name.startsWith("Hinged green roof vent"));
 if(vents.length!==2)throw Error("Missing real vent leaves");
 channels["tap:greenhouse-ventilation"].set({open:false});for(let i=0;i<80;i++)step(p,.05);
 const shut=vents.map(v=>v.rotation.x);
 channels["tap:greenhouse-ventilation"].set({open:true});for(let i=0;i<80;i++)step(p,.05);
 if(!vents.every((v,i)=>v.rotation.x<shut[i]-.35))throw Error("Shared roof ventilation motion failed");
 controls.get("Greenhouse irrigation")!.action();
 for(let i=0;i<3;i++)step(p,.06);
 const irrig=root.getObjectByName("Greenhouse irrigation droplets") as THREE.InstancedMesh;
 if(!irrig?.visible||irrig.count!==budget.drops||!channels["tap:greenhouse-irrigation"].get().open)throw Error("Shared irrigation mesh budget/state incorrect");
 housePower.set("greenhouse",false);for(let i=0;i<80;i++)step(p,.05);
 if(irrig.visible||!vents.every((v,i)=>Math.abs(v.rotation.x-shut[i])<.02))throw Error("Power cut must stop irrigation and close vents");
 housePower.set("greenhouse",true);channels["tap:greenhouse-irrigation"].set({open:false});step(p,.06);
 if(irrig.visible)throw Error("Requested off irrigation state ignored");

 // Verify actual generated reflection row used after the room bake.
 const files=import.meta.glob("../src/assets/mansion-reflections-greenhouse-compact.png");
 if(!Object.keys(files).length)throw Error("Greenhouse must ship its own baked compact row");
 bakedReflection("greenhouse");await whenBakedReflectionsReady();
 const map=bakedReflection("greenhouse");
 if(map.userData.reflectionResolution!==128)throw Error("Local greenhouse capture did not decode");
 let fixtures=0,vertices=0,meshes=0;
 root.traverse(o=>{
   if(o.userData.greenhouse&&o.userData.bakeLayer==="fixed")fixtures++;
   if((o as THREE.Mesh).isMesh){meshes++;vertices+=(o as THREE.Mesh).geometry.attributes.position?.count??0;}
 });
 if(fixtures!==GREENHOUSE_LIGHTS.length)throw Error("Grow lights must be baked fixture emitters only");
 scene.background=new THREE.Color(0xa5c3d9);
 const sun=new THREE.DirectionalLight(0xffeed8,2.3),ambient=new THREE.HemisphereLight(0xddeafa,0x756149,1.85);
 sun.position.set(-4,12,-6);scene.add(sun,ambient);
 const canvas=document.createElement("canvas");document.body.append(canvas);
 const W=640,H=400,{output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;
 renderer.setSize(W,H,false);
 installFixtureLighting(root);await installLightProbes(scene,[root]);
 const controller=createRoomReflections(root,new THREE.Group(),new THREE.Group());
 controller.setMode("baked");controller.update(1.68,B.x,B.z,"greenhouse");await whenBakedReflectionsReady();
 controller.update(1.68,B.x,B.z,"greenhouse");
 let local=0;
 root.traverse(o=>{if((o as THREE.Mesh).isMesh){
    const m=(o as THREE.Mesh).material;if(!Array.isArray(m)&&(m as THREE.MeshStandardMaterial).envMap===map)local++;
 }});
 if(local===0)throw Error("Native glazing and metal finishes never selected greenhouse cube");
 const camera=new THREE.PerspectiveCamera(70,W/H,.03,65);
 camera.position.set(B.x+.16,1.68,B.z2-.35);camera.lookAt(B.x-.15,1.45,B.z-2.7);
 const gl=renderer.getContext() as WebGL2RenderingContext;
 function render(){renderer.render(scene,camera);const data=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data);return data;}
 render();const image=canvas.toDataURL("image/png");
 sun.intensity=ambient.intensity=0;
 const on=render();housePower.set("greenhouse",false);const off=render();housePower.set("greenhouse",true);const back=render();
 let changed=0,restored=0,peak=0;
 for(let i=0;i<on.length;i+=4)for(let c=0;c<3;c++){
   const d=Math.abs(on[i+c]-off[i+c]);if(d>3)changed++;peak=Math.max(peak,d);restored=Math.max(restored,Math.abs(on[i+c]-back[i+c]));
 }
 if(changed<250||peak<8||restored>1)throw Error("Greenhouse baked lighting or independent supply regression "+JSON.stringify({changed,peak,restored}));
 return {mobile,fixtures,vertices,meshes,controls:controls.size,seats:seats.length,local,drops:budget.drops,changed,peak,restored,image};
}
