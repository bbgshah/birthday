import * as THREE from "three";
import { cylG } from "../../auditorium/prop";
import type { Interact, Kit } from "../kit";

export function buildBathroom(root: THREE.Group, { batch, box, block, materials: m }: Kit, interact: Interact) {
  const x=30.6, z=-6.5;
  box(.73, .8, 1.8, [x, .4, z], m.walnut, .04);
  box(.82, .085, 1.9, [x, .843, z], m.stone, .043);
  batch.add(cylG(.24,.18,.13,24),m.stone,[x,.94,z]);
  batch.rod([x+.30,.89,z],[x+.30,1.19,z],.024,m.brass);
  batch.rod([x+.30,1.19,z],[x+.075,1.19,z],.023,m.brass);
  block(x,z,.84,1.9,0,1.05);
  const water=new THREE.Mesh(new THREE.CylinderGeometry(.012,.019,.19,8),m.glass);
  water.position.set(x+.075,1.09,z);
  water.visible=false;
  root.add(water);
  interact([.4,.55,.64],{x,y:1.04,z},"Basin tap",2.1,p=>p.y<2.2,()=>{water.visible=!water.visible});
  const showerX=28.8, showerZ=-8.6;
  box(1.4,.14,1.65,[showerX,.075,showerZ],m.stone,.047);
  box(1.42,2.33,.045,[showerX,1.24,showerZ-.825],m.glass);
  box(.045,2.33,1.65,[showerX-.7,1.24,showerZ],m.glass);
  block(showerX-.7,showerZ,.045,1.65,0,2.4);
  block(showerX,showerZ-.825,1.42,.045,0,2.4);
  batch.add(cylG(.23,.16,.36,24),m.stone,[30.8,.2,-8.94]);
  box(.44,.21,.56,[30.8,.43,-8.94],m.stone,.091);
  box(.42,.56,.24,[30.8,.56,-9.17],m.stone,.068);
  block(30.8,-8.94,.46,.56,0,.85);
}
