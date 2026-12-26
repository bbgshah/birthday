import * as THREE from "three";
import {buildElevator} from "../src/rooms/mansion/elevator";
import {LIFT_CABIN_CAPTURE,liftLeafPlacement} from "../src/rooms/mansion/lift-reflection-model.ts";
import {finishes} from "../src/rooms/mansion/kit";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {createRoomReflections} from "../src/rooms/mansion/reflections";
import {whenBakedReflectionsReady} from "../src/rooms/mansion/baked-reflections";
import {buildAuditorium} from "../src/rooms/auditorium";
import {UPPER} from "../src/rooms/mansion/layout";
import {openRoomRenderer} from "../src/rooms/renderer";
import {REFLECTION_CAPTURE_POINTS} from "../src/rooms/mansion/reflection-capture-layout";
import {BoxReflectionNode} from "../src/rooms/mansion/box-reflection";
import {isMobileScreen} from "../src/video-render";
import type {MeshStandardNodeMaterial} from "three/webgpu";

export async function checkRoutingReflection(){
 const estate=new THREE.Group(),cinema=new THREE.Group(),lift=new THREE.Group(),studio=new THREE.Group(),electrical=new THREE.Group(),cabin=new THREE.Group();
 studio.userData.studioCapture=true;electrical.userData.electricalCapture=true;cinema.add(studio,electrical);
 cabin.userData.liftCabinCapture=true;cabin.userData.liftFrontFraction=1;cabin.userData.liftRearFraction=0;lift.add(cabin);
 const m=finishes(), geometry=new THREE.PlaneGeometry(2,2);
 const mesh=(group:THREE.Group)=>{const pane=new THREE.Mesh(geometry,m.visionGlass);group.add(pane);return pane;};
 const a=mesh(estate),b=mesh(cinema),c=mesh(studio),d=mesh(lift),e=mesh(electrical),f=mesh(cabin),b2=mesh(cinema);
 installFixtureLighting(estate,cinema,lift);
 const probe=(pane:THREE.Mesh)=>((pane.material as THREE.MeshStandardMaterial).envMap?.userData.probe??null);
 const values=()=>[a,b,c,d,e,f].map(probe);
 let controller=createRoomReflections(estate,cinema,lift);controller.setMode("baked");
 const equal=(actual:unknown,expected:unknown)=>{if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error(JSON.stringify({actual,expected}));};
 equal(values(),["estate","cinema","studio","estate","electrical","estate"]);
 if(new Set([a,b,c,d,e,f].map(p=>p.material)).size!==6||b.material!==b2.material)throw Error("Incorrect material ownership");
 controller.update(-5,0,0,"elevator");equal(values(),["estate","cinema","studio","cinema","electrical","cinema"]);
 controller.update(-5,0,0,"auditorium");equal(values(),["estate","cinema","studio","cinema","electrical","cinema"]);
 await whenBakedReflectionsReady();
 const resolution=[a,b,c,e].map(p=>(p.material as THREE.MeshStandardMaterial).envMap?.userData.reflectionResolution);
 if(resolution.some(r=>r<128))throw Error("Capture did not load: "+resolution);
 controller.update(UPPER+1.6,0,0,"elevator");await whenBakedReflectionsReady();controller.update(UPPER+1.6,0,0,"elevator");equal(values(),["upper","cinema","studio","upper","electrical","upper"]);
 controller.update(1.6,0,0,"elevator");equal(values(),["estate","cinema","studio","estate","electrical","estate"]);
 const ep=REFLECTION_CAPTURE_POINTS.electrical;controller.update(ep[1],ep[0],ep[2],"auditorium");equal(values(),["estate","cinema","studio","cinema","electrical","cinema"]);
 // Native car-local coordinates move with its physical group, not eye Y.
 cabin.userData.liftFrontFraction=0;cabin.position.y=-7;
 controller.update(-5.4,18,-4.325,"elevator");await whenBakedReflectionsReady();controller.update(-5.4,18,-4.325,"elevator");
 equal(values(),["estate","cinema","studio","cinema","electrical","lift-cabin"]);
 const cabNode=(f.material as unknown as MeshStandardNodeMaterial).envNode;
 if(!(cabNode instanceof BoxReflectionNode)||Math.abs(cabNode.capture.value.y-(LIFT_CABIN_CAPTURE[1]-7))>1e-6)throw Error("Cabin capture did not follow actual car");
 cabin.position.y=-3;controller.update(-5.4,18,-4.325,"elevator");
 if(Math.abs(cabNode.capture.value.y-(LIFT_CABIN_CAPTURE[1]-3))>1e-6)throw Error("Cabin parallax was tied to eye height");
 cabin.userData.liftFrontFraction=.4;controller.update(-5.4,18,-4.325,"elevator");
 if(probe(f)!=="cinema"||cabNode.influence.value!==0)throw Error("Open car retained closed cabin capture");
 cabin.userData.liftFrontFraction=0;controller.update(-5.4,18,-4.325,"auditorium");
 if(probe(f)!=="cinema"||cabNode.influence.value!==0)throw Error("External viewer received cabin-local cube");
 cabin.position.y=0;cabin.userData.liftFrontFraction=1;
 const canvas=document.createElement("canvas");document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;
 renderer.setSize(128,128,false);
 const scene=new THREE.Scene();scene.add(estate,cinema,lift);scene.background=new THREE.Color(0x171717);
 const camera=new THREE.PerspectiveCamera(60,1,.01,20);camera.position.z=3;
 const gl=renderer.getContext() as WebGL2RenderingContext;
 function draw(pane:THREE.Mesh){for(const p of [a,b,c,d,e,f,b2])p.visible=p===pane;renderer.render(scene,camera);const p=new Uint8Array(128*128*4);gl.readPixels(0,0,128,128,gl.RGBA,gl.UNSIGNED_BYTE,p);return p;}
 const pixels=[a,b,c,e].map(draw);
 function difference(x:Uint8Array,y:Uint8Array){let total=0;for(let i=0;i<x.length;i+=4)for(let k=0;k<3;k++)total+=Math.abs(x[i+k]-y[i+k]);return total/(128*128*3);}
 const differences=[difference(pixels[0],pixels[1]),difference(pixels[1],pixels[2]),difference(pixels[1],pixels[3]),difference(pixels[2],pixels[3])];if(differences.some(v=>v<.1))throw Error("Rendered regional reflections match: "+differences);
 // Render the actual closed-cabin cubemap and then the open-car landing
 // cube at the exact same world-space pose. It must be more than a tag.
 cabin.position.y=-7;f.position.set(18,1.55,-4.325);
 camera.position.set(18,-5.45,-3.23);camera.lookAt(18,-5.45,-4.325);
 cabin.userData.liftFrontFraction=0;
 controller.update(-5.45,18,-4.325,"elevator");
 const sealedPixels=draw(f);
 cabin.userData.liftFrontFraction=1;
 controller.update(-5.45,18,-4.325,"elevator");
 const landingPixels=draw(f),cabinDifference=difference(sealedPixels,landingPixels);
 if(cabinDifference<.1)throw Error("Closed-cabin image matches open landing: "+cabinDifference);
 cabin.position.y=0;f.position.set(0,0,0);camera.position.set(0,0,3);camera.lookAt(0,0,0);
 controller.update(-5,18,-4.325,"auditorium");

 controller.setMode("high");
 const nodes=[b,c,e].map(p=>(p.material as unknown as MeshStandardNodeMaterial).envNode);
 const studioNode=nodes[1],electricalNode=nodes[2];
 if(!(studioNode instanceof BoxReflectionNode)||!(electricalNode instanceof BoxReflectionNode)||studioNode===electricalNode||studioNode.value.userData.probe!=="studio"||electricalNode.value.userData.probe!=="electrical")throw Error("Control-room projections not independent");
 if(isMobileScreen(navigator)){if(nodes[0]!==null)throw Error("Compact hall projection unexpectedly enabled");}
 else if(!(nodes[0] instanceof BoxReflectionNode)||nodes[0].value.userData.probe!=="cinema")throw Error("Hall has no independent high projection");
 controller.setMode("off");equal(values(),[null,null,null,null,null,null]);
 controller.dispose();controller=createRoomReflections(estate,cinema,lift);controller.setMode("baked");equal(values(),["estate","cinema","studio","estate","electrical","estate"]);
 const root=new THREE.Group();const hall=buildAuditorium(root,{interact(){},serviceInteract(){},inRoom:()=>true},m.stone,m.visionGlass);hall.populate();
 const estate2=new THREE.Group();mesh(estate2);installFixtureLighting(estate2,root);
 const native=createRoomReflections(estate2,root,new THREE.Group());native.setMode("baked");
 const nativeGlass:Record<string,number>={};root.traverse(o=>{const p=o as THREE.Mesh;if(!p.isMesh||Array.isArray(p.material)||!p.material.userData.architecturalGlazing)return;const k=String(probe(p));nativeGlass[k]=(nativeGlass[k]??0)+1;});
 if(!(nativeGlass.cinema>0&&nativeGlass.studio>0&&nativeGlass.electrical>0)||Object.keys(nativeGlass).some(p=>!["cinema","studio","electrical"].includes(p)))throw Error("Native glazing routed incorrectly: "+JSON.stringify(nativeGlass));
 const electricalDoor=root.getObjectByName("AUD-S door 1");let nativeElectricalDoor=0,nativeElectricalFixtures=0;electricalDoor?.traverse(o=>{if((o as THREE.Mesh).isMesh){if(probe(o as THREE.Mesh)!=="electrical")throw Error("Electrical door inherits foreign capture");nativeElectricalDoor++;}});root.traverse(o=>{if((o as THREE.Light).isLight&&o.userData.electrical===true)nativeElectricalFixtures++;});
 if(!nativeElectricalDoor||nativeElectricalFixtures!==1)throw Error("Electrical room native tags missing");
 const nativeLiftRoot=new THREE.Group();buildElevator(nativeLiftRoot,m,()=>{});
 const nativeCab=nativeLiftRoot.children.find(o=>o.userData.liftCabinCapture===true);
 let actualCabLeaves=0,actualCabLamp=0;
 nativeCab?.traverse(o=>{
  const side=o.userData.liftCabinLeafSide;
  if(side===-1||side===1){
   const expected=liftLeafPlacement(side,o.name.includes("cabin")?1:0);
   if(Math.abs(o.position.x-expected.x)>1e-8||Math.abs(o.scale.x-expected.scaleX)>1e-8||o.visible!==expected.visible)throw Error("Native lift leaf pose changed");
   actualCabLeaves++;
  }
  if(o.userData.liftCabinLamp)actualCabLamp++;
 });
 if(!nativeCab||actualCabLeaves!==4||actualCabLamp!==1)throw Error("Native lift cabin tags missing");
 return {resolution,differences,cabinDifference,nativeGlass,nativeElectricalDoor,nativeElectricalFixtures,actualCabLeaves,actualCabLamp,closedCabinReflection:true,movingProxy:true,upperAndLiftVerified:true,independentHighProjection:!isMobileScreen(navigator)};
}
