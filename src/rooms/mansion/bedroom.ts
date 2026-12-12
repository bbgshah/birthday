import * as THREE from "three";
import { Batch, rboxG } from "../auditorium/prop";
import { paint } from "../auditorium/tex";

export function bedroomLinen() {
  const linen = paint(128, 128, (context, w, h) => {
    context.fillStyle = "#c6b7a3";
    context.fillRect(0, 0, w, h);
    context.strokeStyle = "rgba(250,242,217,.35)";
    for (let x = 0; x < w; x += 4) context.strokeRect(x, 0, 1, h);
    context.strokeStyle = "rgba(92,75,68,.29)";
    for (let y = 0; y < h; y += 4) context.strokeRect(0, y, w, 1);
  });
  linen.wrapS = linen.wrapT = THREE.RepeatWrapping;
  return linen;
}

export const BEDROOM_NORTH_WINDOW = [-1.2, 1.2, .78, 2.97] as const;
export const BEDROOM_STUDY_WINDOW = [-.955, 2.195, .5, 2.99] as const;

export function buildBedroomWindow(parent: THREE.Group, opening: readonly number[], glazed: boolean) {
  const [left, right, sill, top] = opening;
  const width = right - left, height = top - sill;
  const frame = new THREE.MeshStandardMaterial({ color: 0x403c36, roughness: .38, metalness: .54 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xece1cf, roughness: .54 });
  const batch = new Batch();
  for (const x of [left, (left + right) / 2, right]) {
    batch.add(rboxG(.055, height + .06, .10, .013), frame, [x, (top + sill) / 2, -.015]);
  }
  for (const y of [top, sill]) {
    batch.add(rboxG(width + .11, .061, .12, .014), frame, [(left + right) / 2, y, -.015]);
  }
  batch.add(rboxG(width + .22, .092, .32, .026), stone, [(left + right) / 2, sill - .04, -.024]);
  if (glazed) {
    const glass = new THREE.MeshStandardMaterial({ color: 0xb7d3d8, roughness: .17, opacity: .14,
      transparent: true, depthWrite: false, side: THREE.DoubleSide });
    batch.add(new THREE.PlaneGeometry(width, height), glass, [(left + right) / 2, (top + sill) / 2, -.065]);
  }
  batch.flush(parent, "L1 window frame");
}

export function buildBedroomTrim(parent: THREE.Scene, opening: readonly number[]) {
  const batch = new Batch();
  const ivory = new THREE.MeshStandardMaterial({ color: 0xece1cf, roughness: .67 });
  const inset = Object.assign(new THREE.MeshPhysicalMaterial({ color: 0xc0ae95, map: bedroomLinen(), roughness: .9 }), { userData: { fabric: 1 } });
  const bronze = new THREE.MeshStandardMaterial({ color: 0x9e784f, roughness: .37, metalness: .65 });

  for (const angle of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const at = (x: number, y: number, depth = 3.965): [number, number, number] =>
      [x * Math.cos(angle) - depth * Math.sin(angle), y, -depth * Math.cos(angle) - x * Math.sin(angle)];
    const rotation: [number, number, number] = [0, angle, 0];
    for (const [y, h, d] of [[3.17, .07, .11], [3.115, .06, .075], [3.061, .025, .06]]) {
      batch.add(rboxG(8, h, d, .012), ivory, at(0, y), rotation);
    }
    const spans = angle === Math.PI ? [[-4, -opening[1]], [-opening[0], 4]] : [[-4, 4]];
    for (const [a, b] of spans) {
      batch.add(rboxG(b - a - .03, .19, .075, .012), ivory, at((a + b) / 2, .096), rotation);
      batch.add(rboxG(b - a - .03, .046, .09, .011), ivory, at((a + b) / 2, .185), rotation);
    }
    if (angle !== 0 && angle !== Math.PI * 1.5) continue;
    for (const x of angle === 0 ? [-2.56, 2.56] : [-2.56]) {
      batch.add(rboxG(2.33, 2.64, .083, .046), ivory, at(x, 1.65), rotation);
      batch.add(rboxG(2.18, 2.48, .082, .05), inset, at(x, 1.65, 3.918), rotation);
      for (const offset of [-1.116, 1.116]) {
        batch.add(rboxG(.011, 2.52, .018, .005), bronze, at(x + offset, 1.65, 3.88), rotation);
      }
    }
  }
  batch.flush(parent, "L1 upholstery and moulding");
}
