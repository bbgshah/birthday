import * as THREE from "three";

import { Batch,cylG } from "./prop";
import { GUARD_H } from "./layout";
import type { Kit } from "./kit";

// Frameless glass guard from (x1, y1, z1) to (x2, y2, z2): a single clear two-sided pane `height` tall, upright on a
// slope, so it also guards the side stairs. A static mesh.
export function fence({ add, mats: m, parent }: Kit, x1: number, z1: number, y1: number, x2: number, z2: number, y2: number, height = GUARD_H) {
  const dx = x2 - x1, dz = z2 - z1, dy = y2 - y1, flat = Math.hypot(dx, dz);
  // Continuous rounded handrail and low shoe give the glass an edge in grazing light.
  const rail = new Batch();
  rail.rod([x1,y1+height,z1],[x2,y2+height,z2],.027,m.brass,12);
  rail.rod([x1,y1+.024,z1],[x2,y2+.024,z2],.034,m.base,8);
  // Frameless glass remains frameless: low shoe fixing collars and set
  // screws only, deliberately no vertical posts across the glazing.
  if(flat>.12){
    const count=Math.max(1,Math.ceil(flat/1.6)),length=Math.hypot(flat,dy),delta=.014/length;
    const line=(t:number):[number,number,number]=>[x1+dx*t,y1+dy*t+.024,z1+dz*t];
    for(let i=0;i<count;i++){
      const t=(i+.5)/count;
      rail.rod(line(t-delta),line(t+delta),.038,m.brass,10);
      const p=line(t);
      rail.add(cylG(.007,.007,.006,6),m.silver,[p[0]-dz/flat*.025,p[1]+.023,p[2]+dx/flat*.025]);
    }
  }
  rail.flush(parent,"Balustrade caps");
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(flat, dy); s.lineTo(flat, dy + height); s.lineTo(0, height); s.closePath();
  add(new THREE.ShapeGeometry(s), m.glass, x1, y1, z1).rotation.y = Math.atan2(-dz, dx);
}
