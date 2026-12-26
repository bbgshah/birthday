import * as THREE from "three";
import {Batch} from "../src/rooms/auditorium/prop";
import {buildKit,finishes,type Block} from "../src/rooms/mansion/kit";
import {buildGrounds} from "../src/rooms/mansion/grounds";
import {CAMPUS_GROUNDS,CAMPUS_GATE,CAMPUS_CANOPY_POSTS,CAMPUS_CANOPY_LIGHTS,withinEstateCampus} from "../src/rooms/mansion/campus-layout.ts";
import {GROUNDS,within} from "../src/rooms/mansion/layout";
import {createCollisionGrid} from "../src/rooms/collision-grid.ts";
import {housePower} from "../src/rooms/mansion/power";
import {openRoomRenderer} from "../src/rooms/renderer";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {installLightProbes} from "../src/rooms/mansion/light-probes";
import {bakedReflection,whenBakedReflectionsReady} from "../src/rooms/mansion/baked-reflections";
import {createRoomReflections} from "../src/rooms/mansion/reflections";
import {isMobileScreen} from "../src/video-render";

export async function checkCampus(){
 const root=new THREE.Group(),batch=new Batch(),blocks:Block[]=[],scene=new THREE.Scene();scene.add(root);
 const controls=new Map<string,()=>void>(),kit=buildKit(batch,finishes(),blocks);
 buildGrounds(kit,root,(_size,_p,label,_range,_allowed,action)=>controls.set(label,action));
 batch.flush(root,"Original garden and fence",18);
 const mobile=isMobileScreen(navigator),collision=createCollisionGrid(blocks),margin=.28;
 const walk=(x:number,z:number)=>withinEstateCampus(GROUNDS,x,z,margin)&&!collision.candidates(x,z,margin)
   .some(b=>within(b,x,z,-margin)&&.34>=b.bottom&&.06<b.top&&!b.open?.());
 for(let z=40;z<77;z+=.08)if(!walk(CAMPUS_GATE.x,z))throw Error("Actual garden-to-campus route blocked at "+z);
 for(const x of [-7,5,30,45])if(walk(x,CAMPUS_GATE.z))throw Error("Old south fence is passable outside the gate "+x);
 for(const p of CAMPUS_CANOPY_POSTS)if(walk(p.x,p.z))throw Error("Missing canopy structural collision");
 if(walk(18,CAMPUS_GROUNDS.z2)||walk(CAMPUS_GROUNDS.x2,62))throw Error("Campus outer boundary escaped");
 const campus=root.getObjectByName("South leisure campus")!;
 let fixtures=0,vertices=0,meshes=0;
 campus.traverse(o=>{
   if(o.userData.campus&&o.userData.bakeLayer==="fixed")fixtures++;
   if((o as THREE.Mesh).isMesh){meshes++;vertices+=(o as THREE.Mesh).geometry.attributes.position?.count??0;}
 });
 if(fixtures!==CAMPUS_CANOPY_LIGHTS.length)throw Error("Campus aperture/fixture mismatch");
 const action=controls.get("South campus lights");if(!action)throw Error("Missing native campus supply switch");
 housePower.set("master",true);housePower.set("campus",true);action();if(housePower.on("campus"))throw Error("Campus physical switch didn't trip breaker");
 action();if(!housePower.on("campus"))throw Error("Campus physical switch didn't restore breaker");

 const files=import.meta.glob("../src/assets/mansion-reflections-campus-compact.png");
 if(!Object.keys(files).length)throw Error("Campus compact reflection must ship after bake");
 bakedReflection("campus");await whenBakedReflectionsReady();
 if(bakedReflection("campus").userData.reflectionResolution!==128)throw Error("Local campus reflection failed to decode");
 scene.background=new THREE.Color(0xa4bfd3);
 const sun=new THREE.DirectionalLight(0xffe9cb,2.25),ambient=new THREE.HemisphereLight(0xe9f3ff,0x9b8963,1.8);
 sun.position.set(4,12,39);scene.add(sun,ambient);
 const canvas=document.createElement("canvas");document.body.append(canvas);
 const W=640,H=400,{output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;
 renderer.setSize(W,H,false);
 installFixtureLighting(root);await installLightProbes(scene,[root]);
 const ctl=createRoomReflections(root,new THREE.Group(),new THREE.Group());
 ctl.setMode("baked");ctl.update(1.7,18,52,"campus");await whenBakedReflectionsReady();ctl.update(1.7,18,52,"campus");
 const camera=new THREE.PerspectiveCamera(66,W/H,.04,100);
 camera.position.set(18,1.70,44.7);camera.lookAt(18,1.98,65);
 const gl=renderer.getContext() as WebGL2RenderingContext;
 function render(){renderer.render(scene,camera);const data=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,data);return data;}
 render();const image=canvas.toDataURL("image/png");
 sun.intensity=ambient.intensity=0;
 const on=render();housePower.set("campus",false);const off=render();housePower.set("campus",true);const restore=render();
 let changed=0,peak=0,restored=0;
 for(let i=0;i<on.length;i+=4)for(let c=0;c<3;c++){
  const d=Math.abs(on[i+c]-off[i+c]);if(d>3)changed++;peak=Math.max(peak,d);restored=Math.max(restored,Math.abs(on[i+c]-restore[i+c]));
 }
 if(changed<300||peak<8||restored>1)throw Error("Campus baked lights/independent supply regressed "+JSON.stringify({changed,peak,restored}));
 return {mobile,fixtures,vertices,meshes,actualBlockedOutsideGate:true,actualWalkablePromenade:true,changed,peak,restored,image};
}
