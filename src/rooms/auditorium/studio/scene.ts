import * as THREE from "three";

import { DECK_Y, solid } from "../layout";
import type { Dev, Engine, Port } from "./engine";
import { cableColor, cableRadius, drawRear, frontSize, layoutRear, rearSize } from "./panel";
import { drawPanel, press } from "./controls";
import type { Point } from "../layout";

type Interact = (size: [number, number, number], pos: Point, label: string, range: number, available: (p: Point) => boolean, action: () => void) => void;
interface Pl { x: number; y: number; z: number; ry: number; w: number; h: number }
interface Plate { d: Dev; f?: { cv: HTMLCanvasElement; cx: CanvasRenderingContext2D; t: THREE.CanvasTexture }; r: { cv: HTMLCanvasElement; cx: CanvasRenderingContext2D; t: THREE.CanvasTexture }; rp: Pl }

// Oversized rack units with a gap between machines, so every control is easy to see and tap.
const U = .072, W = .78, GAP = .035, BASE = .4, FX = 1.25, BX = 2.0, RZ = [-1.95, -.85, .25];
// Each rack, bottom to top.
const RACKS = [["pow", "ph", "dac", "sg", "tpg", "vmx", "vsc", "dpx", "ms"], ["avp", "lim", "geq", "vu", "rta"], ["pa", "spk"]];
const PI2 = Math.PI / 2;
// Desk equipment: front/rear plate placement (room-local metres), hit box.
const DESK: Record<string, { f?: Pl; r: Pl; flat?: boolean }> = {
  mx: { f: { x: -1.9, y: .846, z: 0, ry: 0, w: 2.6, h: 1.09 }, flat: true, r: { x: -2.478, y: .5, z: 0, ry: -PI2, w: 2.3, h: .41 } },
  tt: { f: { x: -2, y: .562, z: 2.35, ry: 0, w: .72, h: .576 }, flat: true, r: { x: -1.596, y: .42, z: 2.35, ry: PI2, w: .6, h: .25 } },
  mon: { f: { x: -2.428, y: 1.5, z: 0, ry: PI2, w: .96, h: .54 }, r: { x: -2.473, y: 1.3, z: 0, ry: -PI2, w: .5, h: .2 } },
  nfl: { f: { x: -2.128, y: 1.25, z: 1.65, ry: PI2, w: .36, h: .526 }, r: { x: -2.472, y: 1.05, z: 1.65, ry: -PI2, w: .3, h: .165 } },
  nfr: { f: { x: -2.128, y: 1.25, z: -1.65, ry: PI2, w: .36, h: .526 }, r: { x: -2.472, y: 1.05, z: -1.65, ry: -PI2, w: .3, h: .165 } },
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
  for (const z of RZ) { add(BX - FX, 1.66, W + .08, (FX + BX) / 2, .85, z, dark); add(BX - FX + .04, .04, W + .12, (FX + BX) / 2, .02, z, metal); add(BX - FX + .04, .04, W + .12, (FX + BX) / 2, 1.7, z, metal); }
  solid({ x1: cx0 + FX, x2: cx0 + BX, z1: cz0 + RZ[0] - W / 2 - .06, z2: cz0 + RZ[2] + W / 2 + .06 }, 0, DECK_Y - .1);

  // desk, turntable table, monitor arm and near-field stands
  add(1.15, .84, 2.7, -1.9, .42, 0, wood); add(.8, .55, .85, -2, .275, 2.35, wood);
  add(.04, .42, .3, -2.45, 1.05, 0, metal); add(.04, .58, .98, -2.45, 1.5, 0, dark);
  for (const z of [1.65, -1.65]) { add(.1, .97, .1, -2.3, .49, z, metal); add(.34, .04, .34, -2.3, .02, z, metal); add(.34, .54, .37, -2.3, 1.25, z, dark); }
  solid({ x1: cx0 - 2.48, x2: cx0 - 1.32, z1: cz0 - 1.85, z2: cz0 + 1.85 }, 0, DECK_Y - .1);
  solid({ x1: cx0 - 2.4, x2: cx0 - 1.6, z1: cz0 + 1.92, z2: cz0 + 2.78 }, 0, DECK_Y - .1);

  const mkPlane = (t: THREE.CanvasTexture, p: Pl, flat: boolean) => {
    const g = new THREE.PlaneGeometry(p.w, p.h);
    if (flat) { g.rotateX(-PI2); g.rotateY(PI2); }
    const m = new THREE.Mesh(g, plateMat(t)); m.position.set(p.x, p.y, p.z); if (!flat) m.rotation.y = p.ry; contents.add(m); return m;
  };
  const rackPl = (d: Dev, rear: boolean): Pl | undefined => {
    const r = RACKS.findIndex(list => list.includes(d.def.id)); if (r < 0) return;
    let y = BASE;
    for (const id of RACKS[r]) { if (id === d.def.id) break; y += (e.dev(id).def.U ?? 1) * U + GAP; }
    const h = (d.def.U ?? 1) * U;
    return { x: rear ? BX + .003 : FX - .003, y: y + h / 2, z: RZ[r], ry: rear ? PI2 : -PI2, w: W, h };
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
    if (desk) { fp = desk.f; rp = desk.r; flat = !!desk.flat; } else { fp = rackPl(d, false); if (!fp) continue; rp = rackPl(d, true)!; }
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
