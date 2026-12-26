import * as THREE from "three";
import { DECK_Y,PIANO,SEATS } from "./layout";
import {trafficRunnerBounds} from "./hall-detail-model.ts";
import type { Kit } from "./kit";
import { paint, rng } from "./tex";
import {generateCarpetMaps,carpetMapSize} from "./carpet-surface.ts";
import {isMobileScreen} from "../../video-render";

// Tonal diamond broadloom with matching wool pile maps.
const carpetMaps=new Map<number,{color:THREE.CanvasTexture;linear:THREE.CanvasTexture}>();
export function broadloom() {
  const size=carpetMapSize(isMobileScreen(navigator)),cached=carpetMaps.get(size);
  if(cached)return cached;
  const maps=generateCarpetMaps(size);
  function texture(data:Uint8ClampedArray,srgb:boolean){
    const map=paint(size,size,(c,w,h)=>{const image=c.createImageData(w,h);image.data.set(data);c.putImageData(image,0,0);},srgb);
    map.wrapS=map.wrapT=THREE.RepeatWrapping;return map;
  }
  const finish={color:texture(maps.color,true),linear:texture(maps.linear,false)};
  carpetMaps.set(size,finish);return finish;
}

export function floorDetails({parent,box,slab,mats:m}: Kit) {
  const {x,z} = PIANO;
  // A restrained commercial traffic runner behind the chair row. Shared
  // metre-scale weave and tint family, a 2 mm visual edge, no new floor
  // collision or lighting layer.
  const traffic=m.deck.clone();traffic.color.multiplyScalar(.84);traffic.emissive.multiplyScalar(.84);
  slab(trafficRunnerBounds(),DECK_Y+.002,traffic);
  // Bound wool rug under the grand, with concentric woven borders.
  const wool = m.carpet.clone();
  wool.color.setHex(0x712e28);
  // All three shared maps retain their metric coordinates on the rug.
  box(4.36,.011,2.84,x+.34,.006,z,wool);
  for (const inset of [.06,.105,.2]) {
    const w = 4.36 - inset*2, d = 2.84 - inset*2;
    const width = inset === .105 ? .045 : .012;
    for (const sign of [-1,1]) {
      box(w,.002,width,x+.34,.012,z+sign*d/2,m.brass);
      box(width,.002,d-width,x+.34+sign*w/2,.012,z,m.brass);
    }
  }
  // Soft, static contact occlusion under each footprint. No shadow maps or lights.
  const map = paint(128,128,c => {
    const g = c.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,"#000e"); g.addColorStop(.5,"#0009"); g.addColorStop(1,"#0000");
    c.fillStyle = g; c.fillRect(0,0,128,128);
  });
  const material = new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false});
  const shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(),material,SEATS.length+9);
  let i = 0;
  function shadow(x:number,y:number,z:number,w:number,d:number) {
    shade.setMatrixAt(i++,new THREE.Matrix4().makeRotationX(-Math.PI/2)
      .scale(new THREE.Vector3(w,d,1)).setPosition(x,y,z));
  }
  for (const s of SEATS) shadow(s.x,DECK_Y+.004,s.z,1.65,1.34);
  shadow(x,.016,z,3.5,2.22);
  shadow(x+1.85,.016,z,.9,1.5);
  for (const [dx,dz] of [[1.12,-.62],[1.12,.62],[-1.1,0]]) shadow(x+dx,.017,z+dz,.36,.36);
  for (const dx of [1.72,1.98]) for (const dz of [-.42,.42]) shadow(x+dx,.017,z+dz,.2,.2);
  parent.add(shade);
}

export function score() {
  const random = rng(96);
  return paint(1024,448,(c,w,h) => {
    c.fillStyle="#fff8df"; c.fillRect(0,0,w,h);
    c.fillStyle="#28211b"; c.font="italic 29px Georgia"; c.textAlign="center";
    c.fillText("Nocturne",256,43);
    c.fillRect(511,0,2,h);
    for (const page of [0,512]) for (let row=0;row<3;row++) {
      const top = 78 + row*121;
      for (const dy of [0,55]) {
        for (let i=0;i<5;i++) c.fillRect(page+36,top+dy+i*7,440,1.5);
        for (let i=0;i<20;i++) {
          const x = page+48+22*i, y=top+dy+Math.floor(random()*9)*3.5;
          c.beginPath(); c.ellipse(x,y,5,3.6,-.4,0,Math.PI*2); c.fill();
          c.fillRect(x+4,y-21,1.5,21);
        }
      }
      for (let i=0;i<=4;i++) c.fillRect(page+36+i*110,top,1.6,84);
    }
  });
}
