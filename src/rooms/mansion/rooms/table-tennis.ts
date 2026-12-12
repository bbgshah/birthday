import * as THREE from "three";
import type { Interact, Kit } from "../kit";

export function buildTableTennis(root: THREE.Group,{box,block,materials:m}:Kit,interact:Interact) {
  const x=28.55,z=5.75;
  const blue=new THREE.MeshStandardMaterial({color:0x264b72,roughness:.77});
  box(1.525,.075,2.74,[x,.76,z],blue,.019);
  for(const side of [-1,1]) {
    box(.018,.006,2.72,[x+side*.735,.801,z],m.trim);
    box(1.518,.006,.018,[x,.801,z+side*1.35],m.trim);
    for(const end of [-1,1])box(.07,.69,.07,[x+side*.56,.36,z+end*1.04],m.iron,.012);
  }
  box(.014,.006,2.72,[x,.801,z],m.trim);
  box(1.63,.16,.014,[x,.892,z],m.glass);
  box(1.63,.018,.02,[x,.978,z],m.trim);
  block(x,z,1.525,2.74,0,1);
  const ball=new THREE.Mesh(new THREE.SphereGeometry(.022,12,8),m.trim);
  root.add(ball);
  ball.position.set(x,.82,z+.88);
  let time=-1;
  interact([1.5,.23,2.65],{x,y:.84,z},"Serve table tennis ball",2.65,p=>p.y<2.1,()=>{time=0});
  return (dt:number)=>{
    if(time<0)return;
    time+=dt;
    const t=Math.min(time/1.05,1);
    ball.position.set(x+.34*t,.824+.47*Math.sin(t*Math.PI),z+.98-2.24*t);
    if(t===1)time=-1;
  };
}
