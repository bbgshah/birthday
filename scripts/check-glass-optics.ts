import * as THREE from "three";
import {openRoomRenderer} from "../src/rooms/renderer";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {GLAZING} from "../src/rooms/mansion/glazing-profile.ts";
import {isMobileScreen} from "../src/video-render";

export async function checkGlassOptics(){
 const W=320,H=200,canvas=document.createElement("canvas");document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;renderer.setSize(W,H,false);
 const scene=new THREE.Scene(),root=new THREE.Group();scene.add(root);scene.background=new THREE.Color(0x121212);
 const images=Array.from({length:6},()=>{const c=document.createElement("canvas");c.width=c.height=64;const ctx=c.getContext("2d")!;ctx.fillStyle="#c6dbed";ctx.fillRect(0,0,64,64);return c;});
 const env=new THREE.CubeTexture(images);env.colorSpace=THREE.SRGBColorSpace;env.needsUpdate=true;
 const {grazing,...profile}=GLAZING.vision;
 const source=new THREE.MeshPhysicalMaterial({...profile,transparent:true,side:THREE.DoubleSide,forceSinglePass:true,envMap:env,envMapIntensity:1,userData:{glazing:"vision",glazingGrazing:grazing}});
 const sourceNew=source.clone();sourceNew.userData.architecturalGlazing=true;
 const old=new THREE.Mesh(new THREE.PlaneGeometry(20,20),source),pane=new THREE.Mesh(old.geometry,sourceNew);
 root.add(old,pane);
 installFixtureLighting(root);
 if(!pane.material.userData.architecturalGlassOptics||old.material.userData.architecturalGlassOptics)throw Error("Thin sheet optics not isolated");
 const camera=new THREE.PerspectiveCamera(40,W/H,.01,100);camera.position.set(0,0,3);camera.lookAt(0,0,0);
 const gl=renderer.getContext() as WebGL2RenderingContext;
 function sample(mesh:THREE.Mesh|null,background:number,cosine:number){
   old.visible=mesh===old;pane.visible=mesh===pane;
   camera.position.set(Math.sqrt(1-cosine*cosine)*3,0,cosine*3);camera.lookAt(0,0,0);
   scene.background=new THREE.Color(background);renderer.render(scene,camera);
   const p=new Uint8Array(4);gl.readPixels(W/2,H/2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);
   return Array.from(p.slice(0,3));
 }
 const dark=sample(null,0x121212,1),oldFront=sample(old,0x121212,1),newFront=sample(pane,0x121212,1);
 const background=sample(null,0xaab5bc,1),through=sample(pane,0xaab5bc,1);
 const grazingDark=sample(pane,0x121212,.15);
 const mean=(p:number[])=>p.reduce((a,b)=>a+b,0)/3;
 const result={mobile:isMobileScreen(navigator),dark,oldFront,newFront,background,through,grazingDark};
 if(mean(newFront)<=mean(oldFront)+2||mean(grazingDark)<=mean(newFront)+4||mean(through)<mean(background)*.82||mean(through)>mean(background)*1.22)
   throw Error("Actual glazing reflection/transmission check: "+JSON.stringify(result));
 return result;
}
