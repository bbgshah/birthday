import * as THREE from "three";

import type { Bounds } from "./layout";

// Shared materials and mesh helpers. Everything added straight to `parent` is flagged static so the
// house's batching merges it; keep reusing these materials so batches stay small.
export function createKit(parent: THREE.Group) {
  const std = (color: number, roughness = .9, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const mats = {
    wall: std(0x35323a, .95),
    wood: std(0x5a4030, .7),
    fabric: std(0x3d3a46, 1),
    base: std(0x232127, .8),
    ceiling: std(0x1f1e24, .96),
    carpet: std(0x2c2224, .92),
    aisle: std(0x4a2f35, .92),
    controlFloor: std(0x1d1b20, .85),
    stage: std(0x3a2a20, .6),
    silver: std(0xcfd3d8, .24, .85),
    leather: std(0x6b1e2a, .55),
    dark: std(0x1a1a1d, .6, .3),
    panel: new THREE.MeshStandardMaterial({ color: 0x07080b, emissive: 0x04070c, roughness: .35, side: THREE.BackSide }),
    frame: new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: .6, side: THREE.BackSide }),
    glass: new THREE.MeshStandardMaterial({
      color: 0xbfd8e6, transparent: true, opacity: .2, roughness: .05, metalness: .1, depthWrite: false,
    }),
    tint: new THREE.MeshStandardMaterial({
      color: 0x20303a, transparent: true, opacity: .35, roughness: .05, metalness: .2, depthWrite: false,
    }),
    // Unlit emissive-looking materials: free to render, no real lights.
    lamp: new THREE.MeshBasicMaterial({ color: 0xe8cfa0 }),
    exit: new THREE.MeshBasicMaterial({ color: 0x2bd96a }),
  };

  function box(w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, to: THREE.Object3D = parent) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    if (to === parent) mesh.userData.st = 1;
    to.add(mesh);
    return mesh;
  }
  function slab(b: Bounds, y: number, m: THREE.Material, up = true) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(b.x2 - b.x1, b.z2 - b.z1), m);
    mesh.position.set((b.x1 + b.x2) / 2, y, (b.z1 + b.z2) / 2);
    mesh.rotation.x = up ? -Math.PI / 2 : Math.PI / 2;
    mesh.userData.st = 1;
    parent.add(mesh);
    return mesh;
  }
  return { parent, mats, box, slab };
}
export type Kit = ReturnType<typeof createKit>;
