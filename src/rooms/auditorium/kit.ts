import * as THREE from "three";

import type { Bounds } from "./layout";
import { brushedMetalTexture, carpetTexture, fabricTexture, leatherTexture, paint, plasterTexture, woodTexture } from "./tex";

// Shared materials and mesh helpers. Everything added straight to `parent` is flagged static so the
// house's batching merges it; keep reusing these materials so batches stay small.
// Round perforated speaker grill with a silver rim.
const grillTexture = () => paint(256, 256, c => {
  c.fillStyle = "#15171b"; c.fillRect(0, 0, 256, 256);
  const dot = (r: number, col: string, x = 128, y = 128) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  dot(127, "#aeb4bc"); dot(117, "#22252b");
  for (let y = -104; y <= 104; y += 12) {
    for (let x = -104 + ((y / 12) & 1) * 6; x <= 104; x += 12) if (x * x + y * y <= 104 * 104) dot(3.4, "#050608", 128 + x, 128 + y);
  }
  dot(20, "#8d939b"); dot(15, "#2d3037");
});
// Two walnut slat tones with dark gaps; repeated around the backdrop.
const slatTexture = () => {
  const t = paint(128, 64, c => {
    c.fillStyle = "#120d0a"; c.fillRect(0, 0, 128, 64);
    ([[4, "#5a4030", "#4a3226"], [68, "#3b2a21", "#2f221b"]] as const).forEach(([x, a, b]) => {
      const g = c.createLinearGradient(x, 0, x + 56, 0); g.addColorStop(0, a); g.addColorStop(1, b);
      c.fillStyle = g; c.fillRect(x, 0, 56, 64);
      c.fillStyle = "rgba(255,255,255,.05)";
      for (let i = 0; i < 6; i++) c.fillRect(x + 6 + i * 9, 0, 1, 64);
    });
  });
  t.wrapS = THREE.RepeatWrapping; t.repeat.x = 48;
  return t;
};

const roundedBoxes = new Map<string, THREE.BufferGeometry>();
export function roundedBoxGeometry(w: number, h: number, d: number, radius = .04) {
  const r = Math.min(radius, w * .49, h * .49, d * .49);
  const key = [w, h, d, r].map(v => v.toFixed(4)).join("|");
  const cached = roundedBoxes.get(key);
  if (cached) return cached;
  const geometry = new THREE.BoxGeometry(2, 2, 2, 6, 6, 6);
  const positions = geometry.getAttribute("position") as THREE.BufferAttribute;
  const normals = geometry.getAttribute("normal") as THREE.BufferAttribute;
  const uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
  const corners = [-1, -1, -1, 0, 1, 1, 1];
  const offsets = [-1, -.5, 0, 0, 0, .5, 1];
  const ax = w / 2 - r, ay = h / 2 - r, az = d / 2 - r;
  for (let i = 0; i < positions.count; i++) {
    const ix = Math.round(3 * (positions.getX(i) + 1));
    const iy = Math.round(3 * (positions.getY(i) + 1));
    const iz = Math.round(3 * (positions.getZ(i) + 1));
    let nx = offsets[ix], ny = offsets[iy], nz = offsets[iz];
    const length = Math.hypot(nx, ny, nz) || 1;
    nx /= length; ny /= length; nz /= length;
    const x = corners[ix] * ax + nx * r, y = corners[iy] * ay + ny * r, z = corners[iz] * az + nz * r;
    // Reproject after rounding. The original box UVs put a third of the texture on each tiny bevel.
    const faceX = normals.getX(i), faceY = normals.getY(i), faceZ = normals.getZ(i);
    if (faceX) uv.setXY(i, .5 - faceX * z / d, .5 + y / h);
    else if (faceY) uv.setXY(i, .5 + x / w, .5 - faceY * z / d);
    else uv.setXY(i, .5 + faceZ * x / w, .5 + y / h);
    positions.setXYZ(i, x, y, z);
    normals.setXYZ(i, nx, ny, nz);
  }
  positions.needsUpdate = normals.needsUpdate = uv.needsUpdate = true;
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  roundedBoxes.set(key, geometry);
  return geometry;
}

