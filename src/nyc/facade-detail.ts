import * as THREE from "three";
import type {Tile} from "./model.ts";
import {appearance,buildingBounds,distanceToSegment} from "./model.ts";
import type {CityMaterials} from "./materials.ts";
type Trim={x:number;y:number;z:number;w:number;h:number;d:number;angle:number;color:THREE.Color};
// Original, restrained architectural relief around surveyed footprint
// outlines. Not a surveyed inventory of windows, entrances or cornices.
export function buildFacadeDetail(tile:Tile,m:CityMaterials,mobile:boolean,focus:{x:number;z:number}){
  const g=new THREE.Group();g.name="Near-street original facade relief";
  const stone:Trim[]=[],metal:Trim[]=[],budget=mobile?700:1700,radius=mobile?60:125;
  const sorted=tile.b.map(b=>({b,dist:Math.hypot((buildingBounds(b[5]).x1+buildingBounds(b[5]).x2)/2-focus.x,(buildingBounds(b[5]).z1+buildingBounds(b[5]).z2)/2-focus.z)})).sort((a,b)=>a.dist-b.dist);
  for(const {b,dist} of sorted){
    if(dist>radius+50||stone.length+metal.length>budget)break;
    const [height,base,year,,approx,poly]=b,y0=base/10,y1=y0+height/10;if(approx||height<34)continue;
    const look=appearance(b),glass=look.material==="glass";
    const ring=poly[0];if(!ring||ring.length<6)continue;
    let area=0;
    for(let i=0;i<ring.length;i+=2){const j=(i+2)%ring.length;area+=ring[i]*ring[j+1]-ring[j]*ring[i+1]}
    const sign=area>0?1:-1;
    for(let i=0;i<ring.length;i+=2){
      const j=(i+2)%ring.length,ax=ring[i]/10,az=ring[i+1]/10,bx=ring[j]/10,bz=ring[j+1]/10;
      const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz);
      if(len<1.5||distanceToSegment(focus.x,focus.z,ax,az,bx,bz).distance>radius)continue;
      const nx=sign*dz/len,nz=-sign*dx/len,angle=-Math.atan2(dz,dx);
      const add=(target:Trim[],at:number,y:number,w:number,h:number,d:number,color:THREE.Color)=>{
        if(stone.length+metal.length>=budget)return;
        const t=at/len;target.push({x:ax+dx*t+nx*d*.32,y,z:az+dz*t+nz*d*.32,w,h,d,angle,color})
      };
      const trimColor=new THREE.Color(glass?0x5c737a:look.material==="brick"?0xb3a08c:0xc6c0af);
      const steelColor=new THREE.Color(glass?0x53656c:0x5e5a51);
      // Ground plinth, a taller first-floor lintel and shallow cornice.
      add(glass?metal:stone,len/2,y0+.32,len,.36,.16,trimColor);
      if(y1-y0>4.1)add(glass?metal:stone,len/2,y0+3.3,len,.18,.19,trimColor);
      if(y1-y0>7&&!glass)add(stone,len/2,y1-.18,len,.28,.27,trimColor);
      // Modest, metrically scaled sills. Older masonry has stronger relief;
      // no invented signs/business names or reconstructed real facade claims.
      const floors=Math.min(glass?3:year>0&&year<1945?4:3,Math.floor((y1-y0)/3.25));
      const modules=Math.min(18,Math.max(1,Math.floor(len/1.9)));
      const spacing=len/modules;
      for(let floor=1;floor<=floors;floor++){
        const y=y0+floor*3.25+.55;if(y+.2>y1)break;
        for(let k=0;k<modules;k++){
          const at=(k+.5)*spacing;
          if(glass&&floor===1){add(metal,at,y+.9,.055,2.18,.085,steelColor);continue;}
          if(!glass)add(stone,at,y,Math.min(1.42,spacing*.72),.085,.17,trimColor);
        }
      }
    }
  }
  for(const [list,material,label] of [[stone,m.rockTrim,"Measured-outline stone trim"],[metal,m.darkTrim,"Measured-outline metal trim"]] as const){
    if(!list.length)continue;
    const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),material,list.length),o=new THREE.Object3D();
    for(let i=0;i<list.length;i++){const r=list[i];o.position.set(r.x,r.y,r.z);o.rotation.y=r.angle;o.scale.set(r.w,r.h,r.d);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);mesh.setColorAt(i,r.color);}
    mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();mesh.name=label;g.add(mesh);
  }
  return g;
}
