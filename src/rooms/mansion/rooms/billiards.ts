import * as THREE from "three";
import type { Interact, Kit } from "../kit";

export function buildBilliards(root: THREE.Group, { box, block, materials: m }: Kit, interact: Interact) {
  const x=7.55,z=4.8;
  const cloth=new THREE.MeshStandardMaterial({color:0x1f6250,roughness:.91});
  box(1.65,.25,2.85,[x,.72,z],m.walnut,.075);
  box(1.44,.045,2.66,[x,.835,z],cloth,.013);
  for (const side of [-1,1]) {
    box(.11,.095,2.85,[x+side*.772,.88,z],m.walnut,.028);
    box(1.65,.095,.11,[x,.88,z+side*1.37],m.walnut,.029);
    for(const end of [-1,1]) box(.21,.58,.21,[x+side*.58,.29,z+end*1.07],m.walnut,.034);
  }
  block(x,z,1.65,2.85,0,.95);
  const sphere=new THREE.SphereGeometry(.035,12,9);
  const cue=new THREE.Mesh(sphere,m.stone);
  const colours=[0xdec747,0x852338,0x20427a];
  const balls=Array.from({length:6},(_,i)=>{
    const mesh=new THREE.Mesh(sphere,new THREE.MeshStandardMaterial({color:colours[i%3],roughness:.36}));
    root.add(mesh);
    return {mesh,vx:0,vz:0};
  });
  root.add(cue);
  balls.unshift({mesh:cue,vx:0,vz:0});
  function reset(){
    cue.position.set(x,.894,z+.92);
    balls.slice(1).forEach(({mesh},i)=>mesh.position.set(x+(i%3-1)*.078,.894,z-.61-Math.floor(i/3)*.08));
    balls.forEach(ball=>{ball.vx=0;ball.vz=0});
  }
  reset();
  interact([1.58,.22,2.7],{x,y:.88,z},"Strike cue ball",2.6,p=>p.y<2.1,()=>{
    reset();balls[0].vz=-2.3;
  });
  return (dt:number)=>{
    for(const b of balls){
      if(Math.abs(b.vx)+Math.abs(b.vz)<.013)continue;
      const p=b.mesh.position;
      p.x+=b.vx*dt;p.z+=b.vz*dt;
      if(Math.abs(p.x-x)>.69){p.x=x+Math.sign(p.x-x)*.69;b.vx*=-.71}
      if(Math.abs(p.z-z)>1.27){p.z=z+Math.sign(p.z-z)*1.27;b.vz*=-.71}
      b.vx*=Math.exp(-dt*1.2);b.vz*=Math.exp(-dt*1.2);
    }
    for(let i=0;i<balls.length;i++)for(let j=i+1;j<balls.length;j++){
      const a=balls[i],b=balls[j],dx=b.mesh.position.x-a.mesh.position.x,dz=b.mesh.position.z-a.mesh.position.z;
      const d=Math.hypot(dx,dz);
      if(!d||d>=.07)continue;
      const nx=dx/d,nz=dz/d,impulse=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;
      if(impulse<=0)continue;
      a.vx-=impulse*nx;a.vz-=impulse*nz;b.vx+=impulse*nx;b.vz+=impulse*nz;
    }
  };
}
