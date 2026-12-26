import * as THREE from "three";
import { curtainControl } from "../mansion/curtains";
import { CENTER, SCREEN } from "./layout";
import type { Kit } from "./kit";
import {paint} from "./tex";
import {velvetMapSize,velvetMaps,velvetUV} from "./velvet-model.ts";
import {isMobileScreen} from "../../video-render";
import {curtainColumns,curtainRows,curtainShape,CURTAIN_FOLDS} from "./hall-detail-model.ts";

const velvet=new Map<boolean,{color:THREE.Texture;linear:THREE.Texture|null}>();
function velvetFinish(mobile:boolean){
  const old=velvet.get(mobile);if(old)return old;
  const size=velvetMapSize(mobile),data=velvetMaps(size,mobile);
  const texture=(pixels:Uint8ClampedArray,srgb:boolean)=>{
    const t=paint(size,size,(c,w,h)=>{const image=c.createImageData(w,h);image.data.set(pixels);c.putImageData(image,0,0);},srgb);
    t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=mobile?2:4;t.name=srgb?"Cinema velvet nap reflectance":"Cinema velvet nap microrelief";return t;
  };
  const result={color:texture(data.color,true),linear:data.linear?texture(data.linear,false):null};velvet.set(mobile,result);return result;
}
export function screenDrape(kit:Kit) {
  const control=curtainControl("cinema",true,3.2,3.6);

  const mobile=isMobileScreen(navigator),finish=velvetFinish(mobile);
  const base:THREE.MeshStandardMaterialParameters={vertexColors:true,roughness:mobile?.61:.70,metalness:0,side:THREE.DoubleSide,
    map:finish.color,bumpMap:finish.linear,roughnessMap:finish.linear,bumpScale:.0015,emissive:0x140c07,userData:{cinemaReflection:"finish"}};
  // Satin/velvet fibre reflection is dielectric, not metallic paint.
  // The mobile path keeps the same colour and texture on a simpler lobe.
  const cloth=mobile?new THREE.MeshStandardMaterial(base):new THREE.MeshPhysicalMaterial({...base,
    sheen:.70,sheenColor:new THREE.Color(0xab8066),sheenRoughness:.71,clearcoat:.025,clearcoatRoughness:.63});
  const {radius,panelWidth,panelHeight,bottom}=SCREEN;
  const top=bottom+panelHeight+.19, outer=.824;
  const rail=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(
    Array.from({length:33},(_,i)=>{
      const a=outer*(i/16-1);
      return new THREE.Vector3(CENTER.x-(radius-.28)*Math.cos(a),top,CENTER.z+(radius-.28)*Math.sin(a));
    })),64,.045,8),new THREE.MeshStandardMaterial({color:0xb38b54,metalness:.73,roughness:.27}));
  kit.parent.add(rail);

  // Closely spaced hem rows hold the woven border when folds compress into the wings.
  const rows=curtainRows(mobile),columns=curtainColumns(mobile);
  const leaves=[-1,1].map(side=>{
    const g=new THREE.PlaneGeometry(1,1,columns,rows.length-1);
    const pos=g.getAttribute("position") as THREE.BufferAttribute;
    pos.setUsage(THREE.DynamicDrawUsage);
    const uv=g.getAttribute("uv"),colors=new THREE.BufferAttribute(new Float32Array(pos.count*3),3);
    g.setAttribute("color",colors);
    const mesh=new THREE.Mesh(g,cloth);
    mesh.name="Cinema velvet curtain";
    kit.parent.add(mesh);
    // Fixed conservative bounds cover the complete travel without per-frame scans.
    g.boundingSphere=new THREE.Sphere(new THREE.Vector3(CENTER.x-10,top-4,CENTER.z+side*4),8);
    const fold=new THREE.Color(0x704734), gold=new THREE.Color(0xd6a15a);
    for (let j=0;j<rows.length;j++) for(let i=0;i<=columns;i++) {
      const u=i/columns,v=rows[j],index=j*(columns+1)+i;
      const edge=v===.011||v===.982||v===.987||i===1;
      const shade=.75+.25*Math.cos(u*Math.PI*2*CURTAIN_FOLDS);
      const c=edge?gold:fold;
      // Closely spaced hem rows do not stretch the fabric grain: texture
      // coordinates follow the real pattern cut, not row number.
      uv.setXY(index,...velvetUV(u,v,panelWidth/2,panelHeight+.30));
      colors.setXYZ(index,c.r*shade,c.g*shade,c.b*shade);
    }
    return (open:number)=>{
      for (let j=0;j<rows.length;j++) {
        const y=rows[j];
        for(let i=0;i<=columns;i++) {
          const {angle,r,hem}=curtainShape(i/columns,y,open,side,radius,panelWidth/2/radius,outer);
          pos.setXYZ(j*(columns+1)+i,CENTER.x-r*Math.cos(angle),top-(panelHeight+.30)*y+hem,CENTER.z+r*Math.sin(angle));
        }
      }
      pos.needsUpdate=true;
      g.computeVertexNormals();
    };
  });
  const travel=control.draw;
  let previous=-1, last=performance.now();
  return ()=>{
    const now=performance.now();
    const open=travel(Number(control.open),Math.min(.1,(now-last)/1000));
    last=now;
    if (previous===open) return;
    previous=open;
    for (const draw of leaves) draw(open);
  };
}
