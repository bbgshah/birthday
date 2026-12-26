import {CAMPUS_GROUNDS} from "./campus-layout.ts";
import * as THREE from "three";
import { cylG, Batch } from "../auditorium/prop";
import { paint,rng } from "../auditorium/tex";
import { CORE,GROUNDS } from "./layout";
import { barkMaps,canopySample,leafSpray,treeDetailBudget } from "./tree-detail.ts";
import type { Kit } from "./kit";
import {plantVariant} from "./outdoor-model.ts";
import { markEstateSunCasterMoved } from "./sun-shadows";

function canopyGeometry(detail:number) {
  const geometry=new THREE.IcosahedronGeometry(1,detail);
  const p=geometry.getAttribute("position"),n=geometry.getAttribute("normal");
  for(let i=0;i<p.count;i++) {
    const sample=canopySample([p.getX(i),p.getY(i),p.getZ(i)]);
    p.setXYZ(i,...sample.position);n.setXYZ(i,...sample.normal);
  }
  p.needsUpdate=n.needsUpdate=true;
  return geometry;
}
export function gardenTreeFinishes(mobile:boolean) {
  const budget=treeDetailBudget(mobile),leafNoise=rng(9813);
  const canopy=paint(budget.canopy,budget.canopy,(c,w,h)=>{
    c.fillStyle="#98a385";c.fillRect(0,0,w,h);
    const colors=["#99ae80","#d4dba5","#819275","#bacb98","#aab990"];
    // Individual irregular leaf shapes remain subtle at canopy distance.
    const scale=w/256;
    for(let i=0;i<2800;i++){
      const x=leafNoise()*w,y=leafNoise()*h,rx=(2.7+leafNoise()*5.5)*scale,ry=(1.2+leafNoise()*2.1)*scale,angle=leafNoise()*Math.PI;
      c.save();c.translate(x,y);c.rotate(angle);
      c.fillStyle=colors[i%colors.length];c.beginPath();c.moveTo(-rx,0);
      c.quadraticCurveTo(-rx*.2,-ry,rx,0);c.quadraticCurveTo(rx*.1,ry,-rx,0);c.fill();
      c.strokeStyle="rgba(68,91,48,.35)";c.lineWidth=.35*scale;
      c.beginPath();c.moveTo(-rx*.85,0);c.lineTo(rx*.83,0);c.stroke();
      c.restore();
    }
  });
  canopy.name="Canopy leaf color";
  const leaf=paint(96,128,(c,w,h)=>{
    const sheen=c.createLinearGradient(0,h,w,0);
    sheen.addColorStop(0,"#8c9e65");sheen.addColorStop(.45,"#c5d39a");sheen.addColorStop(1,"#aabf80");
    c.fillStyle=sheen;c.fillRect(0,0,w,h);
    c.strokeStyle="#dce7b1";c.lineWidth=1.5;c.beginPath();c.moveTo(w*.5,h);c.lineTo(w*.5,0);c.stroke();
    c.strokeStyle="#8a9c65";c.lineWidth=.75;
    for(let y=16;y<h-6;y+=19){
      c.beginPath();c.moveTo(w*.5,y+8);c.quadraticCurveTo(w*.26,y,w*.07,y-16);c.moveTo(w*.5,y+8);c.quadraticCurveTo(w*.74,y,w*.93,y-16);c.stroke();
    }
    const r=rng(99);
    for(let i=0;i<300;i++){c.fillStyle=i%2?"#ffffff13":"#243a171a";c.fillRect(r()*w,r()*h,.65,1+r()*2);}
  });
  leaf.name="Individual leaf color";
  const shades=[0x345737,0x486c3c,0x597f46,0x788c4e];
  const foliage=shades.map(color=>new THREE.MeshStandardMaterial({color,map:canopy,roughness:.94,userData:{weatherSurface:"foliage"}}));
  const blades=shades.map(color=>new THREE.MeshStandardMaterial({color,map:leaf,roughness:.74,side:THREE.DoubleSide,userData:{weatherSurface:"foliage"}}));
  const data=barkMaps(budget.bark);
  function barkTexture(pixels:Uint8ClampedArray,srgb:boolean){
    const t=paint(budget.bark,budget.bark,(c,w,h)=>{
      const image=c.createImageData(w,h);image.data.set(pixels);c.putImageData(image,0,0);
    },srgb);
    t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;
  }
  const barkColor=barkTexture(data.pixels,true),barkLinear=barkTexture(data.linear,false);
  barkColor.name="Tree bark color";barkLinear.name="Tree bark relief";
  const bark=new THREE.MeshStandardMaterial({color:0x67513b,map:barkColor,bumpMap:barkLinear,bumpScale:.027,roughnessMap:barkLinear,roughness:.98,userData:{weatherSurface:"bark"}});
  return {budget,foliage,blades,bark,mobile};
}

