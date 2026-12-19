import { partyAction } from "../../../party-state";
import { serve } from "./ball-motion";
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
  // Woven net, pedestal clamps and folding undercarriage.
  for (let i=-47;i<=47;i++) box(.002,.16,.002,[x+i*.017,.892,z],m.iron);
  for (let i=0;i<=9;i++) box(1.63,.002,.002,[x,.817+i*.017,z],m.iron);
  for (const side of [-1,1]) {
    box(.024,.237,.026,[x+side*.81,.853,z],m.steel);
    box(.145,.036,.045,[x+side*.764,.726,z],m.iron);
    box(.043,.078,2.61,[x+side*.685,.682,z],m.iron);
    box(1.15,.044,.045,[x,.25,z+side*1.04],m.iron);
  }
  box(1.63,.018,.02,[x,.978,z],m.trim);
  block(x,z,1.525,2.74,0,1);
  const ball=new THREE.Mesh(new THREE.SphereGeometry(.022,12,8),m.trim);
  root.add(ball);
  ball.position.set(x,.82,z+.88);
  const motion=serve(ball.position,x,z);
  const serveBall=partyAction("serve",motion.launch);
  interact([1.5,.23,2.65],{x,y:.84,z},"Serve table tennis ball",2.65,p=>p.y<2.1,()=>serveBall());
  return motion.advance;
}
