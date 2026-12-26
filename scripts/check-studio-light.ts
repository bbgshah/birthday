import * as THREE from "three";
import {openRoomRenderer} from "../src/rooms/renderer";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {installLightProbes} from "../src/rooms/mansion/light-probes";
import {housePower} from "../src/rooms/mansion/power";
import {cinemaWorld} from "../src/rooms/mansion/basement";
import {CONTROL_ROOMS,TIER_Y} from "../src/rooms/auditorium/layout.ts";
import {studioLightPlan} from "../src/rooms/auditorium/studio/light-layout.ts";

export async function checkStudioLight(){
  const r=CONTROL_ROOMS[0],cx=(r.x1+r.x2)/2,cz=(r.z1+r.z2)/2,plan=studioLightPlan(r.x2-r.x1,r.z2-r.z1);
  const scene=new THREE.Scene(),root=new THREE.Group(),canvas=document.createElement("canvas");document.body.append(canvas);scene.add(root);
  const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer;renderer.setSize(180,180,false);
  scene.background=new THREE.Color(0);
  const types=["downlight","rack","console"] as const;
  const samples=types.map(kind=>{
    const lights=plan.filter(f=>f.kind===kind),f=lights[Math.floor(lights.length/2)],p=cinemaWorld({x:f.position.x+cx,y:f.position.y+TIER_Y,z:f.position.z+cz}),t=cinemaWorld({x:f.target.x+cx,y:f.target.y+TIER_Y,z:f.target.z+cz});
    const point=new THREE.Vector3(t.x,t.y,t.z),dir=new THREE.Vector3(p.x-t.x,p.y-t.y,p.z-t.z).normalize();
    const square=new THREE.Mesh(new THREE.PlaneGeometry(.33,.33),new THREE.MeshStandardMaterial({color:0xe8e8e8,roughness:1}));
    square.position.copy(point);square.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),dir);root.add(square);
    const camera=new THREE.OrthographicCamera(-.23,.23,.23,-.23,.01,20);camera.position.copy(point).addScaledVector(dir,2);camera.lookAt(point);
    return {kind,camera};
  });
  installFixtureLighting(root);await installLightProbes(scene,[root]);housePower.set("cinemaAV",false);
  const gl=renderer.getContext() as WebGL2RenderingContext,results:number[][][]=[];
  for(const [ceiling,strip,studio,master] of [[true,true,true,true],[true,false,true,true],[false,true,true,true],[false,false,true,true],[true,true,false,true],[true,true,true,false],[true,true,true,true]]){
    housePower.set("master",master);housePower.set("studio",studio);housePower.set("studioCeiling",ceiling);housePower.set("studioStrip",strip);
    results.push(samples.map(({camera})=>{renderer.render(scene,camera);const px=new Uint8Array(4);gl.readPixels(90,90,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return [...px.slice(0,3)];}));
  }
  // Master off brings back the shared emergency/night fill; verify that
  // the warm fixture illumination is absent, not that all pixels are black.
  const brightness=(row:number,i:number)=>results[row][i][1];
  if(brightness(1,0)<brightness(3,0)+25||brightness(2,1)<brightness(3,1)+25||brightness(2,2)<brightness(3,2)+25||
    JSON.stringify(results[3])!==JSON.stringify(results[4])||results[5].some(pixel=>Math.max(...pixel)>40)||JSON.stringify(results[0])!==JSON.stringify(results[6]))
    throw Error("Studio lighting circuit regression: "+JSON.stringify(results));
  return {types,results,backend:canvas.dataset.renderer};
}
