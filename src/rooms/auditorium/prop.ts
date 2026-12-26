import * as THREE from "three";

import { AUDITORIUM } from "./layout";
import { roundedBoxGeometry,roundedGeometryCacheStats,releaseRoundedGeometryCache } from "./kit";
import { GeometryCache,geometryByteSize } from "../geometry-cache.ts";
import { scaleMasonryUV } from "../masonry-uv";
import { harpTexture, leatherSurface, woodSurface } from "./tex";

export type V3 = [number, number, number];
// Origin of the hall `contents` group in world space; props are authored relative to it.
export const OX = AUDITORIUM.x, OZ = AUDITORIUM.z;

// ---- Geometry cache: identical shapes share one buffer until they are merged. ----
const cache = new GeometryCache<THREE.BufferGeometry>(1024*1024,256);
export function geometryCacheStats(){
  return {primitive:cache.stats(),rounded:roundedGeometryCacheStats()};
}
export function releaseStaticGeometryCaches(){
  return {primitive:cache.clear(),rounded:releaseRoundedGeometryCache()};
}
function geo(key: string, make: () => THREE.BufferGeometry) {
  let g = cache.get(key);
  if (!g) cache.set(key,(g=make()),geometryByteSize(g));
  return g;
}
export const boxG = (w: number, h: number, d: number) => geo(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
export const cylG = (rt: number, rb: number, h: number, s = 16) => geo(`c${rt}|${rb}|${h}|${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
// Fully rounded cuboid, shared with the architectural kit so furniture catches highlights like L1's soft-edge geometry.
export const rboxG = (w: number, h: number, d: number, r = .02) =>
  roundedBoxGeometry(w,h,d,r);

export function mergeGeometries(list: THREE.BufferGeometry[]) {
  let vc = 0, ic = 0;
  for (const g of list) { const n = g.getAttribute("position").count; vc += n; ic += g.index ? g.index.count : n; }
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2);
  const idx = vc > 65535 ? new Uint32Array(ic) : new Uint16Array(ic);
  let v = 0, i = 0;
  for (const g of list) {
    const p = g.getAttribute("position"), n = g.getAttribute("normal"), t = g.getAttribute("uv");
    pos.set(p.array as ArrayLike<number>, v * 3);
    if (n) nor.set(n.array as ArrayLike<number>, v * 3);
    if (t) uv.set(t.array as ArrayLike<number>, v * 2);
    if (g.index) for (let k = 0; k < g.index.count; k++) idx[i++] = g.index.getX(k) + v;
    else for (let k = 0; k < p.count; k++) idx[i++] = v + k;
    v += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

// ---- Static batching. Every prop is added to a Batch; flush() bakes them into one mesh per material. ----
const UP = new THREE.Vector3(0, 1, 0);
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _d = new THREE.Vector3();
export class Batch {
  constructor(private by = new Map<THREE.Material, THREE.BufferGeometry[]>(), private base = new THREE.Matrix4()) {}
  // A child frame placed at (x, y, z), turned by `ry` about y and then pitched by `rx`; shares this batch's buckets.
  frame(x: number, y: number, z: number, ry = 0, rx = 0) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, "YXZ")), new THREE.Vector3(1, 1, 1));
    return new Batch(this.by, this.base.clone().multiply(m));
  }
  add(g: THREE.BufferGeometry, mat: THREE.Material, p: V3, r: V3 = [0, 0, 0], s: V3 | number = 1) {
    const k: V3 = typeof s === "number" ? [s, s, s] : s;
    this.place(g, mat, new THREE.Matrix4().compose(_p.set(p[0], p[1], p[2]), _q.setFromEuler(_e.set(r[0], r[1], r[2], "YXZ")), _s.set(k[0], k[1], k[2])));
  }
  // Thin cylinder between two points.
  rod(a: V3, b: V3, r: number, mat: THREE.Material, seg = 6) {
    _d.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = _d.length();
    _q.setFromUnitVectors(UP, _d.normalize());
    this.place(cylG(r, r, 1, seg), mat, new THREE.Matrix4().compose(_p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _s.set(1, len, 1)));
  }
  place(g: THREE.BufferGeometry, mat: THREE.Material, m: THREE.Matrix4) {
    const c = g.clone();
    const transform=this.base.clone().multiply(m);
    c.applyMatrix4(transform);
    if(mat.userData.masonryTile)scaleMasonryUV(c,transform,mat.userData.masonryTile);
    let list = this.by.get(mat);
    if (!list) this.by.set(mat, (list = []));
    list.push(c);
  }
  // Split large meshes for culling and keep small batches together to limit draw calls.
  flush(parent: THREE.Object3D, name: string, cellSize?: number) {
    const center = new THREE.Vector3();
    const indexCount = (g: THREE.BufferGeometry) => g.index?.count ?? g.getAttribute("position").count;
    const count = (list: THREE.BufferGeometry[]) => list.reduce((total, geometry) => total + indexCount(geometry), 0);

    for (const [mat, list] of this.by) {
      const add = (batch: THREE.BufferGeometry[]) => {
        if (!batch.length) return;
        const mesh = new THREE.Mesh(mergeGeometries(batch), mat);
        mesh.name = name;
        mesh.matrixAutoUpdate = false;
        mesh.userData.st = 1;
        parent.add(mesh);
      };
      if (!cellSize || count(list) <= 36_000) {
        add(list);
      } else {
        const cells = new Map<string, THREE.BufferGeometry[]>();
        for (const geometry of list) {
          geometry.computeBoundingBox();
          geometry.boundingBox!.getCenter(center);
          const key = `${Math.floor(center.x / cellSize)},${Math.floor(center.z / cellSize)}`;
          let cell = cells.get(key);
          if (!cell) cells.set(key, (cell = []));
          cell.push(geometry);
        }
        const small: THREE.BufferGeometry[] = [];
        for (const cell of cells.values()) {
          if (count(cell) >= 6_000) add(cell);
          else for (const geometry of cell) small.push(geometry);
        }
        add(small);
      }

      for (const geometry of list) geometry.dispose();
    }
    this.by.clear();
  }
}

// ---- Shared materials, built on first use. ----
function build() {
  const std = (color: number, roughness = .6, metalness = 0, o: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
  const basic = (color: number) => new THREE.MeshBasicMaterial({ color });
  const out = {
    chrome: std(0xdfe3e8, .12, 1), steel: std(0x8d939b, .38, .9), black: std(0x0e0e10, .38, .35),
    gloss: new THREE.MeshPhysicalMaterial({ color: 0x050507, roughness: .08, metalness: .2, clearcoat: 1, clearcoatRoughness: .08 }),
    brass: std(0xb68a3c, .28, .9), walnut: std(0x4b3425, .42),
    leatherBlack: new THREE.MeshPhysicalMaterial({ color: 0x141416, roughness: .43, clearcoat: .12, clearcoatRoughness: .75 }),
    harp: new THREE.MeshStandardMaterial({ map: harpTexture(), roughness: .35, metalness: .6, side: THREE.DoubleSide }),
    ivory: std(0xfff6dd, .28),
    step: basic(0xb97a35),
  };
  const upholstery=leatherSurface();
  out.leatherBlack.map=upholstery.color;
  out.leatherBlack.bumpMap=out.leatherBlack.roughnessMap=upholstery.linear;
  out.leatherBlack.bumpScale=.004;
  out.leatherBlack.roughness=.49;
  const wood=woodSurface();
  out.walnut.map = wood.color;
  out.walnut.bumpMap = out.walnut.roughnessMap = wood.linear; out.walnut.bumpScale = .006;
  out.walnut.roughness /= .84;
  return out;
}

let mats: ReturnType<typeof build> | undefined;
export const pm = () => (mats ??= build());
