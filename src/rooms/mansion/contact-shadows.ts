import * as THREE from "three";
import { paint } from "../auditorium/tex";
import type { Batch } from "../auditorium/prop";

export function createContactShadows(batch: Batch) {
  const stamp = new THREE.PlaneGeometry(1, 1);
  const map = paint(96, 96, (c, w, h) => {
    const image = c.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const nx = Math.abs(2 * (x + .5) / w - 1), ny = Math.abs(2 * (y + .5) / h - 1);
      const radius = (nx ** 4 + ny ** 4) ** .25;
      const i = 4 * (x + y * w);
      image.data[i] = image.data[i + 1] = image.data[i + 2] = 255;
      image.data[i + 3] = Math.round(100 * (1 - THREE.MathUtils.smoothstep(radius, .23, .97)));
    }
    c.putImageData(image, 0, 0);
  });
  const material = new THREE.MeshBasicMaterial({
    color: 0x241b14, map, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  return (x: number, y: number, z: number, width: number, depth: number, yaw = 0) =>
    batch.add(stamp, material, [x, y + .003, z], [-Math.PI / 2, yaw, 0], [width, depth, 1]);
}
