import * as THREE from "three";
import {Batch} from "../src/rooms/auditorium/prop";
import {buildKit,finishes,type Block,type Seating} from "../src/rooms/mansion/kit";
import {buildKoiGarden} from "../src/rooms/mansion/koi-garden";
import {KOI,KOI_PONDS,KOI_ENTRY,KOI_CONTROL} from "../src/rooms/mansion/koi-layout.ts";
import {housePower} from "../src/rooms/mansion/power";
import {openRoomRenderer} from "../src/rooms/renderer";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {bakedReflection,whenBakedReflectionsReady} from "../src/rooms/mansion/baked-reflections";
import {isMobileScreen} from "../src/video-render";

export async function checkKoiGarden(){
 const root=new THREE.Group(),batch=new Batch(),blocks:Block[]=[],seats:Seating[]=[],scene=new THREE.Scene();scene.add(root);
 const controls=new Map<string,{action:()=>void;available:(p:THREE.Vector3)=>boolean}>();
 const kit=buildKit(batch,finishes(),blocks);
 const step=buildKoiGarden(root,kit,(_size,_point,label,_range,available,action)=>controls.set(label,{action,available}),s=>seats.push(s));
 batch.flush(root,"Koi garden architecture",14);
 const mobile=isMobileScreen(navigator);
 const p=new THREE.Vector3(KOI_CONTROL.x+1,1.6,KOI_CONTROL.z),entry=new THREE.Vector3(KOI_ENTRY.x,1.6,KOI_ENTRY.z);
 const blocked=(x:number,z:number)=>blocks.some(b=>x>b.x1-.25&&x<b.x2+.25&&z>b.z1-.25&&z<b.z2+.25&&b.bottom<.34&&b.top>.06);
 if(blocked(entry.x,entry.z)||blocked(KOI.x,KOI.z)||KOI_PONDS.some(p=>!blocked(p.x,p.z)))throw Error("Pond collisions or walkable aisle regressed");
 for(const [label,control] of controls)if(label.startsWith("Sit")){control.action();}
 if(seats.length!==4||seats.some(s=>blocked(s.out.x,s.out.z)))throw Error("Missing or blocked native seat exit");
 const power=housePower,channels=(window as unknown as {SyncShared:Record<string,{get():{open:boolean};set(v:{open:boolean}):void}>}).SyncShared;
 const fish=root.getObjectByName("Koi shoals")!,jet=root.getObjectByName("Koi garden circulation jets")!,pellets=root.getObjectByName("Koi floating feed")!;
 const bodies=fish.children.filter(o=>o.name==="Koi bodies") as THREE.InstancedMesh[];
 const tails=fish.children.filter(o=>o.name==="Koi tails") as THREE.InstancedMesh[];
 const count=bodies.reduce((n,m)=>n+m.count,0);
 if(count!==(mobile?12:18)||tails.reduce((n,m)=>n+m.count,0)!==count)throw Error("Wrong fish budget");
 const before=bodies[0].instanceMatrix.array.slice();
 step(p,.05);step(p,.05);
 if(before.every((v,i)=>bodies[0].instanceMatrix.array[i]===v)||!jet.visible||pellets.visible)throw Error("Fish motion or pump default wrong");
 controls.get("Koi circulation pump")!.action();step(p,.05);
 if(jet.visible||channels["tap:koi-pump"].get().open)throw Error("Local pump toggle failed");
 channels["tap:koi-pump"].set({open:true});channels["tap:koi-feeder"].set({open:true});
 for(let i=0;i<80;i++)step(p,.05);
 if(!jet.visible||!pellets.visible)throw Error("Remote pump and feed state not rendered");
 const moved=bodies[0].instanceMatrix.array.slice();
 power.set("koi",false);step(p,.05);
 if(jet.visible||pellets.visible||!fish.visible||moved.every((v,i)=>bodies[0].instanceMatrix.array[i]===v))throw Error("Koi power should pause equipment, not life");
 power.set("koi",true);step(p,.05);
 if(!jet.visible||!pellets.visible)throw Error("Garden equipment did not resume");
 channels["tap:koi-feeder"].set({open:false});for(let i=0;i<80;i++)step(p,.05);
 // Actual PBR render through the transparent water, not a mock surface.
 scene.background=new THREE.Color(0x92bad4);const sun=new THREE.DirectionalLight(0xfff1d8,2.0);sun.position.set(-12,15,-2);
 scene.add(sun,new THREE.HemisphereLight(0xd6e6f7,0x7d7560,1.9));
 const canvas=document.createElement("canvas");document.body.append(canvas);
 const W=640,H=400,{output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;renderer.setSize(W,H,false);
 bakedReflection("garden");await whenBakedReflectionsReady();installFixtureLighting(root);
 const camera=new THREE.PerspectiveCamera(58,W/H,.02,80);
 camera.position.set(-18.35,2.05,-9.8);camera.lookAt(KOI_PONDS[0].x,.34,KOI_PONDS[0].z);
 const gl=renderer.getContext() as WebGL2RenderingContext;
 function render(){renderer.render(scene,camera);const data=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data);return data;}
 const visible=render();const image=canvas.toDataURL("image/png");fish.visible=false;const empty=render();fish.visible=true;const restored=render();
 let changed=0,peak=0,restoredMax=0;
 for(let i=0;i<visible.length;i+=4)for(let j=0;j<3;j++){
  const d=Math.abs(visible[i+j]-empty[i+j]);if(d>3)changed++;peak=Math.max(peak,d);restoredMax=Math.max(restoredMax,Math.abs(visible[i+j]-restored[i+j]));
 }
 if(changed<100||restoredMax!==0)throw Error("Koi invisible through pond or render unstable: "+JSON.stringify({changed,peak,restoredMax}));
 return {mobile,count,seats:seats.length,controls:controls.size,bodyDraws:bodies.length,tailDraws:tails.length,changed,peak,restoredMax,image};
}
