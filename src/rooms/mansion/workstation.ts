import * as THREE from "three";
import {mattePolymer} from "./material-finishes.ts";
import { Batch, rboxG } from "../auditorium/prop";

const standby = new THREE.MeshBasicMaterial({color:0, fog:false, toneMapped:false});
const width = .598, height = width * 9 / 16;
let graphite:THREE.MeshStandardMaterial;
const bodyMaterial=()=>graphite??=mattePolymer(0x242833);
const alloy = new THREE.MeshPhysicalMaterial({ color: 0x41444b, roughness: .38,metalness: .92,clearcoat:.18,clearcoatRoughness:.43 });
const ruby = new THREE.MeshBasicMaterial({ color: 0xc51a32 });
const ventShadow=new THREE.MeshStandardMaterial({color:0x0d0e10,roughness:.98,metalness:0});

export function monitor(desk: Batch) {
  const graphite=bodyMaterial();
  const body = desk.frame(0, 1.19, -.20);
  body.add(rboxG(width+.012,height+.014,.024,.005),graphite,[0,0,.011]);
  body.add(rboxG(.35,.19,.042,.016),graphite,[0,0,-.017]);
  // Recessed black return below the small rear grille; real slat gaps
  // remain visible rather than a solid printed metal stripe.
  body.add(rboxG(.292,.084,.002,.001),ventShadow,[0,.034,-.0395]);
  body.add(rboxG(.046,.396,.043,.006),alloy,[0,-.197,-.062]);
  body.add(rboxG(.055,.024,.03,.004),graphite,[0,-.179,.011]);
  for (const side of [-1,1]) {
    body.add(rboxG(.023,.016,.285,.005),alloy,[side*.107,-.399,.027],[0,side*.87,0]);
    body.add(rboxG(.022,.014,.1,.004),graphite,[side*.024,-.4,-.097],[0,-side*.6,0]);
    body.rod([0,-.184,.027],[side*.014,-.175,.027],.0015,ruby);
    for(let j=0;j<10;j++) body.add(rboxG(.004,.066,.003,.001),alloy,[side*(.06+j*.01),.03,-.042],[0,0,-side*.24]);
  }
  const cord = new THREE.CatmullRomCurve3([[.08,-.08,-.038],[.076,-.11,-.084],[0,-.25,-.091],[0,-.377,-.11],[.15,-.395,-.21],[.18,-.58,-.232]].map(v=>new THREE.Vector3(...v)));
  body.add(new THREE.TubeGeometry(cord,28,.004,7),graphite,[0,0,0]);
  body.add(new THREE.PlaneGeometry(width,height),standby,[0,0,.024]);
}

export function buildWorkstation(desk: THREE.Group, camera: THREE.PerspectiveCamera, viewportHeight: () => number) {
  const graphite=bodyMaterial();
  const box = (parent: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(rboxG(w, h, d, .007), graphite);
    mesh.position.set(x, y, z);
    parent.add(mesh);
  };
  const batch = new Batch();
  monitor(batch);
  batch.flush(desk, "27-inch OLED");
  box(desk, .4, .022, .138, 0, .792, .18);
  box(desk, .068, .034, .118, .31, .8, .2);
  box(desk, .21, .47, .42, .91, .245, -.04);
  // Side exhaust panel belongs to the same existing tower enclosure; no
  // extra collision. The dark recess behind a short louvre bank has depth.
  const vents=new Batch(),back=vents.frame(.91,.27,-.251);
  back.add(rboxG(.145,.25,.003,.008),ventShadow,[0,0,0]);
  for(let i=-9;i<=9;i++)back.add(rboxG(.132,.006,.004,.001),graphite,[0,i*.012,-.004]);
  vents.flush(desk,"PC recessed exhaust");
  const p = new THREE.Vector3();
  return {
    q() {
      desk.updateWorldMatrix(true, false);
      const quad: number[][] = [];
      for (const [x, y] of [[-.5, .5], [.5, .5], [.5, -.5], [-.5, -.5]]) {
        p.set(x * width, 1.19 + y * height, -.176).applyMatrix4(desk.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
        if (p.z >= -camera.near) return null;
        p.applyMatrix4(camera.projectionMatrix);
        quad.push([(p.x + 1) * innerWidth / 2, (1 - p.y) * viewportHeight() / 2]);
      }
      return quad;
    },
  };
}
