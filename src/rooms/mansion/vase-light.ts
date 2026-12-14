import * as THREE from "three";
import { boxG, cylG } from "../auditorium/prop";
import { bakeFixture } from "./light-fixtures";
import { circuitGlow, type Kit } from "./kit";
import { STAIR } from "./layout";

// Share the medallion's origin so all of the suspension details stay on its axis.
export function buildVaseLight(root: THREE.Group, { batch, materials: m }: Kit) {
  const { x, z } = STAIR;
  const top = 8.57, bottom = 5.03;
  const frame = batch.frame(x, bottom, z);
  const opal = circuitGlow(new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1.59, .95, .47) }), "foyer");
  const inset = circuitGlow(new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.1, 1.46, .80) }), "foyer");
  const profile = [[.06,0],[.24,.13],[.48,.35],[.76,.70],[.98,1.07],[1.02,1.38],
    [.92,1.70],[.69,2.00],[.40,2.25],[.32,2.48],[.38,2.64],[.47,2.70]] as const;
  const curve = new THREE.SplineCurve(profile.map(([r,y]) => new THREE.Vector2(r,y)));
  const silhouette = curve.getPoints(52);
  const body = new THREE.LatheGeometry(silhouette,72);
  frame.add(body,opal,[0,0,0]);
  body.dispose();

  // Bronze ribs follow the shade, with polished collars at its neck and foot.
  for (let i=0;i<24;i++) {
    const angle = i * Math.PI / 12;
    const spine = new THREE.CatmullRomCurve3(profile.map(([r,y]) =>
      new THREE.Vector3((r+.021)*Math.cos(angle), y, (r+.021)*Math.sin(angle))));
    const rib = new THREE.TubeGeometry(spine,32,.018,6,false);
    frame.add(rib,i%3===0 ? m.brass : m.iron,[0,0,0]);
    rib.dispose();
  }
  for (const [r,y] of [[.25,.13],[.49,.35],[1.026,1.38],[.40,2.24],[.38,2.64],[.48,2.70]]) {
    const collar = new THREE.TorusGeometry(r,.026,8,64);
    frame.add(collar,m.brass,[0,y,0],[Math.PI/2,0,0]);
    collar.dispose();
  }
  const jewel = new THREE.OctahedronGeometry(.118,0);
  frame.add(jewel,inset,[0,-.11,0],[0,Math.PI/4,0],[.72,1.55,.72]);
  jewel.dispose();
  frame.add(cylG(.55,.55,.07,40), m.brass,[0,top-bottom,0]);
  frame.add(cylG(.41,.50,.11,40),m.iron,[0,top-bottom-.08,0]);
  frame.add(cylG(.41,.38,.10,40),m.brass,[0,2.69,0]);
  for (let i=0;i<4;i++) {
    const a = Math.PI*(.25+i*.5), dx = Math.cos(a), dz = Math.sin(a);
    frame.rod([dx*.35,top-bottom-.12,dz*.35],[dx*.33,2.736,dz*.33],.012,m.steel,8);
    frame.add(boxG(.085,.07,.075),m.brass,[dx*.35,top-bottom-.135,dz*.35],[0,a,0]);
  }

  // One suspended source supplies the halo; the tray handles the perimeter of the entrance.
  const lamp = bakeFixture(new THREE.PointLight(0xffdcad,49,10.3),"fixed");
  lamp.position.set(x,bottom+.52,z);
  root.add(lamp);
}
