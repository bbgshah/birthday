import * as THREE from "three";

import { AUDITORIUM, solid } from "./layout";
import {
  consoleTexture, harpTexture, keysTexture, posterTexture, rng, screenTexture, signTexture, stripeTexture,
} from "./tex";

export { rng };
export type V3 = [number, number, number];
// Origin of the hall `contents` group in world space; props are authored relative to it.
export const OX = AUDITORIUM.x, OZ = AUDITORIUM.z;

// ---- Geometry cache: identical shapes share one buffer until they are merged. ----
const cache = new Map<string, THREE.BufferGeometry>();
export function geo(key: string, make: () => THREE.BufferGeometry) {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
}
export const boxG = (w: number, h: number, d: number) => geo(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(w, h, d));
export const cylG = (rt: number, rb: number, h: number, s = 16) => geo(`c${rt}|${rb}|${h}|${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s));
export const sphG = (r: number, w = 14, h = 10) => geo(`s${r}|${w}|${h}`, () => new THREE.SphereGeometry(r, w, h));
export const planeG = (w: number, h: number) => geo(`p${w}|${h}`, () => new THREE.PlaneGeometry(w, h));
// Box with bevelled edges (extruded outline with a bevel), centred on its origin.
export const rboxG = (w: number, h: number, d: number, r = .02) => geo(`r${w}|${h}|${d}|${r}`, () => {
  const x = w / 2 - r, y = h / 2 - r, depth = Math.max(.002, d - 2 * r), s = new THREE.Shape();
  s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: r, bevelSize: r, bevelOffset: 0, bevelSegments: 2, curveSegments: 1 });
  g.translate(0, 0, -depth / 2);
  return g;
});

export function mergeGeometries(list: THREE.BufferGeometry[]) {
  let vc = 0, ic = 0;
  for (const g of list) { const n = g.getAttribute("position").count; vc += n; ic += g.index ? g.index.count : n; }
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2);
  const idx = vc > 65535 ? new Uint32Array(ic) : new Uint16Array(ic);
  let v = 0, i = 0;
  for (const g of list) {
    const p = g.getAttribute("position"), n = g.getAttribute("normal"), t = g.getAttribute("uv");
    pos.set(p.array as ArrayLike<number>, v * 3);
    nor.set(n.array as ArrayLike<number>, v * 3);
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
  private place(g: THREE.BufferGeometry, mat: THREE.Material, m: THREE.Matrix4) {
    const c = g.clone();
    c.applyMatrix4(this.base.clone().multiply(m));
    let list = this.by.get(mat);
    if (!list) this.by.set(mat, (list = []));
    list.push(c);
  }
  // One mesh per material, flagged static so the house batches them with the rest of the hall.
  flush(parent: THREE.Object3D, name: string) {
    for (const [mat, list] of this.by) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      mesh.name = name; mesh.matrixAutoUpdate = false; mesh.userData.st = 1;
      parent.add(mesh);
      for (const g of list) g.dispose();
    }
    this.by.clear();
  }
}

// Collision box in world coordinates, active while the player's floor level is within [lo, hi).
export function blockAt(cx: number, cz: number, w: number, d: number, lo = -.1, hi = 1) {
  solid({ x1: cx - w / 2, x2: cx + w / 2, z1: cz - d / 2, z2: cz + d / 2 }, lo, hi);
}

// ---- Shared materials, built on first use. ----
function build() {
  const std = (color: number, roughness = .6, metalness = 0, o: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o });
  const basic = (color: number) => new THREE.MeshBasicMaterial({ color });
  const glassy = (color: number, opacity: number) =>
    new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: .04, metalness: .1, depthWrite: false });
  return {
    chrome: std(0xdfe3e8, .12, 1), steel: std(0x8d939b, .38, .9), black: std(0x0e0e10, .38, .35), gloss: std(0x050507, .1, .3),
    plastic: std(0x1c1d21, .5, .1), rubber: std(0x101012, .92), white: std(0xe8e5de, .42), brass: std(0xb68a3c, .28, .9),
    gold: std(0xd6a53a, .25, .9), walnut: std(0x4b3425, .42), oak: std(0x9a7650, .55), pot: std(0xa4552f, .85), soil: std(0x2b2018, 1),
    leaf: std(0x2f6b34, .62, 0, { side: THREE.DoubleSide }), leaf2: std(0x477f3a, .6, 0, { side: THREE.DoubleSide }),
    red: std(0xb3202a, .35), paper: std(0xf1ece0, .8), popcorn: std(0xf2e2b4, .88), fabricDark: std(0x24262b, .92),
    leatherBlack: std(0x141416, .45), giftA: std(0xd64550, .5), giftB: std(0x2b7de9, .5), giftC: std(0x1f9e6b, .5),
    bottleG: std(0x2f7d3b, .2, 0, { transparent: true, opacity: .85 }), bottleA: std(0x9a5a1b, .2, 0, { transparent: true, opacity: .85 }),
    bottleB: std(0x6fb1e0, .2, 0, { transparent: true, opacity: .8 }), bottleR: std(0xc23b3b, .25),
    glass: glassy(0xcfe6f0, .14), glassTint: glassy(0x1f2a30, .55),
    bucket: new THREE.MeshStandardMaterial({ map: stripeTexture(), roughness: .7 }),
    harp: new THREE.MeshStandardMaterial({ map: harpTexture(), roughness: .35, metalness: .6, side: THREE.DoubleSide }),
    keys: new THREE.MeshStandardMaterial({ map: keysTexture(), roughness: .35 }),
    desk: new THREE.MeshStandardMaterial({ map: consoleTexture(), roughness: .5 }),
    scr: [0, 1, 2].map(k => new THREE.MeshBasicMaterial({ map: screenTexture(k) })),
    ledG: basic(0x37ff7a), ledA: basic(0xffb340), ledR: basic(0xff3b30), ledB: basic(0x4da3ff),
    step: basic(0xb97a35), panelLight: basic(0xf4e6c8), lens: basic(0xfff2d0), exitSign: basic(0x2bd96a),
  };
}
let mats: ReturnType<typeof build> | undefined;
export const pm = () => (mats ??= build());

const signs = new Map<string, THREE.MeshBasicMaterial>();
export function signMat(text: string) {
  let m = signs.get(text);
  if (!m) signs.set(text, (m = new THREE.MeshBasicMaterial({ map: signTexture(text) })));
  return m;
}
const posters: THREE.MeshStandardMaterial[] = [];
export function posterMat(i: number) {
  const k = i % 3;
  return (posters[k] ??= new THREE.MeshStandardMaterial({
    map: posterTexture(["HAPPY\nBIRTHDAY", "MIDNIGHT\nCAKE", "THE GREAT\nPARTY"][k], ["ZAINA · A FILM IN ONE ACT", "COMING SOON", "NOW SHOWING"][k], [330, 215, 28][k]), roughness: .55,
  }));
}

// ---- Physics driver ----
// One invisible, zero-area mesh whose onBeforeRender steps every registered simulation once per frame, so it
// runs only while the auditorium is actually being drawn. Cube-map probe captures (aspect 1) are ignored.
export type Tick = (dt: number, t: number, cam: THREE.Vector3, vel: THREE.Vector3) => void;
export class Sim {
  private fns: Tick[] = [];
  private last = 0;
  private t = 0;
  private fresh = true;
  private cam = new THREE.Vector3();
  private prev = new THREE.Vector3();
  private vel = new THREE.Vector3();
  add(fn: Tick) { this.fns.push(fn); }
  attach(parent: THREE.Object3D) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(9), 3));
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    mesh.name = "physics driver"; mesh.frustumCulled = false;
    mesh.onBeforeRender = (_r, _s, cam) => this.step(cam);
    parent.add(mesh);
  }
  private step(cam: THREE.Camera) {
    if ((cam as THREE.PerspectiveCamera).aspect === 1) return;
    const now = performance.now();
    if (now - this.last < 4) return;
    const dt = this.last ? Math.min(.05, (now - this.last) / 1000) : .016;
    this.last = now; this.t += dt;
    cam.getWorldPosition(this.cam);
    if (this.fresh) { this.prev.copy(this.cam); this.fresh = false; }
    this.vel.copy(this.cam).sub(this.prev).divideScalar(dt);
    this.prev.copy(this.cam);
    if (this.vel.lengthSq() > 64) this.vel.set(0, 0, 0); // teleport or resume, not walking
    for (const f of this.fns) f(dt, this.t, this.cam, this.vel);
  }
}
