import * as THREE from "three";
import { DECK_Y, PIANO, SEATS } from "./layout";
import type { Kit } from "./kit";
import { paint, rng } from "./tex";

// Tonal diamond weave. Use the same UVs for albedo and the fine pile relief.
export function broadloom() {
  const random = rng(323);
  const map = paint(256,256,(c,w,h) => {
    const pixels = c.createImageData(w,h);
    for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
      const line = Math.min((x+y)%64,(x-y+256)%64);
      const fibre = 210 + (random()-.5)*62 + (line<3 ? 24 : 0) + (x%2 ? 6 : -6);
      const i = (y*w+x)*4;
      pixels.data.set([fibre,fibre-5,fibre-9,255],i);
    }
    c.putImageData(pixels,0,0);
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(10,14);
  return map;
}

export function floorDetails({parent,box,mats:m}: Kit) {
  const {x,z} = PIANO;
  // Bound wool rug under the grand, with concentric woven borders.
  const wool = m.carpet.clone();
  wool.color.setHex(0x712e28);
  wool.map = m.carpet.map!.clone();
  wool.map.repeat.set(3,2);
  wool.map.needsUpdate = true;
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
