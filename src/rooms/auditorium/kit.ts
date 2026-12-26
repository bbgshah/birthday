import { broadloom } from "./finishes";
import { silverSteel } from "./silver";
import { GeometryCache,geometryByteSize } from "../geometry-cache.ts";
import * as THREE from "three";

import type { Bounds } from "./layout";
import { leatherSurface, woodSurface } from "./tex";
import {CARPET_TILE_METRES,carpetUV} from "./carpet-surface.ts";
import {isMobileScreen} from "../../video-render";

// Shared materials and mesh helpers. Everything added straight to `parent` is flagged static so the
// house's batching merges it; keep reusing these materials so batches stay small.
const roundedBoxes = new GeometryCache<THREE.BufferGeometry>(2*1024*1024,256);
export const roundedGeometryCacheStats=()=>roundedBoxes.stats();
export const releaseRoundedGeometryCache=()=>roundedBoxes.clear();
export function roundedBoxGeometry(w: number, h: number, d: number, radius = .04) {
  const r = Math.min(radius, w * .49, h * .49, d * .49);
  const key = [w, h, d, r].map(v => v.toFixed(4)).join("|");
  const cached = roundedBoxes.get(key);
  if (cached) return cached;
  // The flat span between bevels only needs its two endpoints.
  const segments = 5;
  const geometry = new THREE.BoxGeometry(2, 2, 2, segments, segments, segments);
  const positions = geometry.getAttribute("position") as THREE.BufferAttribute;
  const normals = geometry.getAttribute("normal") as THREE.BufferAttribute;
  const uv = geometry.getAttribute("uv") as THREE.BufferAttribute;
  const corners = [-1, -1, -1, 1, 1, 1];
  const offsets = [-1, -.5, 0, 0, .5, 1];
  const ax = w / 2 - r, ay = h / 2 - r, az = d / 2 - r;
  for (let i = 0; i < positions.count; i++) {
    const ix = Math.round(segments * .5 * (positions.getX(i) + 1));
    const iy = Math.round(segments * .5 * (positions.getY(i) + 1));
    const iz = Math.round(segments * .5 * (positions.getZ(i) + 1));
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
  roundedBoxes.set(key,geometry,geometryByteSize(geometry));
  return geometry;
}

export function createKit(parent: THREE.Group, stone: THREE.MeshStandardMaterial) {
  const std = (color: number, roughness = .9, metalness = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const mobile=isMobileScreen(navigator);
  const pile=(color:number,roughness:number)=>mobile?std(color,roughness):new THREE.MeshPhysicalMaterial({color,roughness,sheen:.26,sheenColor:new THREE.Color(color).lerp(new THREE.Color(0xb79e84),.38),sheenRoughness:.90});
  const mats = {
    stone: stone.clone(),
    brass: std(0x956e4b, .34, .67),
    wall: std(0x2e1c17, .79),
    wood: std(0x42271e, .63),
    base: std(0x2b1914, .73),
    ceiling: new THREE.MeshPhysicalMaterial({ color: 0x291b17, roughness: .77, clearcoat: .08, clearcoatRoughness: .5 }),
    carpet: pile(0x372824, .96),
    controlFloor: std(0x30221c, .89),
    deck: pile(0x402a21, .87),
    silver: silverSteel(),
    leather: new THREE.MeshPhysicalMaterial({ color: 0x3d201c, roughness: .5, clearcoat: .16, clearcoatRoughness: .72 }),
    dark: std(0x1a1a1d, .6, .3),
    panel: new THREE.MeshPhysicalMaterial({ color: 0x050608, roughness: .19, clearcoat: 1, clearcoatRoughness: .13, side: THREE.BackSide }),
    // Clear tinted glass with a smooth surface for the auditorium reflection probe.
    glass: new THREE.MeshStandardMaterial({
      color: 0xd9c8b0, transparent: true, opacity: .17, roughness: .13, depthWrite: false, side: THREE.DoubleSide,
    }),
    backdrop: new THREE.MeshStandardMaterial({ color: 0x301d19, roughness: .78, side: THREE.BackSide }),
    // Two-sided solids for the fan stairs and the wall under the screen (built from custom geometry, see under.ts).
    solid: new THREE.MeshStandardMaterial({ color: 0x41291f, roughness: .72, side: THREE.DoubleSide }),
    underWall: new THREE.MeshStandardMaterial({ color: 0x321f19, roughness: .82, side: THREE.DoubleSide }),
    // Unlit emissive-looking materials: free to render, no real lights.
    lamp: new THREE.MeshBasicMaterial({ color: 0xffce95 }),
    glow: new THREE.MeshBasicMaterial({ color: 0xffbf80, side: THREE.BackSide }),
  };

  // Soft indirect bounce for faces turned away from the directional fixture probes.
  // Keep the screen and studio electronics outside the architectural palette.
  for (const surface of [mats.wall, mats.wood, mats.base, mats.ceiling, mats.deck,
    mats.carpet, mats.backdrop, mats.solid, mats.underWall, mats.leather, mats.stone, mats.brass,
    mats.silver]) {
    surface.emissive.copy(surface.color).multiplyScalar(surface.metalness > .4 ? .22 : .105);
  }
  // Only the glossy finishes took the screen's reflection (see mansion/reflections.ts). The dark timber, plaster and
  // deck are rougher than its cut-off, so they opt in here with a soft wall-style reflection.
  for (const surface of [mats.wall, mats.base, mats.ceiling, mats.backdrop, mats.solid, mats.underWall, mats.deck, mats.controlFloor]) {
    surface.userData.cinemaReflection = "wall";
  }
  for (const surface of [mats.wood, mats.leather]) surface.userData.cinemaReflection = "satin";
  mats.panel.userData.cinemaReflection = "glass";
  const timber = woodSurface();
  mats.wood.map = mats.wall.map = mats.backdrop.map = timber.color;
  mats.backdrop.bumpMap = mats.backdrop.roughnessMap = timber.linear;
  mats.backdrop.bumpScale = .006;
  mats.backdrop.roughness = Math.min(1,mats.backdrop.roughness/.84);
  const carpet=broadloom();
  for(const surface of [mats.carpet,mats.deck]){
    surface.map=carpet.color;surface.bumpMap=surface.roughnessMap=carpet.linear;
    surface.bumpScale=.0032;surface.userData.carpetTile=CARPET_TILE_METRES;
  }
  for (const finish of [mats.wood, mats.wall, mats.ceiling, mats.base, mats.controlFloor]) {
    finish.map = timber.color;
    finish.bumpMap = finish.roughnessMap = timber.linear;
    finish.bumpScale = .006;
    finish.roughness = Math.min(1,finish.roughness/.84);
  }
  const upholstery=leatherSurface();
  mats.leather.map=upholstery.color;
  mats.leather.bumpMap=mats.leather.roughnessMap=upholstery.linear;
  mats.leather.bumpScale=.0055;
  mats.leather.roughness=.56;

  function metricCarpet(g:THREE.BufferGeometry,m:THREE.Material,x:number,y:number,z:number){
    const tile=m.userData.carpetTile;
    if(typeof tile!=="number")return g;
    const pos=g.getAttribute("position"),normal=g.getAttribute("normal"),uv=g.getAttribute("uv");
    for(let i=0;i<uv.count;i++)uv.setXY(i,...carpetUV(x+pos.getX(i),y+pos.getY(i),z+pos.getZ(i),normal.getX(i),normal.getY(i),normal.getZ(i),tile));
    uv.needsUpdate=true;return g;
  }
  function box(w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, to: THREE.Object3D = parent) {
    const mesh = new THREE.Mesh(metricCarpet(new THREE.BoxGeometry(w,h,d),m,x,y,z), m);
    mesh.position.set(x, y, z);
    if (to === parent) mesh.userData.st = 1;
    to.add(mesh);
    return mesh;
  }
  function rbox(w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, radius = .04, to: THREE.Object3D = parent) {
    const mesh = new THREE.Mesh(metricCarpet(roundedBoxGeometry(w, h, d, radius).clone(),m,x,y,z), m);
    mesh.position.set(x, y, z);
    if (to === parent) mesh.userData.st = 1;
    to.add(mesh);
    return mesh;
  }
  function slab(b: Bounds, y: number, m: THREE.Material, up = true) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(b.x2 - b.x1, b.z2 - b.z1), m);
    mesh.position.set((b.x1 + b.x2) / 2, y, (b.z1 + b.z2) / 2);
    mesh.rotation.x = up ? -Math.PI / 2 : Math.PI / 2;
    if(typeof m.userData.carpetTile==="number"){
      const pos=mesh.geometry.getAttribute("position"),uv=mesh.geometry.getAttribute("uv"),tile=m.userData.carpetTile;
      for(let i=0;i<uv.count;i++)uv.setXY(i,...carpetUV(mesh.position.x+pos.getX(i),y,mesh.position.z+(up?-pos.getY(i):pos.getY(i)),0,up?1:-1,0,tile));
      uv.needsUpdate=true;
    }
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
  // Flat down-facing ring around a focal point `c` (ceiling fixtures).
  function ring(c: { x: number; z: number }, r1: number, r2: number, y: number, m: THREE.Material) {
    const g = new THREE.RingGeometry(r1, r2, segs(Math.PI * 2, r2));
    g.rotateX(Math.PI / 2);
    return add(g, m, c.x, y, c.z);
  }
  // Vertical cylinder section of radius r; t0 is three's thetaStart (-π/2 + φ is the same arc as the screen).
  function band(c: { x: number; z: number }, r: number, h: number, y: number, t0: number, len: number, m: THREE.Material) {
    return add(new THREE.CylinderGeometry(r, r, h, segs(len, r), 1, true, t0, len), m, c.x, y, c.z);
  }
  return { parent, mats, box, rbox, slab, add, ring, band };
}
export type Kit = ReturnType<typeof createKit>;
