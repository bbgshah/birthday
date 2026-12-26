import * as THREE from "three";
import {bindFinish} from "../../appearance.ts";
import {cylG,rboxG} from "../auditorium/prop";
import {paint,rng} from "../auditorium/tex";
import {isMobileScreen} from "../../video-render";
import {GREENHOUSE_BEDS,greenhousePlantBudget,type GreenhouseSpecies} from "./greenhouse-layout.ts";
import {greenhouseLeaf,greenhouseMaterialMaps} from "./greenhouse-model.ts";
import type {Kit} from "./kit";

const labels:Record<GreenhouseSpecies,[string,string,string]> = {
 monstera:["MONSTERA DELICIOSA","Split tropical foliage","Bright, filtered light"],
 fern:["NEPHROLEPIS EXALTATA","Boston fern","Humid, sheltered air"],
 orchid:["PHALAENOPSIS","Moth orchid","Gentle, indirect light"],
 succulent:["ECHEVERIA","Rosette succulent","Dry, free-draining soil"],
};
let surfaces:ReturnType<typeof makeSurfaces>|undefined;
function makeSurfaces(mobile:boolean){
  const map=(kind:"paver"|"soil"|"leaf")=>{
    const size=mobile?128:256,data=greenhouseMaterialMaps(size,kind);
    const texture=(pixels:Uint8ClampedArray,srgb:boolean)=>{
      const t=paint(size,size,(c,w,h)=>{const im=c.createImageData(w,h);im.data.set(pixels);c.putImageData(im,0,0);},srgb);
      t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;
      t.name="Greenhouse "+kind+(srgb?" color":" linear relief");t.anisotropy=mobile?2:4;return t;
    };
    return {color:texture(data.color,true),linear:texture(data.linear,false)};
  };
  return {paver:map("paver"),soil:map("soil"),leaf:map("leaf")};
}
export function greenhouseSurfaces(){
  return surfaces??=makeSurfaces(isMobileScreen(navigator));
}
function blade(species:GreenhouseSpecies,segments:number){
  const data=greenhouseLeaf(species,segments),g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(data.positions,3));
  g.setAttribute("uv",new THREE.Float32BufferAttribute(data.uv,2));g.setIndex(data.indices);g.computeVertexNormals();return g;
}
export function buildGreenhousePlants(kit:Kit,frame:THREE.MeshPhysicalMaterial){
  const {batch,box,block,materials:m}=kit,mobile=isMobileScreen(navigator),budget=greenhousePlantBudget(mobile);
  const maps=greenhouseSurfaces(),r=rng(731);
  const leaves=[0x426f40,0x557b42,0x49793f,0x7a9c63].map(color=>new THREE.MeshPhysicalMaterial({color,
    map:maps.leaf.color,roughnessMap:maps.leaf.linear,bumpMap:mobile?null:maps.leaf.linear,bumpScale:.0023,
    roughness:.83,clearcoat:.1,clearcoatRoughness:.7,side:THREE.DoubleSide,userData:{weatherSurface:"foliage",weatherSheltered:true}}));
  const soil=new THREE.MeshStandardMaterial({color:0xffffff,map:maps.soil.color,bumpMap:maps.soil.linear,
    bumpScale:.005,roughnessMap:maps.soil.linear,roughness:1});
  const soilTex=soil.map!.clone(),soilLinear=maps.soil.linear.clone();
  soilTex.repeat.set(2.8,2.4);soilLinear.repeat.set(2.8,2.4);soil.map=soilTex;soil.bumpMap=soil.roughnessMap=soilLinear;
  const brown=new THREE.MeshStandardMaterial({color:0x6e4934,roughness:.88});
  const ceramic=new THREE.MeshPhysicalMaterial({color:0xd4b48e,roughness:.44,clearcoat:.2});
  bindFinish(ceramic,"pot");
  const petals=[0xf6dfd8,0xb5729f,0xe9b7d0].map(color=>new THREE.MeshPhysicalMaterial({color,roughness:.64,side:THREE.DoubleSide,sheen:.22,sheenColor:new THREE.Color(0xf7dfff)}));
  const center=new THREE.MeshStandardMaterial({color:0xd5b15f,roughness:.65});
  const blades=Object.fromEntries((Object.keys(labels) as GreenhouseSpecies[]).map(s=>[s,blade(s,budget.bladeSegments)])) as Record<GreenhouseSpecies,THREE.BufferGeometry>;
  const petal=new THREE.SphereGeometry(1,mobile?7:10,mobile?5:7);
  const plaque=paint(512,256,(c,w,h)=>{
    const bw=w/2,bh=h/2;
    for(const [i,s] of (Object.keys(labels) as GreenhouseSpecies[]).entries()){
      const x=i%2*bw,y=Math.floor(i/2)*bh;const [name,desc,care]=labels[s];
      c.fillStyle="#e8e7db";c.fillRect(x,y,bw,bh);
      c.strokeStyle="#667e69";c.lineWidth=4;c.strokeRect(x+5,y+5,bw-10,bh-10);
      c.fillStyle="#31533d";c.font="bold 18px system-ui";c.fillText(name,x+14,y+27,bw-28);
      c.fillStyle="#3b433a";c.font="14px system-ui";c.fillText(desc,x+14,y+53,bw-28);
      c.font="13px system-ui";c.fillText(care,x+14,y+76,bw-28);
      c.fillStyle="#a98b55";c.fillRect(x+14,y+95,bw-28,2);
      c.fillStyle="#3e5543";c.font="11px monospace";c.fillText("BOTANICAL COLLECTION  /  "+String(i+1).padStart(2,"0"),x+14,y+113,bw-28);
    }
  });
  const tag=new THREE.MeshBasicMaterial({map:plaque});
  function labelGeometry(i:number){
    const g=new THREE.PlaneGeometry(.43,.214),uv=g.attributes.uv;
    for(let k=0;k<uv.count;k++)uv.setXY(k,(i%2+uv.getX(k))/2,(1-Math.floor(i/2)+uv.getY(k))/2);
    return g;
  }
  function pot(x:number,z:number,radius:number,y:number){
    batch.add(cylG(radius,radius*.77,.21,16),ceramic,[x,y+.105,z]);
    batch.add(cylG(radius*.83,radius*.83,.019,16),soil,[x,y+.207,z]);
    batch.add(new THREE.TorusGeometry(radius*.93,.012,5,16),brown,[x,y+.21,z],[-Math.PI/2,0,0]);
  }
  for(const [i,b] of GREENHOUSE_BEDS.entries()){
    const {x,z,width:w,depth:d,species}=b;
    // Powder-coated planter skids, welded corner uprights and slatted
    // side cladding. Soil is a recessed surface, not the box's top face.
    box(w,.52,d,[x,.29,z],frame,.03);
    box(w-.14,.045,d-.14,[x,.55,z],soil,.013);
    for(const side of [-1,1]){
      box(w,.075,.12,[x,.59,z+side*(d/2-.035)],m.walnut,.018);
      box(.12,.075,d-.13,[x+side*(w/2-.033),.59,z],m.walnut,.018);
      for(let k=-3;k<=3;k++)box(.026,.42,.026,[x+k*.32,.29,z+side*(d/2+.012)],m.hardware,.006);
    }
    for(const sx of [-1,1])for(const sz of [-1,1]){
      box(.095,.11,.095,[x+sx*(w/2-.10),.055,z+sz*(d/2-.10)],m.hardware,.014);
      batch.add(cylG(.018,.018,.009,8),m.brassRecess,[x+sx*(w/2-.1),.117,z+sz*(d/2-.1)]);
    }
    block(x,z,w,d,0,.64);
    const sign=x<9?1:-1,tagX=x+sign*(w/2-.10),faceYaw=sign*Math.PI/2;
    batch.rod([tagX,.59,z],[tagX, .89,z],.011,m.brass,8);
    const card=batch.frame(tagX+sign*.026,.89,z,faceYaw);
    card.add(rboxG(.46,.24,.028,.008),m.iron,[0,0,0]);
    const g=labelGeometry(i);card.add(g,tag,[0,0,.016]);g.dispose();
    if(species==="monstera"){
      for(const [dx,dz] of [[-.56,-.52],[.55,.38],[-.38,.52]]){
        const px=x+dx,pz=z+dz;pot(px,pz,.21,.57);
        batch.rod([px,.78,pz],[px,1.62,pz],.027,brown,8);
        for(let j=0;j<budget.broadLeaves;j++){
          const a=j*2.399963,level=1.01+.047*j,s=.48+.23*r(),ex=px+.12*Math.sin(a),ez=pz+.12*Math.cos(a);
          batch.rod([px,level-.12,pz],[ex,level,ez],.012,leaves[j%4],5);
          batch.add(blades.monstera,leaves[j%4],[ex,level,ez],[-.24+.38*r(),a,0],s);
        }
      }
    }else if(species==="fern"){
      for(const [dx,dz] of [[-.57,-.48],[.55,-.45],[0,.53]]){
        const px=x+dx,pz=z+dz;pot(px,pz,.20,.57);
        // Pinnate frond leaves branching from a curved spine with dozens of
        // distinct leaflets; sparse mobile row retains the same silhouette.
        for(let j=0;j<budget.fernFronds;j++){
          const yaw=j*2.399963,frond=batch.frame(px,.78,pz,yaw);
          let prev:[number,number,number]=[0,0,0];
          for(let k=1;k<=budget.fernPairs;k++){
            const t=k/budget.fernPairs,point:[number,number,number]=[0,.40*Math.sin(t*Math.PI*.82),t*.56];
            frond.rod(prev,point,.005,leaves[1],4);prev=point;
            for(const side of [-1,1])frond.add(blades.fern,leaves[(j+k)%4],point,[-.16,side*(Math.PI/2-.32*t),side*.12],.17*(1-.52*t));
          }
        }
      }
    }else if(species==="orchid"){
      for(let j=0;j<6;j++){
        const px=x+(j%2-.5)*1.05,pz=z+(Math.floor(j/2)-1)*.62;pot(px,pz,.16,.57);
        for(let k=0;k<5;k++)batch.add(blades.orchid,leaves[k%4],[px,.78,pz],[-.15,k*2.399963,0],.34);
        const h=.48+.17*r(),tip=px+.14;
        batch.rod([px,.76,pz],[px,1.10,pz],.008,leaves[1],5);
        batch.rod([px,1.10,pz],[tip,.76+h,pz],.007,leaves[2],5);
        for(let k=0;k<budget.orchidFlowers;k++){
          const a=k*2.399963,fy=.82+h-k*.066,fx=tip+.04*Math.sin(a),fz=pz+.038*Math.cos(a);
          for(let p=0;p<5;p++){
            const theta=p*Math.PI*2/5;
            batch.add(petal,petals[j%petals.length],[fx+.044*Math.cos(theta),fy+.044*Math.sin(theta),fz],[0,a,theta],[.035,.057,.016]);
          }
          batch.add(petal,center,[fx,fy,fz+.019],[0,a,0],[.019,.019,.015]);
        }
      }
    }else{
      for(let j=0;j<9;j++){
        const px=x+(j%3-1)*.70,pz=z+(Math.floor(j/3)-1)*.60;pot(px,pz,.19,.57);
        const s=.20+.05*r();
        for(let k=0;k<budget.succulentLeaves;k++){
          const a=k*2.399963,t=k/budget.succulentLeaves;
          batch.add(blades.succulent,leaves[(j+k)%4],[px,.79+t*.08,pz],[-.52*t,a,0],s*(1-.44*t));
        }
      }
    }
  }
  for(const g of Object.values(blades))g.dispose();petal.dispose();
}
