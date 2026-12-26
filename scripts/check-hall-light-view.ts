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
import {AUDITORIUM as A,DECK_Y,CONTROL_ROOMS,TIER_Y} from "../src/rooms/auditorium/layout.ts";

export async function checkHallLightView(studio=false){
  const W=720,H=420,canvas=document.createElement("canvas");document.body.append(canvas);
  const {output}=await openRoomRenderer(canvas,{forceWebGL:true}),renderer=output.renderer,scene=new THREE.Scene(),root=new THREE.Group();
  renderer.setSize(W,H,false);scene.add(root);placeCinema(root);scene.background=new THREE.Color(0x100b08);
  const m=finishes(),hall=buildAuditorium(root,{interact(){},serviceInteract(){},inRoom:()=>true},m.stone,m.visionGlass);
  hall.populate();housePower.set("master",true);housePower.set("auditorium",true);housePower.set("cinemaAV",false);
  installFixtureLighting(root);await installLightProbes(scene,[root]);
  const reflections=createRoomReflections(new THREE.Group(),root,new THREE.Group());reflections.setMode("baked");
  const r=CONTROL_ROOMS[0],cx=(r.x1+r.x2)/2,cz=(r.z1+r.z2)/2;
  const camera=new THREE.PerspectiveCamera(69,W/H,.05,100),eye=cinemaWorld(studio?{x:cx+.8,y:TIER_Y+1.63,z:cz+1.06}:{x:-16.2,y:DECK_Y+1.6,z:A.z+3.1}),aim=cinemaWorld(studio?{x:cx-.68,y:TIER_Y+1.58,z:cz-2.5}:{x:-27.8,y:6.6,z:A.z-1.1});
  camera.position.set(eye.x,eye.y,eye.z);camera.lookAt(aim.x,aim.y,aim.z);reflections.update(eye.y,eye.x,eye.z,"auditorium");
  await whenBakedReflectionsReady();
  renderer.render(scene,camera);
  const gl=renderer.getContext() as WebGL2RenderingContext,pixels=new Uint8Array(W*H*4);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  let luminance=0,min=255,max=0;for(let i=0;i<pixels.length;i+=4){const y=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];luminance+=y;min=Math.min(min,y);max=Math.max(max,y);}
  if(max<10)throw Error("Hall image is blank");
  return {mean:luminance/(W*H),min,max,image:canvas.toDataURL("image/png")};
}
