import type { createCinemaPlayer } from "../movie";
import { createConsole } from "./console";
import * as THREE from "three";

import { DECK_Y, solid } from "../layout";
import type { Dev, Engine, Port } from "./engine";
import { cableColor, cableRadius, drawRear, frontSize, layoutRear, rearSize } from "./panel";
import { drawPanel, press } from "./controls";
import { paintNoSignal, paintVideo } from "./video";
import type { Point } from "../layout";

type Interact = (size: [number, number, number], pos: Point, label: string, range: number, available: (p: Point) => boolean, action: () => void) => unknown;
interface Pl { x: number; y: number; z: number; ry: number; w: number; h: number }
interface Plate { d: Dev; f?: { cv: HTMLCanvasElement; cx: CanvasRenderingContext2D; t: THREE.CanvasTexture }; r: { cv: HTMLCanvasElement; cx: CanvasRenderingContext2D; t: THREE.CanvasTexture }; rp: Pl }

// Oversized rack units with a gap between machines, so every control is easy to see and tap.
const U = .072, W = .78, GAP = .035, BASE = .52, FZ = -2.03, BZ = -2.78, RX = [-.76, .1, .96]; // three joined cabinets along the right-hand wall
// Each rack, bottom to top.
const RACKS = [["pow", "ph", "dac", "sg", "tpg", "vmx", "vsc", "dpx", "ms"], ["avp", "lim", "geq", "vu", "rta", "cue"], ["pa", "spk", "dcp", "fosi", "height"]];
const PI2 = Math.PI / 2;
// Desk equipment: front/rear plate placement (room-local metres), hit box.
const DESK: Record<string, { f?: Pl; r: Pl; flat?: boolean }> = {
  mx: { f: { x: -1.9, y: .951, z: 0, ry: 0, w: 2.6, h: 1.09 }, flat: true, r: { x: -2.478, y: .5, z: 0, ry: -PI2, w: 2.3, h: .41 } },
  mon: { f: { x: -2.428, y: 1.5, z: -.62, ry: PI2, w: 1.18, h: .66 }, r: { x: -2.473, y: 1.3, z: -.62, ry: -PI2, w: .5, h: .2 } },
  nfl: speaker(1.65),
  nfr: speaker(-1.65),
};

// Aim the cabinets, controls and rear sockets at the same central listening position.
function speaker(z: number) {
  const ry = Math.atan2(1.6, -z);
  const plate = (distance: number, y: number, w: number, h: number) => ({
    x: -2.3 + Math.sin(ry) * distance, y, z: z + Math.cos(ry) * distance,
    ry: distance > 0 ? ry : ry + Math.PI, w, h,
  });
  return { f: plate(.172, 1.25, .36, .526), r: plate(-.172, 1.05, .3, .165) };
}

function tex(w: number, h: number) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return { cv, cx: cv.getContext("2d")!, t };
}
// Unlit, so the faceplates and meters stay visible whatever the room lighting or tracing does.
const plateMat = (t: THREE.Texture) => new THREE.MeshBasicMaterial({ map: t, color: 0xe6e6e6 });

