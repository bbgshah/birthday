import * as THREE from "three";
import {openRoomRenderer} from "../src/rooms/renderer";
import {buildAuditorium} from "../src/rooms/auditorium";
import {finishes} from "../src/rooms/mansion/kit";
import {installFixtureLighting} from "../src/rooms/mansion/lighting";
import {installLightProbes} from "../src/rooms/mansion/light-probes";
import {createRoomReflections} from "../src/rooms/mansion/reflections";
import {whenBakedReflectionsReady} from "../src/rooms/mansion/baked-reflections";
import {housePower} from "../src/rooms/mansion/power";
import {cinemaWorld,placeCinema} from "../src/rooms/mansion/basement";
import {HALL_DETAIL_ROUTE} from "../src/rooms/auditorium/hall-camera-route.ts";

export async function checkHallDetailRoute(){
 const W=720,H=420,canvas=document.createElement("canvas");document.body.append(canvas);
 const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer,scene=new THREE.Scene(),root=new THREE.Group();
 renderer.setSize(W,H,false);scene.add(root);placeCinema(root);scene.background=new THREE.Color(0x100b08);
 const m=finishes(),hall=buildAuditorium(root,{interact(){},serviceInteract(){},inRoom:()=>true},m.stone,m.visionGlass);
 hall.populate();housePower.set("master",true);housePower.set("studio",true);housePower.set("cinemaAV",false);housePower.set("auditorium",true);
 installFixtureLighting(root);await installLightProbes(scene,[root]);
 const reflection=createRoomReflections(new THREE.Group(),root,new THREE.Group());reflection.setMode("baked");
 const gl=renderer.getContext() as WebGL2RenderingContext,camera=new THREE.PerspectiveCamera(65,W/H,.05,100),results=[];
 for(const pose of HALL_DETAIL_ROUTE){
  housePower.set("auditorium",!pose.dim);
  const eye=cinemaWorld(pose.eye),aim=cinemaWorld(pose.aim);
  camera.fov=pose.fov;camera.updateProjectionMatrix();camera.position.set(eye.x,eye.y,eye.z);camera.lookAt(aim.x,aim.y,aim.z);
  reflection.update(eye.y,eye.x,eye.z,"auditorium");await whenBakedReflectionsReady();
  renderer.render(scene,camera);
  const p=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,p);
  let energy=0,max=0;for(let i=0;i<p.length;i+=4){const y=.2126*p[i]+.7152*p[i+1]+.0722*p[i+2];energy+=y;max=Math.max(max,y);}
  if(max<10)throw Error("Blank hall view: "+pose.id);
  results.push({id:pose.id,mean:energy/(W*H),max,image:canvas.toDataURL("image/png")});
 }
 return results;
}
