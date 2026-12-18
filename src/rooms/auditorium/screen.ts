import * as THREE from "three";

import { BACKDROP, CENTER, SCREEN } from "./layout";
import { createCinemaPlayer } from "./movie";
import type { Kit } from "./kit";
import { screenFixtures } from "../mansion/screen-light";

const segments = 40;

// Sweep the moulding around the unrolled picture, then bend it onto the
// screen cylinder. Every layer shares its neighbour's corner and edge samples.
function surround({ add, mats: m }: Kit) {
  const { radius, panelWidth, panelHeight, bottom } = SCREEN;
  const half = panelWidth / 2, height = panelHeight / 2;
  function contour(offset: number, depth: number) {
    const points: number[] = [];
    const r = radius - depth;
    function vertex(u: number, v: number) {
      points.push(-r * Math.cos(u/radius), v, r * Math.sin(u/radius));
    }
    for (let corner = 0; corner < 4; corner++) {
      const x = corner < 2 ? half : -half;
      const y = corner === 0 || corner === 3 ? -height : height;
      for (let i = 0; i <= 10; i++) {
        const t = (corner - 1 + i/10) * Math.PI/2;
        vertex(x + offset*Math.cos(t), y + offset*Math.sin(t));
      }
      if (corner === 1 || corner === 3) {
        for (let i = 1; i < segments; i++) vertex(x*(1-2*i/segments), Math.sign(y)*(height+offset));
      }
    }
    return points;
  }

  // Keep the inner lip behind the live video surface. The light is set
  // back between two raised brass edges, well outside the active picture.
  let previous = contour(0, radius - BACKDROP.radius);
  function strip(width: number, depth: number, material: THREE.Material) {
    const next = contour(width, depth);
    const count = next.length/3, indices: number[] = [], uv: number[] = [];
    for (let i = 0; i < count; i++) {
      const j = (i+1)%count;
      indices.push(i,j,i+count, j,j+count,i+count);
      uv.push(i/count,0);
    }
    for (let i = 0; i < count; i++) uv.push(i/count,1);
    if (material.side === THREE.BackSide) indices.reverse();
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute([...previous,...next],3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv,2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    add(geometry,material,CENTER.x,bottom+height,CENTER.z);
    previous = next;
  }
  strip(.001,.012,m.frame);
  strip(.065,.042,m.frame);
  strip(.125,.112,m.frame);
  strip(.145,.116,m.frame);
  strip(.157,.123,m.brass);
  strip(.174,.123,m.brass);
  strip(.181,.116,m.dark);
  strip(.211,.116,m.glow);
  strip(.218,.123,m.dark);
  strip(.23,.123,m.brass);
  strip(.244,.113,m.brass);
  strip(.27,.09,m.base);
  strip(.285,.063,m.base);
  strip(.295,.028,m.dark);
  strip(.295,radius-BACKDROP.radius,m.dark);
}

export function buildScreen(kit: Kit) {
  const { radius, panelWidth, panelHeight, bottom } = SCREEN;
  const arc = panelWidth / radius;
  const panel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius,radius,panelHeight,segments,1,true,-Math.PI/2-arc/2,arc),
    kit.mats.panel,
  );
  panel.name = "Auditorium screen panel";
  panel.position.set(CENTER.x,bottom+panelHeight/2,CENTER.z);
  kit.parent.add(panel);
  surround(kit);
  screenFixtures(kit.parent);
  return createCinemaPlayer(panel);
}