export function buildGardenTrees(batch:Batch,block:Kit["block"],random:()=>number,finishes:ReturnType<typeof gardenTreeFinishes>,root:THREE.Group) {
  const {budget,foliage,blades,bark,mobile}=finishes;
  const crown=canopyGeometry(budget.crown),nearCrown=budget.nearCrown===budget.crown?crown:canopyGeometry(budget.nearCrown);
  const tips=canopyGeometry(0);
  function sprays(count:number,seed:number){
    if(!count)return null;
    const leaves=leafSpray(count,seed),geometry=new THREE.BufferGeometry();
    geometry.setAttribute("position",new THREE.Float32BufferAttribute(leaves.positions,3));
    geometry.setAttribute("uv",new THREE.Float32BufferAttribute(leaves.uv,2));
    geometry.setIndex(leaves.indices);geometry.computeVertexNormals();return geometry;
  }
  const spray=sprays(budget.leaves,613)!,nearSpray=sprays(budget.nearLeaves,617)!,tipSpray=sprays(budget.tipLeaves,661);
  const compactSpray=mobile?null:sprays(treeDetailBudget(true).nearLeaves,617);
  const fineBatch=mobile?null:new Batch(),compactBatch=mobile?null:new Batch();
  const tree=(x:number,z:number,scale:number)=>{
    const yaw=random()*6.28,f=batch.frame(x,0,z,yaw),species=plantVariant(x,z);
    const fine=fineBatch?.frame(x,0,z,yaw),compact=compactBatch?.frame(x,0,z,yaw);
    const near=x>CORE.x1-12&&x<CORE.x2+18&&z>CORE.z1-11&&z<CORE.z2+20;
    f.add(cylG(.105*scale,.24*scale,2.6*scale,near&&!mobile?14:9),bark,[0,1.3*scale,0]);
    for(let i=0;i<10;i++){
      // Keep the original placement RNG call order and collision footprint.
      const a=i*2.399,r=(.4+random()*.9)*scale,y=(2.35+random()*1.95)*scale;
      const cx=Math.cos(a)*r,cz=Math.sin(a)*r;
      f.rod([0,(1.42+.057*i)*scale,0],[cx,y,cz],.057*scale,bark,mobile?6:8);
      for(let j=0;j<3;j++){
        const b=a+j*2.1,tx=cx+Math.cos(b)*r*.69,tz=cz+Math.sin(b)*r*.69,ty=y+(.24+j*.16)*scale;
        if(!mobile||near&&j<2)(fine??f).rod([cx*.62,y-.38*scale,cz*.62],[tx,ty-.05*scale,tz],.023*scale,bark,mobile?4:5);
        const tipScale:[number,number,number]=[r*.49*species.x,.42*scale*species.y,r*.48*species.z];
        f.add(tips,foliage[(i+j+1)%4],[tx,ty,tz],[a,b,0],tipScale);
        if(near&&tipSpray)(fine??f).add(tipSpray,blades[(i+j+1)%4],[tx,ty,tz],[a,b,0],tipScale);
      }
      const shape:[number,number,number]=[r*.83*species.x,scale*species.y,r*species.z];
      const rotation:[number,number,number]=[a,a,0];
      if(fine&&compact&&compactSpray){
        // Far crowns stay shared. Nearby crowns and leaf sprays swap with the
        // graphics preset, without moving the existing trees or collisions.
        if(near){
          fine.add(nearCrown,foliage[i%4],[cx,y,cz],rotation,shape);
          compact.add(crown,foliage[i%4],[cx,y,cz],rotation,shape);
          compact.add(compactSpray,blades[i%4],[cx,y,cz],rotation,shape);
        }else f.add(crown,foliage[i%4],[cx,y,cz],rotation,shape);
        fine.add(near?nearSpray:spray,blades[i%4],[cx,y,cz],rotation,shape);
      }else{
        f.add(near?nearCrown:crown,foliage[i%4],[cx,y,cz],rotation,shape);
        f.add(near?nearSpray:spray,blades[i%4],[cx,y,cz],rotation,shape);
      }
    }
    block(x,z,.55*scale,.55*scale,0,5*scale);
  };
  const {x1,x2,z1}=GROUNDS;
  for(let i=0;i<24;i++)tree(x1+2.8+i*3.15,z1+2+random()*2.3,.8+random()*.6);
  for(let i=0;i<12;i++)tree(x2-2.7-random()*2.6,z1+5+i*5.3,.7+random()*.5);
  for(let i=0;i<16;i++)tree(x1+4+i*2.0,27+(i%3)*4,.7+random()*.6);
  for(const side of [-1,1])for(let i=0;i<4;i++)tree(38+i*3.7,5.5+side*(3.85+random()*1.6),.85+random()*.27);
  // The existing lawn extends two metres beyond the fence. A single
  // coarse instanced silhouette row gives depth behind the established
  // garden without entering reachable collision space or moving any tree.
  const silhouetteGeometry=canopyGeometry(0);
  const silhouette=new THREE.InstancedMesh(silhouetteGeometry,new THREE.MeshStandardMaterial({
    color:0x415747,roughness:.97,userData:{weatherSurface:"foliage"}}),mobile?14:24);
  silhouette.name="Distant garden boundary silhouettes";
  const pose=new THREE.Object3D(),count=silhouette.count;
  for(let i=0;i<count;i++){
    const rear=i<count/2,j=rear?i:i-Math.floor(count/2),n=rear?(count+1)>>1:count>>1;
    const x=GROUNDS.x1+2+(GROUNDS.x2-GROUNDS.x1-4)*(j+.5)/n,z=rear?GROUNDS.z1-1.1:CAMPUS_GROUNDS.z2+1.1;
    const species=plantVariant(x,z),h=2.1+1.4*(.5+.5*Math.sin(i*3.7));
    pose.position.set(x,h*.86-.04,z);pose.scale.set(1.2*species.x,h,1.0*species.z);pose.rotation.y=i*2.399963;
    pose.updateMatrix();silhouette.setMatrixAt(i,pose.matrix);
  }
  silhouette.computeBoundingSphere();root.add(silhouette);
  for(const geometry of new Set([crown,nearCrown,tips,spray,nearSpray,tipSpray,compactSpray]))geometry?.dispose();
  if(!fineBatch||!compactBatch)return (_high:boolean)=>{};
  const high=new THREE.Group(),low=new THREE.Group();
  high.name="Fine tree canopy";low.name="Compact tree canopy";
  fineBatch.flush(high,high.name,18);compactBatch.flush(low,low.name,18);
  root.add(high,low);low.visible=false;
  return (detail:boolean)=>{
    if(high.visible===detail)return;
    high.visible=detail;low.visible=!detail;
    markEstateSunCasterMoved();
  };
}
