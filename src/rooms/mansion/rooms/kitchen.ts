import * as THREE from "three";
import { cylG,rboxG,type V3 } from "../../auditorium/prop";
import type { Kit } from "../kit";
import {scaleMasonryUV} from "../../masonry-uv";
import {COUNTER_METRES_PER_TILE} from "../decorative-optics-model.ts";

export function buildKitchen({ batch, box, block, materials: m }: Kit) {
  const slab=(w:number,h:number,d:number,p:V3,r:number)=>{
    // Clone the cached rounded primitive; the aligned projection keeps
    // mineral grain, pores and roughness at the same metre scale on all
    // six counter slabs instead of stretching a whole map over each one.
    const g=rboxG(w,h,d,r).clone(),transform=new THREE.Matrix4().makeTranslation(...p);
    g.applyMatrix4(transform);scaleMasonryUV(g,transform,COUNTER_METRES_PER_TILE);
    batch.add(g,m.stone,[0,0,0]);g.dispose();
  };
  for (const z of [-8.55, -7.4, -6.25, -5.1, -3.95]) {
    box(.66, .86, 1.12, [4.57, .45, z], m.walnut, .035);
    slab(.76,.064,1.16,[4.57,.908,z],.024);
    box(.716,.018,1.118,[4.57,.876,z],m.rubber,.007);
    for (const y of [.24,.51,.76]) {
      box(.023,.228,1.079,[4.904,y,z],m.walnut,.009);
      for (const dz of [-.145,.145]) batch.rod([4.91,y,z+dz],[4.97,y,z+dz],.009,m.brass);
      batch.rod([4.97,y,z-.17],[4.97,y,z+.17],.011,m.brassRecess,12);
    }
  }
  block(4.57, -6.25, .76, 5.78, 0, 1.05);
  box(1.24, .84, 2.12, [7.5, .42, -7.48], m.walnut, .07);
  slab(1.45,.095,2.33,[7.5,.89,-7.48],.044);
  box(1.32,.019,2.21,[7.5,.837,-7.48],m.rubber,.008);
  box(.51, .024, .6, [7.5, .943, -7.84], m.iron, .012);
  for (const z of [-7.97, -7.71]) for (const x of [7.37, 7.63]) {
    batch.add(cylG(.096,.1,.015,32),m.steel,[x,.962,z]);
    batch.add(cylG(.087,.087,.011,32),m.iron,[x,.975,z]);
    batch.add(new THREE.TorusGeometry(.063,.003,5,32),m.hardware,[x,.981,z],[-Math.PI/2,0,0]);
  }
  // Slatted island end, oven face and controls.
  for (let i=-10;i<=10;i++) box(.032,.72,.026,[7.5+i*.054,.43,-6.412],m.walnut);
  box(.037,.63,1.17,[8.125,.44,-7.73],m.steel,.016);
  box(.017,.425,1.052,[8.149,.39,-7.73],m.iron,.007);
  box(.009,.326,.956,[8.16,.39,-7.73],m.visionGlass);
  for (const dz of [-.42,.42]) batch.rod([8.15,.57,-7.73+dz],[8.217,.57,-7.73+dz],.012,m.hardware);
  batch.rod([8.217,.57,-8.2],[8.217,.57,-7.26],.018,m.touchSteel,12);
  for (const dz of [-.45,-.3,.3,.45]) batch.add(cylG(.037,.037,.038,20),m.hardware,[8.16,.681,-7.73+dz],[0,0,Math.PI/2]);
  box(.012,.083,.29,[8.153,.68,-7.73],m.iron);
  box(.45,.025,.58,[7.52,.951,-6.95],m.walnut,.01);
  for(const end of [-1,1])box(.425,.015,.004,[7.52,.951,-6.95+end*.289],m.walnutEnd,.001);
  for (const [dx,dz] of [[-.07,0],[.075,-.072],[.035,.09]]) {
    batch.add(new THREE.SphereGeometry(.072,16,12),m.limestone,[7.52+dx,1.036,-6.95+dz]);
    batch.rod([7.52+dx,1.1,-6.95+dz],[7.53+dx,1.123,-6.95+dz],.004,m.walnut);
  }
  block(7.5, -7.48, 1.45, 2.33, 0, 1);
  box(.78, 1.94, .97, [5, .97, -9.28], m.iron, .05);
  for (const side of [-1,1]) {
    box(.042,1.262,.46,[5.397,1.271,-9.28+side*.236],m.polishedSteel,.018);
    batch.rod([5.449,1,-9.28+side*.063],[5.449,1.61,-9.28+side*.063],.015,m.touchSteel,12);
    for(const y of [1,1.61]) batch.rod([5.414,y,-9.28+side*.063],[5.449,y,-9.28+side*.063],.012,m.hardware);
  }
  box(.042,.548,.932,[5.397,.331,-9.28],m.polishedSteel,.018);
  block(5, -9.28, .78, .97, 0, 2);
}
