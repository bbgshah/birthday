import { partyAction } from "../../../party-state";
import { roll, clock,BILLIARD_POCKETS,BILLIARD_POCKET_RADIUS } from "./ball-motion";
import * as THREE from "three";
import type { Interact, Kit } from "../kit";

export function buildBilliards(root: THREE.Group, { box, block, materials: m }: Kit, interact: Interact) {
  const x=7.55,z=4.8;
  const cloth=new THREE.MeshStandardMaterial({color:0x1f6250,roughness:.91,bumpMap:m.linen.bumpMap,bumpScale:.012});
  box(1.65,.25,2.85,[x,.72,z],m.walnut,.075);
  box(1.44,.045,2.66,[x,.835,z],cloth,.013);
  for (const side of [-1,1]) {
    box(.11,.095,2.85,[x+side*.772,.88,z],m.walnut,.028);
    box(1.65,.095,.11,[x,.88,z+side*1.37],m.walnut,.029);
    box(.027,.05,2.62,[x+side*.704,.872,z],cloth,.011);
    box(1.39,.05,.027,[x,.872,z+side*1.307],cloth,.011);
    for(let i=-3;i<=3;i++) box(.017,.003,.017,[x+side*.77,.929,z+i*.332],m.trim);
    box(.018,.027,2.68,[x+side*.828,.695,z],m.brass);
    for(const end of [-1,1]) box(.21,.58,.21,[x+side*.58,.29,z+end*1.07],m.walnut,.034);
  }
  block(x,z,1.65,2.85,0,.95);
  // Six dark pocket mouths, aligned to the same swept capture locations
  // used by the fixed-step ball model. Ball disappearance occurs at the mouth.
  const mouth=new THREE.CircleGeometry(BILLIARD_POCKET_RADIUS,24),rim=new THREE.TorusGeometry(BILLIARD_POCKET_RADIUS+.006,.009,8,24);
  const dark=new THREE.MeshStandardMaterial({color:0x0b1210,roughness:.88});
  for(const p of BILLIARD_POCKETS){
    const disk=new THREE.Mesh(mouth,dark);disk.rotation.x=-Math.PI/2;disk.position.set(x+p.x,.864,z+p.z);root.add(disk);
    const ring=new THREE.Mesh(rim,m.iron);ring.rotation.x=-Math.PI/2;ring.position.set(x+p.x,.868,z+p.z);root.add(ring);
  }
  const sphere=new THREE.SphereGeometry(.035,24,16);
  const cue=new THREE.Mesh(sphere,m.stone);
  const colours=[0xdec747,0x852338,0x20427a];
  const balls=Array.from({length:6},(_,i)=>{
    const mesh=new THREE.Mesh(sphere,new THREE.MeshStandardMaterial({color:colours[i%3],roughness:.36}));
    root.add(mesh);
    return {mesh,vx:0,vz:0,pocketed:false};
  });
  root.add(cue);
  balls.unshift({mesh:cue,vx:0,vz:0,pocketed:false});
  function reset(){
    cue.position.set(x,.894,z+.92);
    balls.slice(1).forEach(({mesh},i)=>mesh.position.set(x+((i<1?0:i<3?i-1.5:i-4)*.072),.894,z-.51-(i<1?0:i<3?1:2)*.063));
    balls.forEach(ball=>{ball.vx=0;ball.vz=0;ball.pocketed=false;ball.mesh.visible=true});
  }
  reset();
  const advance = clock(dt => roll(balls,x,z,dt));
  const strike=partyAction("billiards",()=>{
    advance.reset();
    reset(); balls[0].vz=-2.3; balls[0].vx=.013;
  });
  interact([1.58,.22,2.7],{x,y:.88,z},"Strike cue ball",2.6,p=>p.y<2.1,()=>strike());
  return (dt:number) => {
    if (balls.some(b => b.vx || b.vz)) advance(dt);
  };
}
