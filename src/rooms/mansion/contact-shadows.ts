import * as THREE from "three";
import { paint } from "../auditorium/tex";
import type { Batch } from "../auditorium/prop";
import { CONTACT_PROFILES,CONTACT_TILE,contactAtlas,contactPoint,contactStampRotation,type ContactProfile } from "./contact-shadow-model.ts";

let shared:{material:THREE.MeshBasicMaterial;stamps:Record<ContactProfile,THREE.PlaneGeometry>}|undefined;
function contactStamps(){
  if(shared)return shared;
  const atlas=contactAtlas();
  const map=paint(atlas.width,atlas.height,(c,w,h)=>{
    const image=c.createImageData(w,h);
    image.data.set(atlas.pixels);c.putImageData(image,0,0);
  },false);
  map.anisotropy=2;
  const material=new THREE.MeshBasicMaterial({
    color:0x000000,map,transparent:true,depthWrite:false,toneMapped:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,userData:{contactShadow:true},
  });
  const stamps=Object.fromEntries(CONTACT_PROFILES.map((profile,i)=>{
    const stamp=new THREE.PlaneGeometry(1,1),uv=stamp.getAttribute("uv");
    for(let v=0;v<uv.count;v++)uv.setX(v,(i*CONTACT_TILE+.5+uv.getX(v)*(CONTACT_TILE-1))/atlas.width);
    return [profile,stamp];
  })) as Record<ContactProfile,THREE.PlaneGeometry>;
  return shared={material,stamps};
}

export function createContactShadows(batch:Batch) {
  const {stamps,material}=contactStamps();
  function shadow(x:number,y:number,z:number,width:number,depth:number,yaw=0,profile:ContactProfile="soft"){
    batch.add(stamps[profile],material,[x,y+.003,z],contactStampRotation(yaw),[width,depth,1]);
  }
  return Object.assign(shadow,{
    foot(x:number,y:number,z:number,yaw:number,dx:number,dz:number,diameter:number){
      const p=contactPoint(x,z,yaw,dx,dz);
      shadow(p.x,y,p.z,diameter,diameter,0,"foot");
    },
  });
}
