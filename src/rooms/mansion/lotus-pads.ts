import * as THREE from "three";
import {mergeGeometries} from "../auditorium/prop";
import {lotusPose,gardenWeather,gardenWind} from "./outdoor-model.ts";
export type Lotus={x:number;y:number;z:number;radius:number;yaw:number;species:number;flower:boolean};
export function buildLotusPads(root:THREE.Group,pads:Lotus[]){
  // Four instanced draws for all ten floating plants, including vein and
  // flower detail. All transforms remain in the original pond footprint.
  const disc=new THREE.BufferGeometry(),pos=[0,0,0],idx:number[]=[];
  for(let i=0;i<=28;i++){
    const a=.25+i*(Math.PI*2-.5)/28,e=1+.035*Math.sin(a*5);
    pos.push(Math.cos(a)*e,.022+.017*Math.sin(a*4),Math.sin(a)*e);
    if(i)idx.push(0,i+1,i);
  }
  disc.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));disc.setIndex(idx);disc.computeVertexNormals();
  const leafMat=new THREE.MeshPhysicalMaterial({color:0xffffff,roughness:.74,side:THREE.DoubleSide,userData:{weatherSurface:"foliage"}});
  const veins:THREE.BufferGeometry[]=[],up=new THREE.Vector3(0,1,0);
  for(let k=0;k<7;k++){
    const a=.45+k*(Math.PI*2-.9)/6,u=new THREE.Vector3(0,.045,0),v=new THREE.Vector3(Math.cos(a)*.84,.080,Math.sin(a)*.84);
    const d=v.clone().sub(u),g=new THREE.CylinderGeometry(.006,.006,d.length(),4);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,d.normalize()));
    const center=u.clone().add(v).multiplyScalar(.5);g.translate(center.x,center.y,center.z);
    veins.push(g);
  }
  const ribs=mergeGeometries(veins);veins.forEach(g=>g.dispose());
  const petal=new THREE.SphereGeometry(1,8,5),petals:THREE.BufferGeometry[]=[];
  for(let layer=0;layer<2;layer++)for(let k=0;k<8;k++){
    const a=k*Math.PI*2/8+layer*.35,rr=layer?.034:.058;
    const g=petal.clone();g.scale(.025,.015,.056-layer*.017);g.rotateX(layer?-.50:-.28);g.rotateY(a);
    g.translate(Math.sin(a)*rr,.037+layer*.027,Math.cos(a)*rr);petals.push(g);
  }
  const flowers=mergeGeometries(petals);petals.forEach(g=>g.dispose());petal.dispose();
  const core=new THREE.CylinderGeometry(.024,.031,.025,12);core.translate(0,.074,0);
  const flowering=pads.filter(p=>p.flower).length;
  const leaf=new THREE.InstancedMesh(disc,leafMat,pads.length);
  const vein=new THREE.InstancedMesh(ribs,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.85}),pads.length);
  const flower=new THREE.InstancedMesh(flowers,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.51}),flowering);
  const centers=new THREE.InstancedMesh(core,new THREE.MeshStandardMaterial({color:0xe1be64,roughness:.7}),flowering);
  for(const [m,name] of [[leaf,"Floating lotus leaves"],[vein,"Lotus veins"],[flower,"Lotus petals"],[centers,"Lotus cores"]] as const){
    m.name=name;m.frustumCulled=false;m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);root.add(m);
  }
  const dummy=new THREE.Object3D(),color=new THREE.Color();
  let elapsed=0,accumulator=1;
  function update(seconds:number,wind:number){
    let j=0;
    for(let i=0;i<pads.length;i++){
      const p=pads[i],f=lotusPose(p.x,p.z,seconds,wind,i);
      dummy.position.set(f.x,p.y+f.y,f.z);dummy.rotation.set(f.rx,p.yaw,f.rz,"YXZ");
      dummy.scale.setScalar(p.radius);dummy.updateMatrix();
      leaf.setMatrixAt(i,dummy.matrix);vein.setMatrixAt(i,dummy.matrix);
      if(p.flower){
        dummy.scale.setScalar(1);dummy.updateMatrix();flower.setMatrixAt(j,dummy.matrix);centers.setMatrixAt(j,dummy.matrix);j++;
      }
    }
    for(const m of [leaf,vein,flower,centers])m.instanceMatrix.needsUpdate=true;
  }
  for(let i=0,j=0;i<pads.length;i++){
    const p=pads[i];leaf.setColorAt(i,color.setHex(p.species?0x547c42:0x5e8f50));
    vein.setColorAt(i,color.setHex(p.species?0x8da663:0x87a962));
    if(p.flower)flower.setColorAt(j++,color.setHex(p.species?0xe7a4c3:0xf3dfc9));
  }
  update(0,1);
  return (dt:number,visible:boolean)=>{
    // Keep distant plants visible with their last static pose, avoiding a
    // whole silhouette pop at the near-animation threshold.
    if(!visible||!(dt>0)||!Number.isFinite(dt))return;
    elapsed=(elapsed+Math.min(dt,.12))%10000;accumulator+=Math.min(dt,.12);
    if(accumulator<1/15)return;accumulator=0;
    const wind=gardenWind(Date.now()/1000,gardenWeather().rain);
    update(elapsed,.6+.5*wind.gust);
  };
}
