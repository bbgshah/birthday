import * as THREE from "three";
import {paint} from "./tex";
import {GRILLE_TILE,grilleMapSize,grillePixels} from "./hall-detail-model.ts";

let shared:ReturnType<typeof make>|undefined;
function make(compact:boolean){
 const size=grilleMapSize(compact),pixels=grillePixels(size);
 function tile(data:Uint8ClampedArray,srgb:boolean){
  const map=paint(size,size,(c,w,h)=>{const image=c.createImageData(w,h);image.data.set(data);c.putImageData(image,0,0);},srgb);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;return map;
 }
 const color=tile(pixels.color,true),linear=compact?null:tile(pixels.linear,false);
 const mesh=new THREE.MeshStandardMaterial({map:color,bumpMap:linear,bumpScale:.0012,roughnessMap:linear,roughness:linear ? .91 : .68,metalness:.28});
 const frame=new THREE.MeshStandardMaterial({color:0x35383a,roughness:.48,metalness:.64});
 const louvre=new THREE.MeshStandardMaterial({color:0x242528,roughness:.54,metalness:.56});
 const absorber=new THREE.MeshStandardMaterial({color:0x100f10,roughness:.98,metalness:0});
 return {mesh,frame,louvre,absorber};
}
export function hallGrilles(compact:boolean){return shared??=make(compact);}
/** Real-world hole pitch on both large subs and smaller fixed speakers. */
export function grillePlane(w:number,h:number){
 const g=new THREE.PlaneGeometry(w,h),uv=g.getAttribute("uv");
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/GRILLE_TILE,uv.getY(i)*h/GRILLE_TILE);
 return g;
}
