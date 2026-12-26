import * as THREE from "three";
import {openRoomRenderer} from "../src/rooms/renderer";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {installLightProbes} from "../src/rooms/mansion/light-probes";
import {housePower} from "../src/rooms/mansion/power";
import {cinemaWorld} from "../src/rooms/mansion/basement";
import {hallAccents} from "../src/rooms/auditorium/architectural-light-layout.ts";

export async function checkHallAccents(){
  const canvas=document.createElement("canvas");document.body.append(canvas);
  const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer,scene=new THREE.Scene(),root=new THREE.Group();
  scene.add(root);scene.background=new THREE.Color(0);renderer.setSize(180,180,false);
  const accents=hallAccents(),types=["wall","side","foyer","gallery"] as const;
  const selected=types.map(type=>accents.filter(a=>a.kind===type)[Math.floor(accents.filter(a=>a.kind===type).length/2)]);
  const samples=selected.map(a=>{
    const p=cinemaWorld(a.position),t=cinemaWorld(a.target),point=new THREE.Vector3(t.x,t.y,t.z),direction=new THREE.Vector3(p.x-t.x,p.y-t.y,p.z-t.z).normalize();
    const square=new THREE.Mesh(new THREE.PlaneGeometry(.36,.36),new THREE.MeshStandardMaterial({color:0xe8e8e8,roughness:1}));
    square.position.copy(point);square.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),direction);root.add(square);
    const camera=new THREE.OrthographicCamera(-.26,.26,.26,-.26,.01,20);camera.position.copy(point).addScaledVector(direction,2);camera.lookAt(point);
    return {type:a.kind,camera};
  });
  installFixtureLighting(root);await installLightProbes(scene,[root]);
  const gl=renderer.getContext() as WebGL2RenderingContext;housePower.set("cinemaAV",false);
  const results:number[][][]=[];
  for(const [hall,master] of [[true,true],[false,true],[true,false],[true,true]]){
    housePower.set("master",master);housePower.set("auditorium",hall);
    results.push(samples.map(({camera})=>{
      renderer.render(scene,camera);const pixel=new Uint8Array(4);gl.readPixels(90,90,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);return [...pixel.slice(0,3)];
    }));
  }
  if(!results[0].every((rgb,i)=>Math.max(...rgb)>Math.max(...results[1][i])+60)||results[1].some(rgb=>Math.max(...rgb)>45)||JSON.stringify(results[1])!==JSON.stringify(results[2])||JSON.stringify(results[0])!==JSON.stringify(results[3]))
    throw Error("Architectural hall accents failed circuit/render regression: "+JSON.stringify(results));
  return {types,results,backend:canvas.dataset.renderer};
}