// Builds the control room: racks, desk, equipment plates (canvas faceplates), cables, hit boxes.
export function buildScene(contents: THREE.Group, e: Engine, api: { feed: HTMLCanvasElement; movie: ReturnType<typeof createCinemaPlayer>; interact: Interact; inRoom: (p: Point) => boolean }) {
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
  for (const x of RX) {
    const z = (FZ + BZ) / 2;
    add(W + .08, 1.76, FZ - BZ, x, 1.34, z, dark);
    for (const y of [.44, 2.24]) {
      add(W + .08, .04, FZ - BZ + .04, x, y, z, metal);
      add(W + .04, .055, .37, x, y, BZ - .185, metal);
    }
  }
  solid({ x1: cx0 + RX[0] - W / 2 - .04, x2: cx0 + RX[2] + W / 2 + .04, z1: cz0 + BZ, z2: cz0 + FZ }, 0, DECK_Y - .1);

  // desk, monitor arm and near-field stands
  add(1.15, .84, 2.7, -1.9, .42, 0, wood);
  for (const z of [-.62, .62]) {
    add(.04, .42, .3, -2.45, 1.05, z, metal);
    add(.04, .70, 1.22, -2.45, 1.5, z, dark);
  }
  for (const z of [1.65, -1.65]) {
    add(.1, .97, .1, -2.3, .49, z, metal);
    add(.34, .04, .34, -2.3, .02, z, metal);
    add(.37, .54, .34, -2.3, 1.25, z, dark).rotation.y = speaker(z).f.ry;
  }
  solid({ x1: cx0 - 2.48, x2: cx0 - 1.32, z1: cz0 - 1.85, z2: cz0 + 1.85 }, 0, DECK_Y - .1);

  const slope = .185;
  add(1.09, .016, 2.6, -1.9, .941, 0, metal).rotation.z = -slope;
  add(.04, .19, 2.6, -2.418, .935, 0, dark);
  const mkPlane = (t: THREE.CanvasTexture, p: Pl, flat: boolean) => {
    const g = new THREE.PlaneGeometry(p.w, p.h);
    if (flat) { g.rotateX(-PI2); g.rotateY(PI2); }
    const m = new THREE.Mesh(g, plateMat(t)); m.position.set(p.x, p.y, p.z); if (flat) m.rotation.z = -slope; else m.rotation.y = p.ry; contents.add(m); return m;
  };
  const dashboard = tex(960, 540);
  const consoleUI = createConsole(e, dashboard.cv, api.movie, api.feed);
  const left = mkPlane(dashboard.t, { ...DESK.mon.f!, z: .62 }, false);
  api.interact([.02, .66, 1.18], { x: cx0 - 2.42, y: 1.5, z: cz0 + .62 }, "Studio console", 3, api.inRoom, () => consoleUI.open(left, false));
  const rackPl = (d: Dev, rear: boolean): Pl | undefined => {
    const r = RACKS.findIndex(list => list.includes(d.def.id)); if (r < 0) return;
    let y = BASE;
    for (const id of RACKS[r]) { if (id === d.def.id) break; y += (e.dev(id).def.U ?? 1) * U + GAP; }
    const h = (d.def.U ?? 1) * U;
    return { x: RX[r], y: y + h / 2, z: rear ? BZ - .003 : FZ + .003, ry: rear ? Math.PI : 0, w: W, h };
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
    const nx = Math.round(Math.sin(pl.ry)), nz = Math.round(Math.cos(pl.ry));
    const size: [number, number, number] = flat ? [pl.h, .012, pl.w] : nx ? [.012, pl.h, pl.w] : [pl.w, pl.h, .012];
    const at = { x: cx0 + pl.x + (flat ? 0 : nx * .006), y: pl.y + (flat ? .006 : 0), z: cz0 + pl.z + (flat ? 0 : nz * .006) };
    const target = api.interact(size, at, d.def.model, 2.8, api.inRoom, (hit?: any) => {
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
    // Auditorium axes are swapped by the house interaction adapter.
    if (target instanceof THREE.Mesh) {
      if (flat) target.rotation.x = slope;
      else if (d.def.id === "nfl" || d.def.id === "nfr") target.rotation.y = pl.ry - PI2;
    }
  }

  for (const d of e.devs) {
    const desk = DESK[d.def.id];
    let fp: Pl | undefined, rp: Pl, flat = false;
    if (desk) { fp = desk.f; rp = desk.r; flat = !!desk.flat; } else { fp = rackPl(d, false); if (!fp) continue; rp = rackPl(d, true)!; }
    const pl: Plate = { d, rp, r: tex(rearSize(d).w, rearSize(d).h) };
    if (fp) { const s = frontSize(d); pl.f = tex(s.w, s.h); }
    const front = fp && mkPlane(pl.f!.t, fp, flat), back = mkPlane(pl.r.t, rp, false);
    plates.push(pl);
    if (d.def.id === "mon") {
      api.interact([.02, .66, 1.18], { x: cx0 - 2.42, y: 1.5, z: cz0 - .62 }, "Audi Screen 1", 3, api.inRoom, () => consoleUI.open(front!, true));
    } else if (front) touch(d, fp!, flat, front, false);
    touch(d, rp, false, back, true);
  }

  // Covered trunks along the skirting, below the patch bays.
  add(4.28, .21, .13, -.69, .17, -2.968, dark);
  add(.13, .21, 4.98, -2.77, .17, -.49, dark);
  // cables (one merged mesh)
  const portPos = (p: Port) => {
    const pl = plates.find(x => x.d === p.dev); if (!pl) return null;
    const s = layoutRear(p.dev).get(p.def.id)!, sz = rearSize(p.dev), u = (s.x / sz.w - .5) * pl.rp.w, v = (.5 - s.y / sz.h) * pl.rp.h, sn = Math.sin(pl.rp.ry), cs = Math.cos(pl.rp.ry);
    return { p: new THREE.Vector3(pl.rp.x + cs * u, pl.rp.y + v, pl.rp.z - sn * u), n: new THREE.Vector3(sn, 0, cs) };
  };
  const cableMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .55 });
  const cableMesh = new THREE.Mesh(new THREE.BufferGeometry(), cableMat);
  cableMesh.visible = false;
  contents.add(cableMesh);
  let sig = "";
  const rebuild = () => {
    const parts: THREE.BufferGeometry[] = [];
    for (const cb of e.cables) {
      const A = portPos(cb.a), B = portPos(cb.b); if (!A || !B) continue;
      // Short service loops drop into parallel wall and desk raceways.
      const lane = cb.id % 8;
      const height = .105 + lane * .019;
      const wallZ = -2.94 - .018 * (cb.id % 4);
      const deskX = -2.74 - .018 * (cb.id % 4);
      const lead = (end: typeof A) => {
        const stub = end.p.clone().addScaledVector(end.n, .065);
        const wall = end.n.z < -.99;
        const drop = new THREE.Vector3(wall ? stub.x : deskX, stub.y - .06, wall ? wallZ : stub.z);
        return [end.p, stub, drop, new THREE.Vector3(drop.x, height, drop.z)];
      };
      const start = lead(A), finish = lead(B);
      const points = [...start];
      if ((A.n.z < -.99) !== (B.n.z < -.99)) points.push(new THREE.Vector3(deskX, height, wallZ));
      points.push(...finish.reverse());
      const path = new THREE.CurvePath<THREE.Vector3>();
      let from = points[0];
      for (let i = 1; i < points.length - 1; i++) {
        const point = points[i];
        const before = point.clone().lerp(points[i - 1], .16);
        const after = point.clone().lerp(points[i + 1], .16);
        path.add(new THREE.LineCurve3(from, before));
        path.add(new THREE.QuadraticBezierCurve3(before, point, after));
        from = after;
      }
      path.add(new THREE.LineCurve3(from, points[points.length - 1]));
      const g = new THREE.TubeGeometry(path, 48, cableRadius(cb.a), 5, false), col = new THREE.Color(cableColor(cb.a));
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
    cableMesh.visible = parts.length > 0;
  };

  const paint = (all: boolean) => {
    consoleUI.draw();
    dashboard.t.needsUpdate = true;
    for (const p of plates) {
      if (p.d.def.id === "mon" && p.f) {
        const { cx, t } = p.f;
        cx.fillStyle = "#040509";
        cx.fillRect(0, 0, 640, 360);
        const signal = e.pwr(p.d) ? e.video(p.d.ports[0]) : null;
        if (signal) {
          cx.save();
          cx.translate(0, 38);
          // Paint the patched source, including its scaler and the monitor brightness.
          const preview = p.d.n.facePreview ??= document.createElement("canvas");
          if (preview.width !== 640) { preview.width = 640; preview.height = 284; }
          paintVideo(preview.getContext("2d")!, 640, 284, { ...signal, br: signal.br * p.d.st.br });
          cx.drawImage(preview, 0, 0);
          cx.restore();
        }
        if (!signal && p.d.st.pwr && e.dev("pow").st.main) paintNoSignal(cx, 640, 360);
        if (signal || (p.d.st.pwr && e.dev("pow").st.main)) {
          cx.font = "bold 16px system-ui";
          cx.fillStyle = "#bdeee9";
          cx.fillText("AUDI SCREEN 1    /    PLAYBACK", 16, 25);
          cx.font = "15px system-ui";
          cx.fillText(signal?.name ?? "No HDMI signal", 16, 346);
        }
        t.needsUpdate = true;
        if (all) {
          drawRear(p.d, p.r.cx, p.r.cv.width, p.r.cv.height);
          p.r.t.needsUpdate = true;
        }
        continue;
      }
      if (p.f && (all || p.d.def.anim)) { const s = frontSize(p.d); drawPanel(p.d, e, p.f.cx, s.w, s.h); p.f.t.needsUpdate = true; }
      if (all) { const s = rearSize(p.d); drawRear(p.d, p.r.cx, s.w, s.h); p.r.t.needsUpdate = true; }
    }
  };
  paint(true);
  dirty = false;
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
