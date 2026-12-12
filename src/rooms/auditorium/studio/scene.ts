import * as THREE from "three";

import { DECK_Y, solid } from "../layout";
import type { Dev, Engine, Port } from "./engine";
import { cableColor, cableRadius, drawFront, drawRear, frontSize, layoutRear, rearSize } from "./panel";
import type { Ui } from "./ui";
import type { Point } from "../layout";

type Interact = (size: [number, number, number], pos: Point, label: string, range: number, available: (p: Point) => boolean, action: () => void) => void;
interface Pl { x: number; y: number; z: number; ry: number; w: number; h: number }
interface Plate { d: Dev; f?: { cv: HTMLCanvasElement; cx: CanvasRenderingContext2D; t: THREE.CanvasTexture }; r: { cv: HTMLCanvasElement; cx: CanvasRenderingContext2D; t: THREE.CanvasTexture }; rp: Pl }

const U = .0445, W = .483, BASE = .1, FX = 1.25, BX = 2.0, RZ = [-1.45, -.83, -.21];
// rack, row (U from the bottom), height (U)
const ROWS: Record<string, [number, number]> = {
  pow: [0, 0], ph: [0, 2], dac: [0, 3], sg: [0, 5], tpg: [0, 6], vmx: [0, 7], vsc: [0, 8], dpx: [0, 9], ms: [0, 11],
  avp: [1, 0], lim: [1, 4], geq: [1, 5], vu: [1, 8], rta: [1, 11], pa: [2, 0], spk: [2, 5],
};
const PI2 = Math.PI / 2;
// Desk equipment: front/rear plate placement (room-local metres), hit box.
const DESK: Record<string, { f?: Pl; r: Pl; flat?: boolean; hit: [number, number, number, number, number, number] }> = {
  mx: { f: { x: -2, y: .846, z: 0, ry: 0, w: 1.9, h: .8 }, flat: true, r: { x: -2.403, y: .5, z: 0, ry: -PI2, w: 1.7, h: .3 }, hit: [.8, .9, 1.9, -2, .45, 0] },
  tt: { f: { x: -2, y: .552, z: 2.1, ry: 0, w: .5, h: .4 }, flat: true, r: { x: -1.697, y: .45, z: 2.1, ry: PI2, w: .36, h: .15 }, hit: [.5, .2, .5, -2, .6, 2.1] },
  mic: { r: { x: -1.36, y: .18, z: -2, ry: PI2, w: .12, h: .08 }, hit: [.25, 1.5, .25, -1.4, .75, -2] },
  mon: { f: { x: -2.328, y: 1.22, z: 0, ry: PI2, w: .62, h: .35 }, r: { x: -2.373, y: 1.05, z: 0, ry: -PI2, w: .32, h: .13 }, hit: [.12, .42, .66, -2.35, 1.22, 0] },
  nfl: { f: { x: -2.168, y: 1.12, z: .9, ry: PI2, w: .26, h: .38 }, r: { x: -2.432, y: .98, z: .9, ry: -PI2, w: .2, h: .11 }, hit: [.26, .38, .26, -2.3, 1.12, .9] },
  nfr: { f: { x: -2.168, y: 1.12, z: -.9, ry: PI2, w: .26, h: .38 }, r: { x: -2.432, y: .98, z: -.9, ry: -PI2, w: .2, h: .11 }, hit: [.26, .38, .26, -2.3, 1.12, -.9] },
};

function tex(w: number, h: number) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
  return { cv, cx: cv.getContext("2d")!, t };
}
const plateMat = (t: THREE.Texture) => new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .75, roughness: .55, metalness: .2 });

