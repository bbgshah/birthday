import * as THREE from "three";
import {paint} from "../auditorium/tex";
import {isMobileScreen} from "../../video-render";
import {createWaterImpacts} from "./water-impacts";
import {waterNormalPixels,waterNormalSize,waterCausticPixels,rippleAdvance} from "./water-normals.ts";

let normals:THREE.CanvasTexture|undefined,caustics:THREE.CanvasTexture|undefined;
function sharedNormals(){
  if(!normals){
    const size=waterNormalSize(isMobileScreen(navigator)),data=waterNormalPixels(size);
    normals=paint(size,size,(c,w,h)=>{const image=c.createImageData(w,h);image.data.set(data);c.putImageData(image,0,0);},false);
    normals.name="Periodic water normals";
    normals.wrapS=normals.wrapT=THREE.RepeatWrapping;
  }
  return normals;
}
function sharedCaustics(){
  if(!caustics){
    const size=waterNormalSize(isMobileScreen(navigator)),data=waterCausticPixels(size);
    caustics=paint(size,size,(c,w,h)=>{const image=c.createImageData(w,h);image.data.set(data);c.putImageData(image,0,0);});
    caustics.name="Shallow water refracted light";
    caustics.wrapS=caustics.wrapT=THREE.RepeatWrapping;
  }
  return caustics;
}
export function waterSurface(name:string,envMap:THREE.Texture|null,color:number,repeat:[number,number]) {
  const normal=sharedNormals().clone(),tint=sharedCaustics().clone();
  normal.repeat.set(...repeat);tint.repeat.set(...repeat);
  // Water is a dielectric (IOR 1.333), not tinted metal. The standard PBR
  // Fresnel response keeps head-on water dark and grazing views reflective.
  const material=new THREE.MeshPhysicalMaterial({name,color,map:tint,ior:1.333,metalness:0,
    roughness:.14,specularIntensity:1,envMap,envMapIntensity:1.2,normalMap:normal,
    normalScale:new THREE.Vector2(.29,.29),userData:{estateReflection:"glass",waterSurface:true}});
  // Reuse the existing albedo sample; the caustic and normal fields
  // share phase without repainting or uploading a texture every frame.
  return {material,step(dt:number,moving:boolean){rippleAdvance(normal.offset,dt,moving);tint.offset.copy(normal.offset);}};
}

export function causticFloor(color:number,repeat:[number,number]){
  const map=sharedCaustics().clone();map.repeat.set(...repeat);
  // Ponds retain their real opaque floor. The modulation is reflected
  // daylight, not fake emission or a new live lamp.
  const material=new THREE.MeshStandardMaterial({color,map,roughness:.79});
  return {material,step(dt:number,running:boolean){rippleAdvance(map.offset,dt,running);}};
}
export function waterJets(root:THREE.Group,curves:THREE.QuadraticBezierCurve3[],envMap:THREE.Texture|null,name:string,dropName:string){
  const group=new THREE.Group();group.name=name;root.add(group);
  const material=new THREE.MeshPhysicalMaterial({color:0xc2e8e5,ior:1.333,roughness:.12,transparent:true,opacity:.65,
    depthWrite:false,envMap,envMapIntensity:1,userData:{estateReflection:"glass"}});
  for(const curve of curves)group.add(new THREE.Mesh(new THREE.TubeGeometry(curve,24,.014,5,false),material));
  const perJet=isMobileScreen(navigator)?5:10;
  const drops=new THREE.InstancedMesh(new THREE.SphereGeometry(.018,6,5),
    new THREE.MeshBasicMaterial({color:0xcdebe8,transparent:true,opacity:.68,depthWrite:false}),curves.length*perJet);
  drops.name=dropName;drops.count=0;drops.frustumCulled=false;drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);group.add(drops);
  const drop=new THREE.Object3D(),at=new THREE.Vector3();
  let phase=0,impact:ReturnType<typeof createWaterImpacts>|undefined;
  const mobile=isMobileScreen(navigator),impactPoints=curves.map(c=>c.getPoint(1));
  return {
    group,drops,
    setActive(active:boolean){if(group.visible!==active)group.visible=active;},
    step(dt:number,observer?:{x:number;y:number;z:number}){
      if(!group.visible||!(dt>0)||!Number.isFinite(dt))return;
      phase=(phase+Math.min(dt,.1)*.85)%1;
      for(let j=0;j<curves.length;j++)for(let i=0;i<perJet;i++){
        const t=(phase+i/perJet+j*.16)%1;
        curves[j].getPoint(t,at);
        drop.position.copy(at);drop.scale.setScalar(.65+.4*Math.sin(Math.PI*t));drop.updateMatrix();
        drops.setMatrixAt(j*perJet+i,drop.matrix);
      }
      drops.count=curves.length*perJet;drops.instanceMatrix.needsUpdate=true;
      if(!impact)impact=createWaterImpacts(group,impactPoints,name,mobile);
      impact.step(dt,observer);
    },
  };
}
