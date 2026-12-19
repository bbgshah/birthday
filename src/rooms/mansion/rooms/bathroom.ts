import { sharedSwitch } from "../../../party-state";
import * as THREE from "three";
import { cylG } from "../../auditorium/prop";
import type { Interact, Kit } from "../kit";

export function buildBathroom(root: THREE.Group, { batch, box, block, materials: m }: Kit, interact: Interact) {
  const x=30.6, z=-6.5;
  box(.73, .8, 1.8, [x, .4, z], m.walnut, .04);
  box(.82, .085, 1.9, [x, .843, z], m.stone, .043);
  const porcelain = new THREE.MeshPhysicalMaterial({color:0xf5f1e9,roughness:.2,clearcoat:.6});
  const bowl = [[0,0],[.14,0],[.175,.012],[.208,.065],[.245,.149],[.24,.157],[.229,.156],[.197,.087],[.152,.04],[.026,.026],[0,.026]];
  batch.add(new THREE.LatheGeometry(bowl.map(([r,h])=>new THREE.Vector2(r,h)),48),porcelain,[x,.885,z]);
  batch.add(cylG(.027,.027,.006,20),m.steel,[x,.914,z]);
  for (const side of [-1,1]) {
    box(.033,.66,.842,[x-.369,.43,z+side*.432],m.walnut,.013);
    batch.rod([x-.412,.648,z+side*.2],[x-.412,.648,z+side*.59],.013,m.brass);
    for(const dz of [.2,.59]) batch.rod([x-.37,.648,z+side*dz],[x-.412,.648,z+side*dz],.009,m.brass);
  }
  for(let i=0;i<3;i++) box(.43,.062,.31,[x,.919+i*.065,z+.62],m.linen,.029);
  batch.add(cylG(.057,.057,.168,20),porcelain,[x,.969,z-.51]);
  batch.add(cylG(.018,.023,.074,12),m.brass,[x,1.076,z-.51]);
  batch.rod([x,1.115,z-.51],[x-.063,1.115,z-.51],.008,m.brass);
  batch.rod([x+.30,.89,z],[x+.30,1.19,z],.024,m.brass);
  batch.rod([x+.30,1.19,z],[x+.075,1.19,z],.023,m.brass);
  block(x,z,.84,1.9,0,1.05);
  const water=new THREE.Mesh(new THREE.CylinderGeometry(.012,.009,.265,12),m.glass);
  water.position.set(x+.075,1.05,z);
  water.visible=false;
  root.add(water);
  sharedSwitch("tap:bath",()=>water.visible,v=>water.visible=v);
  interact([.4,.55,.64],{x,y:1.04,z},"Basin tap",2.1,p=>p.y<2.2,()=>{water.visible=!water.visible});
  const showerX=28.8, showerZ=-8.6;
  box(1.4,.14,1.65,[showerX,.075,showerZ],m.stone,.047);
  box(1.42,2.33,.045,[showerX,1.24,showerZ-.825],m.glass);
  box(.045,2.33,1.65,[showerX-.7,1.24,showerZ],m.glass);
  batch.rod([showerX,.17,showerZ-.77],[showerX,2.296,showerZ-.77],.022,m.steel,16);
  batch.rod([showerX,2.296,showerZ-.77],[showerX,2.296,showerZ],.022,m.steel,16);
  batch.add(cylG(.185,.19,.042,36),m.hardware,[showerX,2.27,showerZ]);
  batch.add(cylG(.165,.165,.006,36),m.iron,[showerX,2.247,showerZ]);
  box(.33,.074,.086,[showerX,1.19,showerZ-.72],m.steel,.03);
  box(.53,.008,.092,[showerX,.149,showerZ-.57],m.iron);
  for(let i=-9;i<=9;i++) box(.016,.008,.085,[showerX+i*.027,.153,showerZ-.57],m.steel);
  block(showerX-.7,showerZ,.045,1.65,0,2.4);
  block(showerX,showerZ-.825,1.42,.045,0,2.4);
  batch.add(cylG(.23,.16,.36,24),m.stone,[30.8,.2,-8.94]);
  box(.44,.21,.56,[30.8,.43,-8.94],m.stone,.091);
  box(.42,.56,.24,[30.8,.56,-9.17],m.stone,.068);
  block(30.8,-8.94,.46,.56,0,.85);
}