// Builds the control room: racks, desk, equipment plates (canvas faceplates), cables, hit boxes.
export function buildScene(contents: THREE.Group, e: Engine, ui: Ui, api: { interact: Interact; inRoom: (p: Point) => boolean }) {
  const cx0 = contents.position.x, cz0 = contents.position.z;
  const dark = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: .7, metalness: .3 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x3a2b22, roughness: .6 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x2c2f35, roughness: .5, metalness: .6 });
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); contents.add(mesh); return mesh;
  };
  const plates: Plate[] = [];
  let dirty = true;
  e.subs.add(() => { dirty = true; });

  // racks
  for (const z of RZ) { add(BX - FX, 1.5, .6, (FX + BX) / 2, .75 + .02, z, dark); add(BX - FX + .04, .04, .64, (FX + BX) / 2, .02, z, metal); add(BX - FX + .04, .04, .64, (FX + BX) / 2, 1.52, z, metal); }
  solid({ x1: cx0 + FX, x2: cx0 + BX, z1: cz0 + RZ[0] - .31, z2: cz0 + RZ[2] + .31 }, 0, DECK_Y - .1);

  // desk
  add(.8, .84, 1.9, -2, .42, 0, wood); add(.6, .55, .8, -2, .275, 2.1, wood);
  add(.1, .27, .1, -2.3, .985, .9, metal); add(.1, .27, .1, -2.3, .985, -.9, metal); add(.04, .17, .3, -2.35, .93, 0, metal);
  add(.04, .4, .66, -2.35, 1.22, 0, dark); add(.26, .38, .26, -2.3, 1.12, .9, dark); add(.26, .38, .26, -2.3, 1.12, -.9, dark);
  add(.3, .03, .3, -1.4, .015, -2, metal);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 1.3, 8), metal); pole.position.set(-1.4, .68, -2); contents.add(pole);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .2, 12), new THREE.MeshStandardMaterial({ color: 0xc9ced6, roughness: .3, metalness: .8 })); cap.position.set(-1.4, 1.45, -2); contents.add(cap);
  solid({ x1: cx0 - 2.4, x2: cx0 - 1.6, z1: cz0 - .95, z2: cz0 + .95 }, 0, DECK_Y - .1);
  solid({ x1: cx0 - 2.3, x2: cx0 - 1.7, z1: cz0 + 1.7, z2: cz0 + 2.5 }, 0, DECK_Y - .1);

  const mkPlane = (t: THREE.CanvasTexture, p: Pl, flat: boolean) => {
    const g = new THREE.PlaneGeometry(p.w, p.h);
    if (flat) { g.rotateX(-PI2); g.rotateY(PI2); }
    const m = new THREE.Mesh(g, plateMat(t)); m.position.set(p.x, p.y, p.z); if (!flat) m.rotation.y = p.ry; contents.add(m); return m;
  };
  const rackPl = (d: Dev, rear: boolean): Pl => {
    const [r, row] = ROWS[d.def.id], u = d.def.U ?? 1;
    return { x: rear ? BX + .003 : FX - .003, y: BASE + (row + u / 2) * U, z: RZ[r], ry: rear ? PI2 : -PI2, w: W, h: u * U };
  };

  for (const d of e.devs) {
    const desk = DESK[d.def.id];
    let fp: Pl | undefined, rp: Pl, flat = false;
    if (desk) { fp = desk.f; rp = desk.r; flat = !!desk.flat; } else { if (!ROWS[d.def.id]) continue; fp = rackPl(d, false); rp = rackPl(d, true); }
    const pl: Plate = { d, rp, r: tex(rearSize(d).w, rearSize(d).h) };
    if (fp) { const s = frontSize(d); pl.f = tex(s.w, s.h); mkPlane(pl.f.t, fp, flat); }
    mkPlane(pl.r.t, rp, false);
    plates.push(pl);
    // hit box
    const [sz, pos] = desk ? [[desk.hit[0], desk.hit[1], desk.hit[2]] as [number, number, number], { x: desk.hit[3], y: desk.hit[4], z: desk.hit[5] }]
      : [[BX - FX, fp!.h, W] as [number, number, number], { x: (FX + BX) / 2, y: fp!.y, z: fp!.z }];
    api.interact(sz, { x: cx0 + pos.x, y: pos.y, z: cz0 + pos.z }, d.def.model, 2.8, api.inRoom, (hit?: any) => {
      const rear = !desk && hit?.point ? hit.point.x - cx0 > (FX + BX) / 2 : false;
      ui.open(d, rear ? "rear" : "front");
    });
  }

  // cables (one merged mesh)
  const portPos = (p: Port) => {
    const pl = plates.find(x => x.d === p.dev); if (!pl) return null;
    const s = layoutRear(p.dev).get(p.def.id)!, sz = rearSize(p.dev), u = (s.x / sz.w - .5) * pl.rp.w, v = (.5 - s.y / sz.h) * pl.rp.h, n = pl.rp.ry > 0 ? 1 : -1;
    return { p: new THREE.Vector3(pl.rp.x, pl.rp.y + v, pl.rp.z - n * u), n: new THREE.Vector3(n, 0, 0) };
  };
  const cableMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 });
  const cableMesh = new THREE.Mesh(new THREE.BufferGeometry(), cableMat); cableMesh.frustumCulled = false; contents.add(cableMesh);
  let sig = "";
  const rebuild = () => {
    const parts: THREE.BufferGeometry[] = [];
    for (const cb of e.cables) {
      const A = portPos(cb.a), B = portPos(cb.b); if (!A || !B) continue;
      const out = A.p.clone().addScaledVector(A.n, .12), inn = B.p.clone().addScaledVector(B.n, .12), mid = out.clone().add(inn).multiplyScalar(.5);
      const dist = out.distanceTo(inn), k = .05 + cb.id % 5 * .02; mid.x += (A.n.x + B.n.x) * (.1 + k); mid.y -= .1 + dist * .12;
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([A.p, out, mid, inn, B.p]), 28, cableRadius(cb.a), 5, false), col = new THREE.Color(cableColor(cb.a));
      const n = g.getAttribute("position").count, arr = new Float32Array(n * 3); for (let i = 0; i < n; i++) { arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b; }
      g.setAttribute("color", new THREE.BufferAttribute(arr, 3)); parts.push(g);
    }
    cableMesh.geometry.dispose();
    const out = new THREE.BufferGeometry();
    if (parts.length) {
      let vn = 0, ix = 0; parts.forEach(g => { vn += g.getAttribute("position").count; ix += g.index!.count; });
      const P = new Float32Array(vn * 3), N = new Float32Array(vn * 3), C = new Float32Array(vn * 3), I = new Uint32Array(ix); let vo = 0, io = 0;
      for (const g of parts) {
        P.set(g.getAttribute("position").array as Float32Array, vo * 3); N.set(g.getAttribute("normal").array as Float32Array, vo * 3); C.set(g.getAttribute("color").array as Float32Array, vo * 3);
        const ind = g.index!.array; for (let i = 0; i < ind.length; i++) I[io + i] = ind[i] + vo; vo += g.getAttribute("position").count; io += ind.length; g.dispose();
      }
      out.setAttribute("position", new THREE.BufferAttribute(P, 3)); out.setAttribute("normal", new THREE.BufferAttribute(N, 3)); out.setAttribute("color", new THREE.BufferAttribute(C, 3)); out.setIndex(new THREE.BufferAttribute(I, 1));
    }
    cableMesh.geometry = out;
  };

  const paint = (all: boolean) => {
    for (const p of plates) {
      if (p.f && (all || p.d.def.anim)) { const s = frontSize(p.d); drawFront(p.d, e, p.f.cx, s.w, s.h); p.f.t.needsUpdate = true; }
      if (all) { const s = rearSize(p.d); drawRear(p.d, e, p.r.cx, s.w, s.h); p.r.t.needsUpdate = true; }
    }
  };
  let last = 0;
  return {
    // Called every frame by the house; redraws panels about 6 times a second while the player is near.
    update(cam: THREE.Camera, zone: string) {
      const t = performance.now(), near = zone === "auditorium" && Math.hypot(cam.position.x - cx0, cam.position.z - cz0) < 7;
      if (!near || t - last < 160) return; last = t;
      const s = e.cables.map(c => c.id).join(","); if (s !== sig) { sig = s; rebuild(); dirty = true; }
      // Live meters animate only for someone inside the room.
      if (dirty || api.inRoom(cam.position)) paint(dirty); dirty = false;
    },
  };
}
