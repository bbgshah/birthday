import * as THREE from "three";

import { bakeFixture } from "../mansion/light-fixtures";
import { buildSlider } from "./door";
import { DOME, GALLERY, GALLERY_Z, LOWER_BAYS, COVERS, FRONT_X, PIANO, DECK_Y as H } from "./layout";
import type { Kit } from "./kit";

export function buildCovers(kit:Kit, glass: THREE.Material) {
  const { parent, box, rbox, slab, mats: m }=kit;
  const height = H - .22, base = .06, thick = .045;
  for (const [x1, z1, x2, z2] of COVERS) {
    const alongX = Math.abs(x2 - x1) >= Math.abs(z2 - z1), len = alongX ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
    box(alongX ? len : thick, height, alongX ? thick : len, cx, base + height / 2, cz, glass);
    for (const y of [base - .02, base + height + .02]) rbox(alongX ? len : .07, .05, alongX ? .07 : len, cx, y, cz, m.brass, .012);
    const n = Math.max(1, Math.round(len / 2.2));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      rbox(.06, height + .1, .06, alongX ? Math.min(x1, x2) + len * t : cx, base + height / 2, alongX ? cz : Math.min(z1, z2) + len * t, m.brass, .015);
    }
  }
  for (const r of LOWER_BAYS) slab(r, .004, m.controlFloor);
  const lights: [number, number, number][] = [
    [(LOWER_BAYS[0].x1 + LOWER_BAYS[0].x2) / 2, 2.6, (LOWER_BAYS[0].z1 + LOWER_BAYS[0].z2) / 2],
    [(LOWER_BAYS[1].x1 + LOWER_BAYS[1].x2) / 2, 2.6, (LOWER_BAYS[1].z1 + LOWER_BAYS[1].z2) / 2],
    [(FRONT_X + LOWER_BAYS[0].x1) / 2, 2.5, 4.4], [PIANO.x - .2, 1.9, PIANO.z + 1.1],
  ];
  for (const [x, y, z] of lights) {
    const light = bakeFixture(new THREE.PointLight(0xffdfbd, 9, 7), "fixed");
    light.position.set(x, y, z);
    parent.add(light);
  }

  const entry=buildSlider(kit,{
    x:GALLERY.doorX,z:GALLERY_Z-.07,width:1.7,height:2.44,axis:"x",leaves:1,slide:-1,
    name:"Piano gallery entrance",
    floor:0, near:p=>p.y>.1 && p.y<2.9 && Math.abs(p.x-GALLERY.doorX)<1.2 && Math.abs(p.z-GALLERY_Z)<1.65,
  });
  box(1.7,height-2.44,thick,GALLERY.doorX,2.44+(height-2.44)/2,GALLERY_Z,glass);
  rbox(1.75,.055,.09,GALLERY.doorX,2.46,GALLERY_Z,m.brass,.01);

  // Two walk-through openings face the approach and the right-hand return aisle.
  const {x,z,r,opening}=DOME, spring=1.89;
  const dome=new THREE.SphereGeometry(1,48,12,0,Math.PI*2,0,Math.PI/2);
  dome.scale(r,.48,r);
  kit.add(dome,glass,x,spring,z);
  for(const [start,end] of [[opening,Math.PI/2-opening],[Math.PI/2+opening,2*Math.PI-opening]]) {
    kit.band(DOME,r,spring,spring/2,Math.PI/2+start,end-start,glass);
    for(const a of [start,end]) rbox(.045,spring,.045,x+r*Math.cos(a),spring/2,z-r*Math.sin(a),m.brass,.009);
  }
  kit.band(DOME,r+.008,.034,spring,0,2*Math.PI,m.brass);
  return entry;
}