export function createKit(parent: THREE.Group) {
  const std = (color: number, roughness = .9, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const mats = {
    wall: std(0x35323a, .95),
    wood: std(0x5a4030, .7),
    fabric: std(0x3d3a46, 1),
    base: std(0x232127, .8),
    ceiling: new THREE.MeshPhysicalMaterial({ color: 0x71452d, roughness: .32, clearcoat: .32, clearcoatRoughness: .31 }),
    carpet: std(0x2c2224, .92),
    aisle: std(0x4a2f35, .92),
    controlFloor: std(0x1d1b20, .85),
    deck: std(0x2a2125, .65),
    silver: std(0xd0d1d4, .32, .9),                 // same brushed steel as the balcony fence
    leather: new THREE.MeshPhysicalMaterial({ color: 0x6b1e2a, roughness: .5, clearcoat: .16, clearcoatRoughness: .72 }),
    dark: std(0x1a1a1d, .6, .3),
    panel: new THREE.MeshStandardMaterial({ color: 0x07080b, emissive: 0x04070c, roughness: .35, side: THREE.BackSide }),
    frame: new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: .6, side: THREE.BackSide }),
    // Clear tinted glass with a smooth surface for the auditorium reflection probe.
    glass: new THREE.MeshStandardMaterial({
      color: 0xc6dce5, transparent: true, opacity: .24, roughness: .13, depthWrite: false, side: THREE.DoubleSide,
    }),
    polishedSteel: std(0xcbd2d9, .16, .83),
    slats: new THREE.MeshStandardMaterial({ map: slatTexture(), roughness: .85, side: THREE.BackSide }),
    grill: new THREE.MeshStandardMaterial({ map: grillTexture(), roughness: .5, metalness: .55 }),
    // Two-sided solids for the fan stairs and the wall under the screen (built from custom geometry, see under.ts).
    solid: new THREE.MeshStandardMaterial({ color: 0x2a2125, roughness: .65, side: THREE.DoubleSide }),
    underWall: new THREE.MeshStandardMaterial({ color: 0x232127, roughness: .8, side: THREE.DoubleSide }),
    silverBoth: new THREE.MeshStandardMaterial({ color: 0xd0d1d4, roughness: .32, metalness: .9, side: THREE.DoubleSide }),
    // Unlit emissive-looking materials: free to render, no real lights.
    lamp: new THREE.MeshBasicMaterial({ color: 0xe8cfa0 }),
    exit: new THREE.MeshBasicMaterial({ color: 0x2bd96a }),
    glow: new THREE.MeshBasicMaterial({ color: 0xbfe3ff, side: THREE.BackSide }),
  };

  // Surface detail on the existing materials: cinema carpet and wood grain. (No bump maps on bevelled or tall props: their UVs
  // are in metres, which streaked the seats, and the weave shimmered on the long panels.)
  mats.ceiling.map = woodTexture();
  mats.carpet.map = mats.carpet.bumpMap = carpetTexture(22 / 1.4, 19 / 1.4);
  mats.aisle.map = mats.aisle.bumpMap = carpetTexture(4.1 / 1.4, 19 / 1.4);
  mats.carpet.bumpScale = mats.aisle.bumpScale = .6;
  mats.wood.map = woodTexture();
  mats.wall.bumpMap = plasterTexture(); mats.wall.bumpScale = .045;
  mats.fabric.bumpMap = fabricTexture(); mats.fabric.bumpScale = .055;
  mats.leather.bumpMap = leatherTexture(); mats.leather.bumpScale = .03;
  const brushed = brushedMetalTexture();
  mats.silver.bumpMap = mats.silverBoth.bumpMap = brushed;
  mats.silver.bumpScale = mats.silverBoth.bumpScale = .018;

  function box(w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, to: THREE.Object3D = parent) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    if (to === parent) mesh.userData.st = 1;
    to.add(mesh);
    return mesh;
  }
  function rbox(w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, radius = .04, to: THREE.Object3D = parent) {
    const mesh = new THREE.Mesh(roundedBoxGeometry(w, h, d, radius).clone(), m);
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
  // Curved helpers around a focal point `c`. All static, so they batch with the rest of the room.
  const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.userData.st = 1;
    parent.add(mesh);
    return mesh;
  };
  const segs = (len: number, r: number) => Math.max(8, Math.ceil((len * r) / .35));
  // Flat annular sector. Up-facing: polar angle t = π + φ (φ measured from the -x axis); down-facing: t is the plain xz polar angle.
  function ring(c: { x: number; z: number }, r1: number, r2: number, y: number, t0: number, len: number, m: THREE.Material, down: boolean) {
    const g = new THREE.RingGeometry(r1, r2, segs(len, r2), 1, t0, len);
    g.rotateX(down ? Math.PI / 2 : -Math.PI / 2);
    return add(g, m, c.x, y, c.z);
  }
  // Vertical cylinder section of radius r; t0 is three's thetaStart (-π/2 + φ is the same arc as the screen).
  function band(c: { x: number; z: number }, r: number, h: number, y: number, t0: number, len: number, m: THREE.Material) {
    return add(new THREE.CylinderGeometry(r, r, h, segs(len, r), 1, true, t0, len), m, c.x, y, c.z);
  }
  // Round plate facing down (ceiling speaker grills).
  function disc(x: number, y: number, z: number, r: number, m: THREE.Material) {
    const g = new THREE.CircleGeometry(r, 24);
    g.rotateX(Math.PI / 2);
    return add(g, m, x, y, z);
  }
  return { parent, mats, box, rbox, slab, add, ring, band, disc };
}
export type Kit = ReturnType<typeof createKit>;
