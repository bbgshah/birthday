import * as THREE from "three";
import { openRoomRenderer } from "../src/rooms/renderer";
import { installFixtureLighting } from "../src/rooms/mansion/lighting";
import { installLightProbes } from "../src/rooms/mansion/light-probes";
import { housePower } from "../src/rooms/mansion/power";

// Test the actual ProbeLightNode and its real baked texture, not just a
// standalone shader expression. The first square is beneath the terrace
// pendants; the remaining squares follow the separate grounds fixtures.
export async function checkProbePower() {
  const canvas=document.createElement("canvas");
  document.body.append(canvas);
  const {output}=await openRoomRenderer(canvas,{forceWebGL:true});
  const renderer=output.renderer,scene=new THREE.Scene(),root=new THREE.Group();
  const positions=[-6.9,5.1,8.5,10.5];
  const width=720,height=180,center=1.8,span=20;
  renderer.setSize(width,height,false);
  scene.background=new THREE.Color(0);
  scene.add(root);
  for(const x of positions){
    const square=new THREE.Mesh(new THREE.PlaneGeometry(1.1,1.1),
      new THREE.MeshStandardMaterial({color:0xe9e9e9,roughness:1}));
    square.position.set(x,.025,-20.55);
    square.rotation.x=-Math.PI/2;root.add(square);
  }
  installFixtureLighting(root);
  await installLightProbes(scene,[root]);
  const camera=new THREE.OrthographicCamera(-span/2,span/2,2.5,-2.5,.01,20);
  camera.position.set(center,8,-20.55);camera.up.set(0,0,-1);camera.lookAt(center,0,-20.55);
  const gl=renderer.getContext() as WebGL2RenderingContext;
  const results:number[][]=[];
  for(const [grounds,observatory,master] of [[true,true,true],[false,true,true],[true,false,true],[true,true,false]]){
    housePower.set("master",master);housePower.set("grounds",grounds);housePower.set("observatory",observatory);
    renderer.render(scene,camera);
    const pixel=new Uint8Array(4);
    results.push(positions.map(x=>{
      gl.readPixels(Math.floor((x-center+span/2)/span*width),height/2,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      return pixel[1];
    }));
  }
  const lit=(row:number[],start:number)=>row.slice(start).every(x=>x>8);
  const dark=(row:number[],start=0)=>row.slice(start).every(x=>x<5);
  if(!lit(results[0],0)||results[1][0]<=8||!dark(results[1],1)||results[2][0]>=5||!lit(results[2],1)||!dark(results[3])){
    throw new Error("Baked probe circuit isolation failed: "+JSON.stringify(results));
  }
  return {results,backend:canvas.dataset.renderer};
}
