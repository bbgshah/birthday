import * as THREE from "three";
import {Batch,boxG} from "../src/rooms/auditorium/prop";
import {createContactShadows} from "../src/rooms/mansion/contact-shadows";
import {contactPoint} from "../src/rooms/mansion/contact-shadow-model";
import {openRoomRenderer} from "../src/rooms/renderer";

export async function checkContactStamps(){
 const W=400,H=320,canvas=document.createElement("canvas");document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;
 renderer.setSize(W,H,false);
 const scene=new THREE.Scene(),root=new THREE.Group(),batch=new Batch();scene.add(root);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(6,6),new THREE.MeshBasicMaterial({color:0xe0d4c4}));floor.rotation.x=-Math.PI/2;scene.add(floor);
 const yaw=Math.PI/3,wood=new THREE.MeshBasicMaterial({color:0x503727}),frame=batch.frame(0,.035,0,yaw);
 frame.add(boxG(1.8,.12,1.05),wood,[0,.72,0]);
 for(const x of [-.74,.74])for(const z of [-.40,.40])frame.add(boxG(.10,.68,.10),wood,[x,.34,z]);
 const shadow=createContactShadows(batch);shadow(0,0,0,2.02,1.28,yaw,"soft");
 for(const x of [-.74,.74])for(const z of [-.40,.40])shadow.foot(0,0,0,yaw,x,z,.30);
 batch.flush(root,"Rotated contact stamp chart");
 const stamp=root.children.find(o=>(o as THREE.Mesh).material&&(o as THREE.Mesh<THREE.BufferGeometry,THREE.Material>).material.userData.contactShadow) as THREE.Mesh<THREE.BufferGeometry,THREE.Material>;
 if(!stamp)throw Error("Missing shared contact atlas mesh");
 const p=stamp.geometry.getAttribute("position"),n=stamp.geometry.getAttribute("normal");
 for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i)-.003)>1e-6||Math.abs(n.getY(i)-1)>1e-6)throw Error("A contact stamp is not flat on the floor");
 // The four compact stamps follow the exact world transforms of the feet.
 for(let k=0;k<4;k++){
  const dx=k<2?-.74:.74,dz=k%2===0?-.40:.40,expected=contactPoint(0,0,yaw,dx,dz);
  let x=0,z=0;for(let i=4+k*4;i<8+k*4;i++){x+=p.getX(i)/4;z+=p.getZ(i)/4;}
  if(Math.abs(x-expected.x)>.0001||Math.abs(z-expected.z)>.0001)throw Error("Shadow foot did not match its rotated leg");
 }
 const camera=new THREE.PerspectiveCamera(58,W/H,.01,20);camera.position.set(2.4,1.7,2.6);camera.lookAt(0,.10,0);
 const gl=renderer.getContext() as WebGL2RenderingContext;
 function draw(visible:boolean){
  stamp.visible=visible;renderer.render(scene,camera);
  const pixels=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);return pixels;
 }
 const without=draw(false),withShadow=draw(true),restore=draw(false);
 let dark=0,positive=0,max=0,restoration=0;
 for(let i=0;i<without.length;i+=4){
  const delta=without[i+1]-withShadow[i+1];if(delta>10)dark++;
  if(delta< -1)positive++;
  max=Math.max(max,delta);restoration+=Math.abs(without[i+1]-restore[i+1]);
 }
 if(dark<50||max<25||positive||restoration!==0)throw Error("Contact occlusion did not attenuate the actual floor");
 return {backend:canvas.dataset.renderer,flatVertices:p.count,feet:4,darkPixels:dark,maxAttenuation:max,restoration};
}
