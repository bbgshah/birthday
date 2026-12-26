import * as THREE from "three";
import {isMobileScreen} from "../../video-render";
import {shoreGeometry} from "./shore-geometry.ts";
import {impactRingFrame,splashFrame} from "./outdoor-model.ts";

type Observer={x:number;y:number;z:number};
type Impact={x:number;y:number;z:number};
// One small indexed mesh per fountain/jet group, vertex alpha avoids
// per-ring draw calls. Lazy allocation keeps idle and bake scenes compact.
export function createWaterImpacts(root:THREE.Group,points:Impact[],name:string,mobile=isMobileScreen(navigator)){
  const ringsPer=mobile?1:2,segments=mobile?14:24,capacity=points.length*ringsPer,per=(segments+1)*3;
  const positions=new Float32Array(capacity*per*3),colors=new Float32Array(capacity*per*4);
  const indices:number[]=[];
  for(let r=0;r<capacity;r++)for(let s=0;s<segments;s++)for(let band=0;band<2;band++){
    const a=r*per+3*s+band,b=a+3;
    indices.push(a,b,a+1,a+1,b,b+1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("color",new THREE.BufferAttribute(colors,4).setUsage(THREE.DynamicDrawUsage));g.setIndex(indices);
  const rings=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xbceae1,vertexColors:true,
    transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));
  rings.name=name+" impact ripples";rings.frustumCulled=false; rings.renderOrder=4;root.add(rings);
  const splashPer=mobile?2:4;
  const splashes=new THREE.InstancedMesh(new THREE.SphereGeometry(.011,5,4),
    new THREE.MeshBasicMaterial({color:0xd9f7f5,transparent:true,opacity:.58,depthWrite:false}),points.length*splashPer);
  splashes.name=name+" close spray";splashes.frustumCulled=false;splashes.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  splashes.count=0;root.add(splashes);
  const dummy=new THREE.Object3D();
  let elapsed=0,advance=0;
  return {
    step(dt:number,observer?:Observer){
      if(!(dt>0)||!Number.isFinite(dt))return;
      elapsed=(elapsed+Math.min(dt,.12))%10000;advance+=Math.min(dt,.12);
      if(advance<1/30)return;advance=0;
      let splashCount=0;
      for(let j=0;j<points.length;j++){
        const p=points[j],close=observer&&observer.y>-.5&&Math.hypot(observer.x-p.x,observer.z-p.z)<8;
        for(let k=0;k<ringsPer;k++){
          const r=j*ringsPer+k,frame=impactRingFrame(elapsed*.95+k/ringsPer,j);
          for(let s=0;s<=segments;s++){
            const a=s/segments*Math.PI*2,c=Math.cos(a),d=Math.sin(a);
            for(let band=0;band<3;band++){
              const v=r*per+s*3+band,rr=frame.radius+(band-1)*frame.width;
              positions[v*3]=p.x+c*rr;positions[v*3+1]=p.y+.004;positions[v*3+2]=p.z+d*rr;
              colors[v*4]=colors[v*4+1]=colors[v*4+2]=1;colors[v*4+3]=band===1?frame.alpha:0;
            }
          }
        }
        if(close)for(let k=0;k<splashPer;k++){
          const f=splashFrame(elapsed*1.7,j*splashPer+k);
          dummy.position.set(p.x+f.x,p.y+f.y,p.z+f.z);dummy.scale.setScalar(f.scale);dummy.updateMatrix();
          splashes.setMatrixAt(splashCount++,dummy.matrix);
        }
      }
      g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true;
      splashes.count=splashCount;splashes.instanceMatrix.needsUpdate=true;
    }
  };
}

const shoreMaterial=new THREE.MeshBasicMaterial({color:0xcbe5dd,transparent:true,depthWrite:false,vertexColors:true,side:THREE.DoubleSide});
export function waterShore(root:THREE.Group,x:number,y:number,z:number,width:number,depth:number,circle=false){
  const mesh=new THREE.Mesh(shoreGeometry(width,depth,.07,circle),shoreMaterial);mesh.position.set(x,y,z);
  mesh.name="Shallow water shoreline";mesh.renderOrder=3;root.add(mesh);return mesh;
}
