import * as THREE from "three";
import {cylG} from "../auditorium/prop";
import {sharedSwitch} from "../../party-state";
import {housePower} from "./power";
import {waterJets,waterSurface} from "./water-surface";
import {waterShore} from "./water-impacts";
import type {Kit,Interact} from "./kit";
import {EYE} from "./layout";

export function buildGardenFountain(root:THREE.Group,{batch,block,materials:m}:Kit,interact:Interact){
  // Reuse the original stone fountain and footprint; the water and pump
  // are new interactive finishes, not a redesign of the grounds.
  const x=18,z=30,water=waterSurface("Garden fountain water",m.glass.envMap,0x438689,[2.6,2.6]);
  water.material.userData.weatherSurface="water";
  batch.add(cylG(2.5,2.62,.32,64),m.stone,[x,.15,z]);
  batch.add(cylG(2.32,2.32,.025,64),water.material,[x,.298,z]);
  waterShore(root,x,.313,z,4.61,4.61,true);
  batch.add(new THREE.TorusGeometry(2.38,.115,10,64),m.trim,[x,.32,z],[-Math.PI/2,0,0]);
  batch.add(cylG(.2,.35,1.04,20),m.stone,[x,.63,z]);
  batch.add(cylG(.64,.24,.21,36),m.stone,[x,1.16,z]);
  batch.add(new THREE.CircleGeometry(.52,48),water.material,[x,1.273,z],[-Math.PI/2,0,0]);
  block(x,z,4.9,4.9,0,1.5);
  const curves:THREE.QuadraticBezierCurve3[]=[];
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,dx=Math.cos(a),dz=Math.sin(a);
    batch.add(cylG(.035,.05,.09,12),m.hardware,[x+dx*.24,1.27,z+dz*.24]);
    curves.push(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x+dx*.24,1.31,z+dz*.24),
      new THREE.Vector3(x+dx*.95,2.36,z+dz*.95),new THREE.Vector3(x+dx*1.62,.315,z+dz*1.62)));
  }
  const jets=waterJets(root,curves,m.glass.envMap,"Garden fountain jets","Garden fountain droplets");
  let enabled=true,last=performance.now();
  sharedSwitch("tap:garden-fountain",()=>enabled,on=>{enabled=on;});
  interact([1.42,1.5,1.42],{x,y:.87,z},"Garden fountain pump",4.4,
    p=>Math.abs(p.y-EYE)<.55,()=>{enabled=!enabled;});
  return (camera:THREE.Camera)=>{
    const now=performance.now(),dt=(now-last)/1000;last=now;
    const active=enabled&&housePower.on("grounds");
    jets.setActive(active);
    if(Math.hypot(camera.position.x-x,camera.position.z-z)>34||camera.position.y<-.4)return;
    water.step(dt,active);jets.step(dt,camera.position);
  };
}
