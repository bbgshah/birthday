import * as THREE from "three";
import {finishes} from "../src/rooms/mansion/kit";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {createRoomReflections} from "../src/rooms/mansion/reflections";
import {whenBakedReflectionsReady} from "../src/rooms/mansion/baked-reflections";
import {buildAuditorium} from "../src/rooms/auditorium";
import {UPPER} from "../src/rooms/mansion/layout";
import {openRoomRenderer} from "../src/rooms/renderer";
import {BoxReflectionNode} from "../src/rooms/mansion/box-reflection";
import {isMobileScreen} from "../src/video-render";
import type {MeshStandardNodeMaterial} from "three/webgpu";

export async function checkRoutingReflection(){
 const estate=new THREE.Group(),cinema=new THREE.Group(),lift=new THREE.Group(),studio=new THREE.Group();
 studio.userData.studioCapture=true;cinema.add(studio);
 const m=finishes(), geometry=new THREE.PlaneGeometry(2,2);
 const mesh=(group:THREE.Group)=>{const pane=new THREE.Mesh(geometry,m.visionGlass);group.add(pane);return pane;};
 const a=mesh(estate),b=mesh(cinema),c=mesh(studio),d=mesh(lift),b2=mesh(cinema);
 installFixtureLighting(estate,cinema,lift);
 const probe=(pane:THREE.Mesh)=>((pane.material as THREE.MeshStandardMaterial).envMap?.userData.probe??null);
 const values=()=>[a,b,c,d].map(probe);
 let controller=createRoomReflections(estate,cinema,lift);controller.setMode("baked");
 const equal=(actual:unknown,expected:unknown)=>{if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error(JSON.stringify({actual,expected}));};
 equal(values(),["estate","cinema","studio","estate"]);
 if(new Set([a,b,c,d].map(p=>p.material)).size!==4||b.material!==b2.material)throw Error("Incorrect material ownership");
 controller.update(-5,0,0,"elevator");equal(values(),["estate","cinema","studio","cinema"]);
 controller.update(-5,0,0,"auditorium");equal(values(),["estate","cinema","studio","cinema"]);
 await whenBakedReflectionsReady();
 const resolution=[a,b,c].map(p=>(p.material as THREE.MeshStandardMaterial).envMap?.userData.reflectionResolution);
 if(resolution.some(r=>r<128))throw Error("Capture did not load: "+resolution);
 controller.update(UPPER+1.6,0,0,"elevator");await whenBakedReflectionsReady();controller.update(UPPER+1.6,0,0,"elevator");equal(values(),["upper","cinema","studio","upper"]);
 controller.update(1.6,0,0,"elevator");equal(values(),["estate","cinema","studio","estate"]);
 const canvas=document.createElement("canvas");document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;
 renderer.setSize(128,128,false);
 const scene=new THREE.Scene();scene.add(estate,cinema,lift);scene.background=new THREE.Color(0x171717);
 const camera=new THREE.PerspectiveCamera(60,1,.01,20);camera.position.z=3;
 const gl=renderer.getContext() as WebGL2RenderingContext;
 function draw(pane:THREE.Mesh){for(const p of [a,b,c,d,b2])p.visible=p===pane;renderer.render(scene,camera);const p=new Uint8Array(128*128*4);gl.readPixels(0,0,128,128,gl.RGBA,gl.UNSIGNED_BYTE,p);return p;}
 const pixels=[a,b,c].map(draw);
 function difference(x:Uint8Array,y:Uint8Array){let total=0;for(let i=0;i<x.length;i+=4)for(let k=0;k<3;k++)total+=Math.abs(x[i+k]-y[i+k]);return total/(128*128*3);}
 const differences=[difference(pixels[0],pixels[1]),difference(pixels[1],pixels[2])];if(differences.some(v=>v<.1))throw Error("Rendered regional reflections match: "+differences);
 controller.setMode("high");
 const nodes=[b,c].map(p=>(p.material as unknown as MeshStandardNodeMaterial).envNode);
 if(isMobileScreen(navigator)){if(nodes[0]!==null||!(nodes[1] instanceof BoxReflectionNode)||nodes[1].value.userData.probe!=="studio")throw Error("Compact studio projection scope changed");}
 else if(!(nodes[0] instanceof BoxReflectionNode&&nodes[1] instanceof BoxReflectionNode&&nodes[0]!==nodes[1]&&nodes[0].value.userData.probe==="cinema"&&nodes[1].value.userData.probe==="studio"))throw Error("Hall and studio have no independent high projection");
 controller.setMode("off");equal(values(),[null,null,null,null]);
 controller.dispose();controller=createRoomReflections(estate,cinema,lift);controller.setMode("baked");equal(values(),["estate","cinema","studio","estate"]);
 const root=new THREE.Group();const hall=buildAuditorium(root,{interact(){},serviceInteract(){},inRoom:()=>true},m.stone,m.visionGlass);hall.populate();
 const estate2=new THREE.Group();mesh(estate2);installFixtureLighting(estate2,root);
 const native=createRoomReflections(estate2,root,new THREE.Group());native.setMode("baked");
 const nativeGlass:Record<string,number>={};root.traverse(o=>{const p=o as THREE.Mesh;if(!p.isMesh||Array.isArray(p.material)||!p.material.userData.architecturalGlazing)return;const k=String(probe(p));nativeGlass[k]=(nativeGlass[k]??0)+1;});
 if(!(nativeGlass.cinema>0&&nativeGlass.studio>0)||Object.keys(nativeGlass).some(p=>!["cinema","studio"].includes(p)))throw Error("Native glazing routed incorrectly: "+JSON.stringify(nativeGlass));
 return {resolution,differences,nativeGlass,upperAndLiftVerified:true,independentHighProjection:!isMobileScreen(navigator)};
}
