import * as THREE from "three";

import { DECK_Y, solid } from "../layout";
import type { Dev, Engine, Port } from "./engine";
import { cableColor, cableRadius, drawRear, frontSize, layoutRear, rearSize } from "./panel";
import { drawPanel, press } from "./controls";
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
const DESK: Record<string, { f?: Pl; r: Pl; flat?: boolean }> = {
  mx: { f: { x: -2, y: .846, z: 0, ry: 0, w: 1.9, h: .8 }, flat: true, r: { x: -2.403, y: .5, z: 0, ry: -PI2, w: 1.7, h: .3 } },
  tt: { f: { x: -2, y: .552, z: 2.1, ry: 0, w: .5, h: .4 }, flat: true, r: { x: -1.697, y: .45, z: 2.1, ry: PI2, w: .36, h: .15 } },
  mon: { f: { x: -2.328, y: 1.22, z: 0, ry: PI2, w: .62, h: .35 }, r: { x: -2.373, y: 1.05, z: 0, ry: -PI2, w: .32, h: .13 } },
  nfl: { f: { x: -2.168, y: 1.12, z: .9, ry: PI2, w: .26, h: .38 }, r: { x: -2.432, y: .98, z: .9, ry: -PI2, w: .2, h: .11 } },
  nfr: { f: { x: -2.168, y: 1.12, z: -.9, ry: PI2, w: .26, h: .38 }, r: { x: -2.432, y: .98, z: -.9, ry: -PI2, w: .2, h: .11 } },
};

function tex(w: number, h: number) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
  return { cv, cx: cv.getContext("2d")!, t };
}
const plateMat = (t: THREE.Texture) => new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .75, roughness: .55, metalness: .2 });

// Builds the control room: racks, desk, equipment plates (canvas faceplates), cables, hit boxes.
export function buildScene(contents: THREE.Group, e: Engine, api: { interact: Interact; inRoom: (p: Point) => boolean }) {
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

  // Message strip for what a tap just did.
  const note = document.createElement("div");
  note.style.cssText = "position:fixed;left:50%;bottom:12%;transform:translateX(-50%);max-width:86vw;padding:7px 12px;border-radius:8px;background:#000c;color:#fff;font:13px system-ui;pointer-events:none;z-index:40;display:none";
  document.body.append(note);
  let timer = 0;
  const say = (t: string) => { note.textContent = t; note.style.display = "block"; clearTimeout(timer); timer = window.setTimeout(() => (note.style.display = "none"), 3000); };
  let picked: Port | null = null; // first end of a new cable

  // Rear socket: unplug its cable, or choose it and then the other end.
  const socket = (p: Port) => {
    e.ensure();
    if (picked && picked !== p) { const r = e.plug(picked, p); say(r.ok ? r.msg || `Connected ${picked.label} to ${p.label}` : r.msg); picked = null; }
    else if (picked) { picked = null; say("Cancelled"); }
    else if (p.cables.length) { e.unplug(p.cables[0]); say(`Unplugged ${p.label}`); }
    else { picked = p; say(`${p.label} selected. Tap the other socket.`); }
    dirty = true;
  };

  // A thin hit box lying on the plate, so the tapped point maps straight onto the drawing.
  function touch(d: Dev, pl: Pl, flat: boolean, mesh: THREE.Mesh, rear: boolean) {
    const size: [number, number, number] = flat ? [pl.h, .012, pl.w] : [.012, pl.h, pl.w];
    const out = flat ? { x: 0, y: .006 } : { x: pl.ry > 0 ? .006 : -.006, y: 0 };
    api.interact(size, { x: cx0 + pl.x + out.x, y: pl.y + out.y, z: cz0 + pl.z }, d.def.model, 2.8, api.inRoom, (hit?: any) => {
      if (!hit?.point) return;
      const q = mesh.worldToLocal(hit.point.clone());
      const u = flat ? .5 - q.z / pl.w : .5 + q.x / pl.w, v = flat ? .5 + q.x / pl.h : .5 - q.y / pl.h;
      const s = rear ? rearSize(d) : frontSize(d), x = u * s.w, y = v * s.h;
      if (rear) {
        let best: Port | null = null, near = 40;
        for (const p of d.ports) { const spot = layoutRear(d).get(p.def.id)!, n = Math.hypot(spot.x - x, spot.y - y); if (n < near) { near = n; best = p; } }
        if (best) socket(best); else say(`${d.def.model} rear`);
      } else say(press(d, e, x, y, s.w, s.h) ?? `${d.def.model} · ${d.def.name}`);
    });
  }

  for (const d of e.devs) {
    const desk = DESK[d.def.id];
    let fp: Pl | undefined, rp: Pl, flat = false;
    if (desk) { fp = desk.f; rp = desk.r; flat = !!desk.flat; } else { if (!ROWS[d.def.id]) continue; fp = rackPl(d, false); rp = rackPl(d, true); }
    const pl: Plate = { d, rp, r: tex(rearSize(d).w, rearSize(d).h) };
    if (fp) { const s = frontSize(d); pl.f = tex(s.w, s.h); }
    const front = fp && mkPlane(pl.f!.t, fp, flat), back = mkPlane(pl.r.t, rp, false);
    plates.push(pl);
    if (front) touch(d, fp!, flat, front, false);
    touch(d, rp, false, back, true);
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
      if (p.f && (all || p.d.def.anim)) { const s = frontSize(p.d); drawPanel(p.d, e, p.f.cx, s.w, s.h); p.f.t.needsUpdate = true; }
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
