import * as THREE from "three";
import {openRoomRenderer} from "../src/rooms/renderer";
import {installSky} from "../src/rooms/sky";
import {createDaylight} from "../src/rooms/mansion/daylight";

export async function checkSkyScattering(){
 const W=420,H=260,canvas=document.createElement("canvas");document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;
 renderer.setSize(W,H,false);
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(78,W/H,.1,100);
 const update=installSky(scene),gl=renderer.getContext() as WebGL2RenderingContext;
 const sample=createDaylight()(0,new Date(2026,11,24,12));
 const day={...sample,rain:0};
 const heading=new THREE.Vector3(35*Math.cos(sample.angle),0,26).normalize();
 camera.lookAt(heading.x,.36,heading.z);
 function capture(rain:number,now:number){
  update({...day,rain},now);renderer.render(scene,camera);
  const pixels=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  return pixels;
 }
 function diff(a:Uint8Array,b:Uint8Array){
  let total=0;for(let i=0;i<a.length;i+=4)for(let k=0;k<3;k++)total+=Math.abs(a[i+k]-b[i+k]);
  return total/(W*H*3);
 }
 const before=capture(0,499999),after=capture(0,500001);
 const clear=capture(0,24000),rain=capture(1,24000),restore=capture(0,24000),drift=capture(0,44000);
 const wrap=diff(before,after),weather=diff(clear,rain),restoration=diff(clear,restore),motion=diff(clear,drift);
 // The two-millisecond wrap in the main deck's periodic UV must not
 // produce a visible jump in the independently moving high cloud layer.
 if(wrap>.35||weather<2||restoration>.05||motion<.08)
  throw Error("Sky uniforms or seamless two-layer drift failed "+JSON.stringify({wrap,weather,restoration,motion}));
 return {backend:canvas.dataset.renderer,wrap,weather,restoration,motion};
}
