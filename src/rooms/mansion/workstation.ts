import * as THREE from "three";
import { rboxG } from "../auditorium/prop";

export const standby = new THREE.MeshBasicMaterial({color:0, fog:false, toneMapped:false});
export const DISPLAYS = [
  { x: 0, y: 1.19, z: -.20, width: .56, height: .35, yaw: 0 },
  { x: -.54, y: 1.19, z: -.17, width: .50, height: .3125, yaw: .2 },
  { x: .44, y: 1.22, z: -.17, width: .30, height: .48, yaw: -.22 },
];

export function buildWorkstation(desk: THREE.Group, camera: THREE.PerspectiveCamera, viewportHeight: () => number) {
  const graphite = new THREE.MeshStandardMaterial({ color: 0x171a21, roughness: .38, metalness: .4 });
  const box = (parent: THREE.Group, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(rboxG(w, h, d, .007), graphite);
    mesh.position.set(x, y, z);
    parent.add(mesh);
  };
  const panels = DISPLAYS.map(({ x, y, z, width, height, yaw }) => {
    const frame = new THREE.Group();
    frame.position.set(x, y, z);
    frame.rotation.y = yaw;
    desk.add(frame);
    box(frame, width + .026, height + .03, .045, 0, 0, 0);
    box(frame, .058, y - .78, .043, 0, (.78 - y) / 2, -.044);
    box(frame, .22, .02, .16, 0, .79 - y, -.015);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, height), standby);
    panel.position.z = .024;
    frame.add(panel);
    return panel;
  });
  box(desk, .4, .022, .138, 0, .792, .18);
  box(desk, .068, .034, .118, .31, .8, .2);
  box(desk, .21, .47, .42, .91, .245, -.04);
  const p = new THREE.Vector3();
  return {
    q(index = 0) {
      const panel = panels[index];
      const { width, height } = DISPLAYS[index];
      panel.updateWorldMatrix(true, false);
      const quad: number[][] = [];
      for (const [x, y] of [[-.5, .5], [.5, .5], [.5, -.5], [-.5, -.5]]) {
        p.set(x * width, y * height, 0).applyMatrix4(panel.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
        if (p.z >= -camera.near) return null;
        p.applyMatrix4(camera.projectionMatrix);
        quad.push([(p.x + 1) * innerWidth / 2, (1 - p.y) * viewportHeight() / 2]);
      }
      return quad;
    },
  };
}
