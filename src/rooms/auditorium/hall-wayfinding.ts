import * as THREE from "three";
import {AUDITORIUM as A,DECK_Y,STAIR_X} from "./layout.ts";
import {paint} from "./tex";
import type {Kit} from "./kit";

// Small, legible wayfinding plates visible with the main hall circuit dim.
// Their basic material contributes no light to the screen or light bake.
export function buildHallWayfinding({box,add,mats:m}:Kit){
 const map=paint(512,256,(c)=>{
  const labels=["STUDIO  →","←  STUDIO","LIFT  /  EXIT","UPPER LEVEL"];
  for(let i=0;i<labels.length;i++){
   const x=(i%2)*256,y=Math.floor(i/2)*128;
   c.fillStyle="#211a16";c.fillRect(x,y,256,128);
   c.strokeStyle="#6e5038";c.lineWidth=4;c.strokeRect(x+7,y+9,242,110);
   c.fillStyle="#b89266";c.textAlign="center";c.textBaseline="middle";c.font="600 30px sans-serif";
   c.fillText(labels[i],x+128,y+65,225);
   c.fillStyle="#876342";for(const dx of [15,241])for(const dy of [17,111]){c.beginPath();c.arc(x+dx,y+dy,2,0,Math.PI*2);c.fill();}
  }
 });
 const material=new THREE.MeshBasicMaterial({map,toneMapped:false});
 function plaque(id:number,x:number,y:number,z:number,yaw:number,w:number){
  const h=w/2,nx=Math.sin(yaw),nz=Math.cos(yaw);
  box(w+.018,h+.018,.024,x-nx*.015,y,z-nz*.015,m.base).rotation.y=yaw;
  const geo=new THREE.PlaneGeometry(w,h),uv=geo.getAttribute("uv");
  for(let i=0;i<uv.count;i++)uv.setXY(i,(id%2+uv.getX(i))/2,(1-Math.floor(id/2)+uv.getY(i))/2);
  add(geo,material,x,y,z).rotation.y=yaw;
 }
 // Positive local X points towards the rear control level on the north
 // wall; the mirrored plate uses the opposite arrow on the south wall.
 plaque(0,STAIR_X+.19,DECK_Y+1.37,A.z1+.14,0,.72);
 plaque(1,STAIR_X+.19,DECK_Y+1.37,A.z2-.14,Math.PI,.72);
 plaque(2,A.x2-.048,2.89,A.z,-Math.PI/2,.80);
}
