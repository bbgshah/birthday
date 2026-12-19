import * as THREE from "three";
import { curtainControl } from "../mansion/curtains";
import { createMotion } from "../motion";
import { CENTER, SCREEN } from "./layout";
import type { Kit } from "./kit";

export function screenDrape(kit:Kit, controls:HTMLElement) {
  const control=curtainControl("cinema",true);
  const button=document.createElement("button");
  button.type="button";
  button.dataset.curtain="cinema";
  button.onclick=()=>{control.open=!control.open;};
  controls.append(button);

  const cloth=new THREE.MeshStandardMaterial({
    vertexColors:true, roughness:.29, metalness:.17, side:THREE.DoubleSide,
    bumpMap:kit.mats.deck.bumpMap, bumpScale:.008, emissive:0x210308,
  });
  const {radius,panelWidth,panelHeight,bottom}=SCREEN;
  const top=bottom+panelHeight+.19, outer=.824;
  const rail=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
    Array.from({length:33},(_,i)=>{
      const a=outer*(i/16-1);
      return new THREE.Vector3(CENTER.x-(radius-.28)*Math.cos(a),top,CENTER.z+(radius-.28)*Math.sin(a));
    })),64,.045,8),new THREE.MeshStandardMaterial({color:0xb38b54,metalness:.73,roughness:.27}));
  kit.parent.add(rail);

  // Closely spaced hem rows hold the woven border when folds compress into the wings.
  const rows=[0,.006,.011,.02,.06,.14,.26,.4,.55,.7,.83,.91,.96,.976,.982,.987,.994,1];
  const columns=144;
  const leaves=[-1,1].map(side=>{
    const g=new THREE.PlaneGeometry(1,1,columns,rows.length-1);
    const pos=g.getAttribute("position") as THREE.BufferAttribute;
    pos.setUsage(THREE.DynamicDrawUsage);
    const colors=new THREE.BufferAttribute(new Float32Array(pos.count*3),3);
    g.setAttribute("color",colors);
    const mesh=new THREE.Mesh(g,cloth);
    mesh.name="Cinema velvet curtain";
    kit.parent.add(mesh);
    // Fixed conservative bounds cover the complete travel without per-frame scans.
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3(CENTER.x-10,top-4,CENTER.z+side*4),8);
    const fold=new THREE.Color(0xc01937), gold=new THREE.Color(0xd6a15a);
    for (let j=0;j<rows.length;j++) for(let i=0;i<=columns;i++) {
      const edge=j===2 || j===14 || j===15 || i===1;
      const shade=.69+.31*Math.cos(i*Math.PI/4);
      const c=edge?gold:fold;
      colors.setXYZ(j*(columns+1)+i,c.r*shade,c.g*shade,c.b*shade);
    }
    return (open:number)=>{
      for (let j=0;j<rows.length;j++) {
        const y=rows[j];
        const start=(panelWidth/2/radius+.014)*open-.002*(1-open);
        for(let i=0;i<=columns;i++) {
          const u=i/columns, angle=side*(start+(outer-start)*u);
          const phase=i*Math.PI/4+.42*y*Math.sin(19*u+side)+.19*Math.sin(y*5+u*12);
          const r=radius-.29+(.123+.038*y)*Math.cos(phase)+.022*Math.sin(2*phase)+side*.018;
          const hem=.027*y*y*Math.cos(phase)+.012*y*Math.sin(u*23);
          pos.setXYZ(j*(columns+1)+i,CENTER.x-r*Math.cos(angle),top-(panelHeight+.30)*y+hem,CENTER.z+r*Math.sin(angle));
        }
      }
      pos.needsUpdate=true;
      g.computeVertexNormals();
    };
  });
  const travel=createMotion(1,3.2,3.6);
  let previous=-1, label="", last=performance.now();
  return ()=>{
    const now=performance.now();
    const open=travel(Number(control.open),Math.min(.1,(now-last)/1000));
    last=now;
    const text=control.open?"Close curtains":"Open curtains";
    if (text!==label) button.textContent=label=text;
    if (previous===open) return;
    previous=open;
    for (const draw of leaves) draw(open);
  };
}
