import { rackUploadBudget,RoundRobinRefresh } from "./rack-refresh.ts";
import { fillet, tubeGeo } from "../gallery-kit";
import { housePower } from "../../mansion/power";
import { displayGlass } from "../../mansion/display-glass";
import type { createCinemaPlayer } from "../movie";
import { createConsole } from "./console";
import * as THREE from "three";

import { Batch, boxG, cylG, rboxG } from "../prop";
import { vuReading } from "./devices/meters";
import { vuAngle, vuDial } from "./gfx";
import { createScopes } from "./scopes";
import { STUDIO_CEILING_Y,STUDIO_RACK_X,STUDIO_RACK_FRONT } from "./light-layout.ts";
import {woodSurface,powderCoatSurface} from "../tex";
import { fieldDisplay } from "./field";
import { controlSolid } from "../layout";
import type { Dev, Engine, Port } from "./engine";
import { cableColor, cableRadius, drawRear, frontSize, layoutRear, rearSize } from "./panel";
import { drawPanel, press } from "./controls";
import { paintNoSignal, paintVideo } from "./video";
import type { createStemTransport } from "./stem-transport";
import type { Point } from "../layout";

type Interact = (size: [number, number, number], pos: Point, label: string, range: number, available: (p: Point) => boolean, action: () => void) => unknown;
interface Pl { x: number; y: number; z: number; ry: number; w: number; h: number }
interface Plate { small?: ReturnType<typeof tex>; last?: number; frontRevision?:number; rearRevision?:number; mesh?: THREE.Mesh; back?:THREE.Mesh; d: Dev; f?: { cv: HTMLCanvasElement; cx: CanvasRenderingContext2D; t: THREE.CanvasTexture }; r: { cv: HTMLCanvasElement; cx: CanvasRenderingContext2D; t: THREE.CanvasTexture }; rp: Pl }

// Oversized rack units with a gap between machines, so every control is easy to see and tap.
const U = .072, W = .78, GAP = .035, BASE = .52, FZ = STUDIO_RACK_FRONT, BZ = -2.78, RX = STUDIO_RACK_X; // four joined cabinets along the right-hand wall
// Each rack, bottom to top.
const RACKS = [["pow", "ph", "dac", "sg", "tpg", "vmx", "vsc", "dpx", "ms", "hall-volume"], ["avp", "lim", "geq", "vu", "rta"], ["pa", "spk", "fosi", "cue"], ["dcp"]];
const AUX = { x: .08, front: 1.64, rear: 2.32, base: .29, devices: ["pdu", "stems", "io", "clock"] };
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
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 1; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  return { cv, cx: cv.getContext("2d")!, t };
}
// iOS can reset a canvas's 2D state under memory pressure, so restore the logical scale before every repaint.
function fit(cx: CanvasRenderingContext2D, w: number, h: number) {
  cx.setTransform(cx.canvas.width / w, 0, 0, cx.canvas.height / h, 0, 0);
}
// Unlit, so the faceplates and meters stay visible whatever the room lighting or tracing does.
const plateMat = (t: THREE.Texture) => new THREE.MeshBasicMaterial({ map: t, color: 0xffffff, toneMapped: false });

// Builds the control room: racks, desk, equipment plates (canvas faceplates), cables, hit boxes.
import { mobile } from "./motion";
import { movementDisplay } from "./movement-display";
export function buildScene(contents: THREE.Group, e: Engine, api: { feed: HTMLCanvasElement; programmeFrame: () => HTMLCanvasElement | null; movie: ReturnType<typeof createCinemaPlayer>; stems: ReturnType<typeof createStemTransport>; interact: Interact; inRoom: (p: Point) => boolean }) {

  const cx0 = contents.position.x, cz0 = contents.position.z;
  const timber=woodSurface(),powder=powderCoatSurface();
  const coat={map:powder.color,roughnessMap:powder.linear,...(mobile?{}:{bumpMap:powder.linear,bumpScale:.0012})};
  const dark = new THREE.MeshStandardMaterial({ ...coat,color:0x292e35,emissive:0x070b12,roughness:.78,metalness:.16 });
  const wood = new THREE.MeshStandardMaterial({ color:0x674538,emissive:0x1f120d,roughness:.65,map:timber.color,roughnessMap:timber.linear,bumpMap:timber.linear,bumpScale:.004 });
  const metal = new THREE.MeshStandardMaterial({ ...coat,color:0x555d66,emissive:0x15191f,roughness:.66,metalness:.42 });
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material,bevel=0) => {
    const mesh = new THREE.Mesh(bevel?rboxG(w,h,d,bevel):new THREE.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); contents.add(mesh); return mesh;
  };
  const plates: Plate[] = [];
  let dirty = true,revision=0;
  e.subs.add(() => { dirty = true; });

  // Powder-coated rails and rack ears share a single static batch.
  const trim = new Batch();
  const nickel = new THREE.MeshStandardMaterial({ color: 0xb8c0c9, metalness: .55, roughness: .29, emissive: 0x292e33 });
  const signalWire = new THREE.MeshStandardMaterial({ color: 0x257f8d, emissive: 0x0b292c });
  const black = new THREE.MeshStandardMaterial({ ...coat,color:0x17191d,roughness:.97,metalness:.06,emissive:0x040405 });
  function mount(x: number, y: number, h: number, z = FZ, side = 1) {
    for (const sign of [-1, 1]) {
      const rail = x + sign * .402;
      trim.add(boxG(.042,h,.018), black, [rail,y,z+side*.013]);
      for (const end of [-1, 1]) {
        const py = y + end * (h/2 - .017);
        trim.add(cylG(.012,.014,.006,10), nickel, [rail,py,z+side*.025], [PI2,0,0]);
        trim.add(boxG(.016,.004,.002), black, [rail,py,z+side*.028], [0,0,.65]);
      }
    }
  }
  const rackHeight = STUDIO_CEILING_Y - .42;
  const rackCenter = STUDIO_CEILING_Y - rackHeight / 2;
  for (const x of [RX[0] - .452, RX[3] + .452])
    trim.add(rboxG(.048, rackHeight, .82, .02), black, [x, rackCenter, -2.4]);
  for (const x of RX) {
    for (const sign of [-1,1])
      trim.add(boxG(.039, rackHeight, .017), black, [x + sign * .403, rackCenter, FZ]);
    for (const y of [2.46, 2.78]) {
      mount(x, y, .30);
      trim.add(boxG(W, .30, .018), dark, [x,y,FZ+.01]);
      for (let i = 0; i < 7; i++)
        trim.add(boxG(.63,.009,.005), black, [x,y+(i-3)*.021,FZ+.021]);
    }
    for (const y of [.48, 2.2]) for (let i = 0; i < 31; i++)
      trim.add(boxG(.011,.025,.008), dark, [x - .36 + i * .024,y,FZ + .004]);
  }
  // Side-panel cooling louvers and recessed carry handles are static
  // face details on the existing end uprights. No fan/thermal state is
  // implied, and the handles stay inside the established rack envelope.
  for(const [x,sign] of [[RX[0]-.444,-1],[RX[3]+.444,1]]){
    for(const y of [.86,1.92]){
      trim.add(boxG(.013,.33,.54),dark,[x,y,-2.40]);
      for(let row=0;row<8;row++){
        trim.add(boxG(.016,.013,.46),black,[x+sign*.005,y+(row-3.5)*.035,-2.40]);
      }
      for(const dz of [-.265,.265])trim.add(boxG(.016,.28,.012),metal,[x+sign*.003,y,-2.40+dz]);
    }
    trim.add(boxG(.014,.21,.28),black,[x,2.43,-2.40]);
    for(const z of [-2.49,-2.31])trim.rod([x+sign*.009,2.37,z],[x+sign*.009,2.49,z],.011,nickel);
    trim.rod([x+sign*.009,2.49,-2.49],[x+sign*.009,2.49,-2.31],.011,nickel);
  }
  // Monitor loom terminates at the amplifier bay. Audio taps are passive.
  for (let i = 0; i < 8; i++) {
    const x = 1.55 + .07 * i, y = .125 + i * .017;
    trim.rod([x, 1.52, BZ - .08], [x, y, BZ - .08], .007, signalWire);
    trim.rod([x, y, BZ - .08], [.76 + .05*i, y, BZ - .08], .007, signalWire);
    trim.rod([.76 + .05*i, y, BZ - .08], [.76 + .05*i, .91, BZ - .08], .007, signalWire);
  }
  // racks
  for (const x of RX) {
    const z = (FZ + BZ) / 2;
    trim.add(rboxG(W + .08, rackHeight, FZ - BZ,.012), black, [x, rackCenter, z]);
    for (const y of [.44, STUDIO_CEILING_Y - .02]) {
      trim.add(boxG(W + .08, .04, FZ - BZ + .04), black, [x,y,z]);
      trim.add(boxG(W + .04, .055, .37), black, [x,y,BZ - .185]);
    }
  }
  controlSolid({ x1: cx0 + RX[0] - W / 2 - .04, x2: cx0 + RX[3] + W / 2 + .04, z1: cz0 + BZ, z2: cz0 + FZ });

  const auxHeight = AUX.devices.reduce((sum, id) => sum + (e.dev(id).def.U ?? 1) * U + GAP, 0);
  const drive=movementDisplay(),display=drive.panel.querySelector("canvas")!;
  if(mobile){display.width=420;display.height=315;display.getContext("2d")!.scale(.5,.5);}
  const texture=new THREE.CanvasTexture(display);
  texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;
  const yDrive=AUX.base+auxHeight+.11;
  trim.add(boxG(W,.84,.46),black,[AUX.x,yDrive+.42,AUX.front+.24]);
  function faceplate(canvas:HTMLCanvasElement,map:THREE.CanvasTexture,y:number,height:number){
    const plate=new THREE.Mesh(new THREE.PlaneGeometry(.74,height),plateMat(map));
    plate.rotation.y=Math.PI;plate.position.set(AUX.x,y,AUX.front+.004);
    plate.name=canvas.title;contents.add(plate);return plate;
  }
  display.title="Motion controller / 33 rail drives";
  const driveMesh = faceplate(display,texture,yDrive+.54,.55);
  const patch=document.createElement("canvas");patch.title="Gallery cable patch";
  patch.width=768;patch.height=220;
  const ink=patch.getContext("2d")!;
  ink.fillStyle="#202831";ink.fillRect(0,0,768,220);ink.font="bold 24px monospace";ink.fillStyle="#dcbe8b";
  ink.fillText("MC-33  RAIL DRIVE   /   GALLERY PATCH",30,34);
  for(let j=0;j<33;j++){
    const x=45+j%11*67,y=65+Math.floor(j/11)*56;
    ink.fillStyle="#91a7b7";ink.beginPath();ink.arc(x,y,13,0,2*Math.PI);ink.fill();
    ink.fillStyle="#0a1017";ink.fillRect(x-9,y-7,18,14);
    ink.font="16px monospace";ink.fillStyle="#e9c98d";ink.fillText(String(j+1).padStart(2,"0"),x-10,y+30);
  }
  faceplate(patch,new THREE.CanvasTexture(patch),yDrive+.125,.21);
  let driveAt=0, driveLit=false;
  const auxDepth = AUX.rear - AUX.front, auxZ = (AUX.rear + AUX.front) / 2;
  trim.add(rboxG(W + .08, auxHeight + .13, auxDepth,.012), black, [AUX.x, AUX.base + auxHeight / 2, auxZ]);
  for (const y of [AUX.base - .07, AUX.base + auxHeight + .065]) {
    trim.add(boxG(W + .1, .045, auxDepth + .035), metal, [AUX.x, y, auxZ]);
  }
  controlSolid({ x1: cx0 + AUX.x - .44, x2: cx0 + AUX.x + .44, z1: cz0 + AUX.front, z2: cz0 + AUX.rear });

  // desk, monitor arm and near-field stands
  add(1.15, .84, 2.7, -1.9, .42, 0, wood,.027);
  for (const z of [-.62, .62]) {
    add(.04, .42, .3, -2.45, 1.05, z, metal);
    add(.04, .70, 1.22, -2.45, 1.5, z, dark);
  }
  for (const z of [1.65, -1.65]) {
    add(.1, .97, .1, -2.3, .49, z, metal);
    add(.34, .04, .34, -2.3, .02, z, metal);
    add(.37, .54, .34, -2.3, 1.25, z, dark).rotation.y = speaker(z).f.ry;
  }
  controlSolid({ x1: cx0 - 2.48, x2: cx0 - 1.32, z1: cz0 - 1.85, z2: cz0 + 1.85 });

  const slope = .185;
  add(1.09, .016, 2.6, -1.9, .941, 0, metal).rotation.z = -slope;
  add(.04, .19, 2.6, -2.418, .935, 0, dark);
  const mkPlane = (t: THREE.CanvasTexture, p: Pl, flat: boolean, glass = false) => {
    const g = new THREE.PlaneGeometry(p.w, p.h);
    if (flat) { g.rotateX(-PI2); g.rotateY(PI2); }
    const m = new THREE.Mesh(g, glass ? displayGlass({ map: t }, "studio", "studio", .065) : plateMat(t)); m.position.set(p.x, p.y, p.z); if (flat) m.rotation.z = -slope; else m.rotation.y = p.ry; contents.add(m); return m;
  };
  const scopes = RX.slice(0,3).map(x => {
    const screen = tex(420,160);
    const mesh = mkPlane(screen.t,{x,y:2.318,z:FZ+.035,w:.746,h:.284,ry:0},false,true);
    mount(x,2.318,.31);
    trim.add(boxG(.777,.31,.062),black,[x,2.318,FZ]);
    for (const side of [-1,1]) {
      const px = x + side * .378;
      trim.rod([px,2.225,FZ+.065],[px,2.411,FZ+.065],.008,nickel);
      for (const y of [2.225,2.411]) trim.rod([px,y,FZ],[px,y,FZ+.065],.009,nickel);
    }
    return {screen,mesh};
  });
  const drawScopes = createScopes(e,scopes.map(s=>s.screen.cx));
  // Recessed louver panels and cable strain reliefs under the bridge displays.
  for (const i of [0,2]) {
    const y = i === 0 ? 2.09 : 2.08;
    for (let j=0;j<6;j++) trim.add(boxG(.67,.006,.027),metal,[RX[i],y+j*.016-.044,FZ+.015]);
  }
  for (const [top,h] of [[8,315],[335,356],[704,152],[870,145]])
    mount(RX[3], 2.31 - (top+h/2)*1.56/1024, h*1.56/1024);
  const field = mobile ? tex(256,512) : tex(384, 768);
  field.cx.scale(.75,.75);
  const compactField = mobile ? field : tex(256,512);
  compactField.cx.scale(.5,.5);
  const instruments = fieldDisplay(e, api.movie, api.stems);
  const surface = mkPlane(field.t, { x: RX[3], y: 1.53, z: FZ+.008, w: W, h: 1.56, ry: 0 }, false);
  surface.name = "Spatial monitor and transport";
  api.interact([W, 1.56, .014], { x: cx0 + RX[3], y: 1.53, z: cz0 + FZ + .014 },
    "Field monitor • track controls", 3, api.inRoom, (hit?: THREE.Intersection) => {
      if (!hit) return;
      const q = surface.worldToLocal(hit.point.clone());
      instruments.touch((.5 + q.x / W) * 512, (.5 - q.y / 1.56) * 1024);
    });
  const dashboard = mobile ? tex(480,270) : tex(640,360);
  const meters = document.createElement("canvas");
  meters.width = 960; meters.height = 540;
  const consoleUI = createConsole(e, meters, api.movie, api.feed, api.stems,
    dashboard.cv, () => { dashboard.t.needsUpdate = true; });
  const left = mkPlane(dashboard.t, { ...DESK.mon.f!, z: .62 }, false);
  left.material.fog=false;
  api.interact([.02, .66, 1.18], { x: cx0 - 2.42, y: 1.5, z: cz0 + .62 }, "Studio console", 3, api.inRoom, () => consoleUI.open(left));
  let monitor: ReturnType<typeof createConsole> | undefined;
  const monitorFrame = document.createElement("canvas");
  monitorFrame.width = 480; monitorFrame.height = 213;
  const monitorPixels = monitorFrame.getContext("2d")!;
  // HDMI belongs inside the selected preview app, never on the desktop texture.
  function previewHDMI() {
    const d = e.dev("mon"), input = d.ports[0];
    const signal = e.pwr(d) ? e.video(input) : null;
    const programme = signal && e.dest(input) === e.port(e.dev("dpx"), "out") ? api.programmeFrame() : null;
    if (programme) {
      monitorPixels.filter = d.st.br === 1 ? "none" : `brightness(${d.st.br})`;
      try { monitorPixels.drawImage(programme, 0, 0, monitorFrame.width, monitorFrame.height); }
      finally { monitorPixels.filter = "none"; }
    } else if (signal) {
      paintVideo(monitorPixels, monitorFrame.width, monitorFrame.height, { ...signal, br: signal.br * d.st.br });
    } else paintNoSignal(monitorPixels, monitorFrame.width, monitorFrame.height);
    return monitorFrame;
  }
  const rackPl = (d: Dev, rear: boolean): Pl | undefined => {
    const aux = AUX.devices.includes(d.def.id);
    const r = RACKS.findIndex(list => list.includes(d.def.id)); if (!aux && r < 0) return;
    let y = aux ? AUX.base : BASE;
    for (const id of aux ? AUX.devices : RACKS[r]) { if (id === d.def.id) break; y += (e.dev(id).def.U ?? 1) * U + GAP; }
    const h = (d.def.U ?? 1) * U;
    if (aux) return { x: AUX.x, y: y + h / 2, z: rear ? AUX.rear + .003 : AUX.front - .003, ry: rear ? 0 : Math.PI, w: W, h };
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
        let best: Port | null = null, near = Infinity;
        for (const p of d.ports) { const spot = layoutRear(d).get(p.def.id)!, n = Math.hypot(spot.x - x, spot.y - y); if (n < near && n < Math.max(12, spot.r * 1.6)) { near = n; best = p; } }
        if (best) socket(best); else say(`${d.def.model} rear`);
      } else say(press(d, e, x, y, s.w, s.h) ?? `${d.def.model} · ${d.def.name}`);
    });
    // Auditorium axes are swapped by the house interaction adapter.
    if (target instanceof THREE.Mesh) {
      if (flat) target.rotation.x = slope;
      else if (d.def.id === "nfl" || d.def.id === "nfr") target.rotation.y = pl.ry - PI2;
    }
  }

  // The two physical banks of 31 EQ caps follow both local and synced controls.
  const eq = e.dev("geq"), eqFace = rackPl(eq, false)!;
  const faders = new THREE.InstancedMesh(boxG(.012,.008,.017), nickel, 62);
  const matrix = new THREE.Matrix4();
  function syncFaders() {
    for (let i=0;i<62;i++) {
      const band = i%31, row = i<31 ? 0 : 1;
      const db = eq.st[(row ? "r" : "l") + band];
      const x = eqFace.x + ((36 + (band+.5)*568/31)/640-.5)*W;
      const y = eqFace.y + (.5-(64+70*row-2.2*db)/177)*eqFace.h;
      faders.setMatrixAt(i, matrix.makeTranslation(x,y,FZ+.012));
    }
    faders.instanceMatrix.needsUpdate = true;
    faders.computeBoundingSphere();
  }
  contents.add(faders);
  // One draw for the moving parts. The printed scales only upload on state changes.
  const gauges: {d:Dev; face:Pl; mesh:THREE.Mesh}[] = [];
  for (const d of e.devs) {
    const desk = DESK[d.def.id];
    let fp: Pl | undefined, rp: Pl, flat = false;
    if (desk) { fp = desk.f; rp = desk.r; flat = !!desk.flat; } else { fp = rackPl(d, false); if (!fp) continue; rp = rackPl(d, true)!; }
    const rk = mobile ? .5 : d.def.id === "mon" ? 1 : .75, pl: Plate = { d, rp, r: tex(Math.round(rearSize(d).w * rk), Math.round(rearSize(d).h * rk)) };
    if (rk < 1) pl.r.cx.scale(rk, rk);
    if (fp) { const s = frontSize(d), k = mobile ? .75 : d.def.id === "avp" || d.def.id === "pa" ? .75 : 1; pl.f = tex(Math.round(s.w * k), Math.round(s.h * k)); if (k < 1) pl.f.cx.scale(k, k); }
    const front = fp && mkPlane(pl.f!.t, fp, flat, false), back = mkPlane(pl.r.t, rp, false);
    pl.mesh = front;pl.back=back;
    if (fp && !desk) {
      const aux = AUX.devices.includes(d.def.id);
      mount(fp.x, fp.y, fp.h, aux ? AUX.front : FZ, aux ? -1 : 1);
      // Retain full artwork for close inspection and original hit coordinates at both sizes.
      if (!mobile && d.def.anim) {
        const {w,h} = frontSize(d);
        pl.small = tex(w/2, Math.ceil(h/2));
        pl.small.cx.scale(.5,pl.small.cv.height/h);
      }
      if (front && ["vu","cue","fosi"].includes(d.def.id)) gauges.push({d, face:fp, mesh:front});
      if (["vu","cue"].includes(d.def.id)) {
        for (const center of [185,465]) {
          const x = fp.x + (center*.78/640-.5)*W;
          for (const s of [-1,1]) {
            trim.add(boxG(.245,.008,.018),nickel,[x,fp.y+s*.091,FZ+.012]);
            trim.add(boxG(.008,.184,.018),nickel,[x+s*.12,fp.y,FZ+.012]);
          }
        }
      }
      if (d.def.id === "dcp") {
        for (const [px,py,r] of [[190,138,49],[704,132,28]]) {
          const ring = new THREE.TorusGeometry(r*W/1280,.003,6,32);
          trim.add(ring,nickel,[fp.x+(px/1280-.5)*W,fp.y+(.5-py/265)*fp.h,FZ+.012]);
        }
      }
      trim.add(boxG(W-.045, .004, .016), nickel, [fp.x,fp.y + fp.h/2,fp.z + (aux ? -.003 : .003)]);
    }
    plates.push(pl);
    if (d.def.id === "mon") {
      front!.material.fog=false;
      api.interact([.02, .66, 1.18], { x: cx0 - 2.42, y: 1.5, z: cz0 - .62 }, "Audi Screen 1", 3, api.inRoom, () => monitor!.open(front!));
      monitor = createConsole(e, meters, api.movie, api.feed, api.stems,
        pl.f!.cv, () => { pl.f!.t.needsUpdate = true; }, previewHDMI);
      const supply = () => {
        const tint = housePower.on("studio") ? 0xffffff : 0;
        left.material.color.setHex(tint);
        front!.material.color.setHex(tint);
      };
      housePower.listen(supply);
      supply();
    } else if (front) touch(d, fp!, flat, front, false);
    touch(d, rp, false, back, true);
  }

  for (const y of [.395,STUDIO_CEILING_Y-.01]) trim.add(boxG(3.48,.016,.055),nickel,[.53,y,FZ]);
  trim.flush(contents, "Rack trim and monitor loom");
  // Covered trunks along the skirting, below the patch bays.
  add(4.28, .21, .13, -.69, .17, -2.968, dark);
  add(.13, .21, 4.98, -2.77, .17, -.49, dark);
  add(3.15, .21, .13, -1.33, .17, 2.59, dark);
  for (const x of [AUX.x - .29, AUX.x + .29]) {
    add(.045, .93, .046, x, .61, AUX.rear + .035, metal);
  }
  // Cables are batched into one mesh and follow the covered trunks.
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
        const wall = Math.abs(end.n.z) > .99;
        const drop = new THREE.Vector3(wall ? stub.x : deskX, stub.y - .06, wall ? (end.n.z > 0 ? 2.59 : wallZ) : stub.z);
        return [end.p, stub, drop, new THREE.Vector3(drop.x, height, drop.z)];
      };
      const start = lead(A), finish = lead(B);
      const points = [...start];
      if (A.p.z * B.p.z < 0 || Math.abs(A.n.z - B.n.z) > .1) {
        points.push(new THREE.Vector3(deskX, height, start[3].z), new THREE.Vector3(deskX, height, finish[3].z));
      }
      points.push(...finish.reverse());
      // Sample each bend locally so long raceways cannot flatten short plug returns.
      const route = points.filter((p,i)=>!i || p.distanceToSquared(points[i-1])>1e-8);
      if (route.length<2) continue;
      const path = fillet(route,.082,mobile?4:7);
      const g = tubeGeo(path,1.12*cableRadius(cb.a),mobile?7:10), col = new THREE.Color(cableColor(cb.a));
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

  const needles = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).translate(0,.5,0),
    new THREE.MeshBasicMaterial({color:0x26170d}), gauges.length*2);
  needles.frustumCulled = false;
  contents.add(needles);
  const scale = new THREE.Vector3();
  function moveNeedles(now:number, all:boolean) {
    let count = 0;
    for (const {d,face,mesh} of gauges) {
      if (!all && !frustum.intersectsObject(mesh)) continue;
      const dial = vuDial(145,d.def.id === "fosi");
      for (let i=0;i<2;i++) {
        const a = vuAngle(vuReading(d,e,i,now));
        const dx = Math.cos(a)*dial.radius*.92*dial.stretch*.78*W/640;
        const dy = -Math.sin(a)*dial.radius*.92*face.h/177;
        matrix.makeRotationZ(-Math.atan2(dx,dy)).scale(scale.set(.0036,Math.hypot(dx,dy),1));
        matrix.setPosition(face.x+((185+280*i)*.78/640-.5)*W,face.y+(.5-(16+dial.pivot)/177)*face.h,FZ+.005);
        needles.setMatrixAt(count++,matrix);
      }
    }
    needles.count = count;
    needles.instanceMatrix.needsUpdate = true;
    needles.computeBoundingSphere();
  }

  const frustum = new THREE.Frustum(), projection = new THREE.Matrix4(), inverse = new THREE.Matrix4();
  let distant = false, nextField = 0, nextScopes = 0,fieldRevision=-1;
  let cursor = 0;
  const mobilePanels=new RoundRobinRefresh(),mobileScopes=new RoundRobinRefresh();
  const scopeRevision=scopes.map(()=>-1);
  const cameraWorld=new THREE.Vector3(),facePosition=new THREE.Vector3(),faceNormal=new THREE.Vector3();
  const paint = (all: boolean, now: number) => {
    if (all) syncFaders();
    moveNeedles(now,all);
    scopes.forEach(({screen,mesh}, i) => {
      if (all || (now >= nextScopes && frustum.intersectsObject(mesh))) {if(drawScopes(i,now))screen.t.needsUpdate = true;if(all)scopeRevision[i]=revision;}
    });

    if (all || now >= nextScopes) nextScopes = now + 67;
    // Rotate through animated faces so a rack filling the viewport cannot
    // trigger dozens of canvas uploads on the same playback frame.
    let remaining = mobile && !all ? 3 : Infinity;
    const start = cursor;
    for (let i = 0; i < plates.length; i++) {
      if (!remaining) break;
      const index = (start + i) % plates.length;
      const p = plates[index];
      if (!all && (!p.mesh || !frustum.intersectsObject(p.mesh))) continue;
      // Full mixer and status screens are large. Prioritize analogue needles and scopes.
      const id = p.d.def.id;
      if (!all && (id === "mx" || id === "ms" || id === "pow") && now - (p.last ?? 0) < 95) continue;
      if (!all && ["pa", "avp", "spk"].includes(id) && now - (p.last ?? 0) < 100) continue;
      if (!all && distant && now - (p.last ?? 0) < 140) continue;
      p.last = now;
      if (id === "mon") {
        if (all) {
          const rs = rearSize(p.d); fit(p.r.cx, rs.w, rs.h); drawRear(p.d, p.r.cx, rs.w, rs.h);
          p.r.t.needsUpdate = true;p.rearRevision=revision;
        }
        continue;
      }
      if (p.f && (all || p.d.def.anim)) {
        const face = distant && p.small ? p.small : p.f;
        const size = frontSize(p.d);
        fit(face.cx, size.w, size.h);
        drawPanel(p.d, e, face.cx, size.w, size.h);
        face.t.needsUpdate = true;p.frontRevision=revision;
        remaining--; cursor = (index + 1) % plates.length;
        (p.mesh!.material as THREE.MeshBasicMaterial).map = face.t;
      }
      if (all) { const s = rearSize(p.d); fit(p.r.cx, s.w, s.h); drawRear(p.d, p.r.cx, s.w, s.h); p.r.t.needsUpdate = true;p.rearRevision=revision; }
    }
  };
  // Both faces of one unit can intersect a frustum. Reject the
  // backwards-facing one before spending a mobile canvas upload.
  function visibleFace(mesh:THREE.Mesh|undefined){
    if(!mesh||!frustum.intersectsObject(mesh))return false;
    const normal=mesh.geometry.getAttribute("normal");
    if(!normal)return true;
    facePosition.setFromMatrixPosition(mesh.matrixWorld);
    faceNormal.fromBufferAttribute(normal,0).transformDirection(mesh.matrixWorld);
    return facePosition.sub(cameraWorld).dot(faceNormal)<0;
  }
  function pendingVisibleRefresh(){
    return fieldRevision!==revision&&visibleFace(surface)||
      scopes.some((scope,i)=>scopeRevision[i]!==revision&&visibleFace(scope.mesh))||
      plates.some(p=>p.rearRevision!==revision&&visibleFace(p.back)||
        (p.f&&p.d.def.id!=="mon"&&p.frontRevision!==revision&&visibleFace(p.mesh)));
  }
  function paintBudgeted(now:number,otherUploads:number,powered:boolean){
    moveNeedles(now,false);
    let remaining=rackUploadBudget(mobile,otherUploads);
    if(!remaining)return;
    if(now>=nextScopes||scopes.some((s,i)=>scopeRevision[i]!==revision&&visibleFace(s.mesh))){
      remaining-=mobileScopes.run(scopes.length,Math.min(remaining,mobile?1:2),i=>{
        const {screen,mesh}=scopes[i];
        if(!visibleFace(mesh)||(!powered&&scopeRevision[i]===revision))return false;
        const changed=drawScopes(i,now);
        scopeRevision[i]=revision;
        if(changed)screen.t.needsUpdate=true;
        return changed;
      });
      nextScopes=now+50;
    }
    // Interleave front and rear slots so a hidden or non-animated face
    // cannot starve a visible one. A new state revision remains pending
    // until each visible panel has painted it, including power-off states.
    mobilePanels.run(plates.length*2,remaining,slot=>{
      const p=plates[Math.floor(slot/2)],rear=slot%2===1;
      if(rear){
        if(p.rearRevision===revision||!visibleFace(p.back))return false;
        const size=rearSize(p.d);fit(p.r.cx,size.w,size.h);drawRear(p.d,p.r.cx,size.w,size.h);
        p.r.t.needsUpdate=true;p.rearRevision=revision;
        return true;
      }
      const face=distant&&p.small?p.small:p.f;
      const changed=!!face&&!!p.mesh&&(p.mesh.material as THREE.MeshBasicMaterial).map!==face.t;
      const stale=p.frontRevision!==revision||changed,id=p.d.def.id;
      if(!face||id==="mon"||!visibleFace(p.mesh)||(!stale&&(!powered||!p.d.def.anim)))return false;
      if(!stale&&(["mx","ms","pow"].includes(id)&&now-(p.last??0)<95||
        ["pa","avp","spk"].includes(id)&&now-(p.last??0)<100||distant&&now-(p.last??0)<140))return false;
      const size=frontSize(p.d);fit(face.cx,size.w,size.h);drawPanel(p.d,e,face.cx,size.w,size.h);
      face.t.needsUpdate=true;p.frontRevision=revision;p.last=now;
      (p.mesh!.material as THREE.MeshBasicMaterial).map=face.t;
      return true;
    });
  }
  function paintField(now: number) {
    const target = distant ? compactField : field;
    fit(target.cx, 512, 1024);
    instruments.draw(now,target.cx);
    target.t.needsUpdate = true;fieldRevision=revision;
    surface.material.map = target.t;
  }
  paintField(performance.now());
  paint(true, performance.now());
  let next = 0, nextOverlay = 0, present = false, failed = false;
  return {
    needsPreview: () => consoleUI.needsPreview() || !!monitor?.needsPreview(),
    // A drawing error must never take the whole house loop down with it.
    update(cam: THREE.Camera, zone: string) {
      try { this.step(cam, zone); } catch (err) { if (!failed) { failed = true; console.error("Control room update failed", err); } }
    },
    step(cam: THREE.Camera, zone: string) {
      if (zone !== "auditorium" || !api.inRoom(cam.position)) {
        present = false;
        return;
      }
      const now = performance.now();
      if (document.hidden) return;
      // The focused DOM covers the desk. Update only its open app.
      const active = consoleUI.active() ? consoleUI : monitor?.active() ? monitor : null;
      if (active && now >= nextOverlay) {
        active.draw();
        nextOverlay = now + (mobile ? 150 : 100);
      }
      if (consoleUI.focused() || monitor?.focused()) return;
      if (!present) {
        present = true;
        next = now + 50;
        nextField = now + 180;
        return;
      }
      if ((!dirty && now < next && now < nextField && now < driveAt) ||
          Math.hypot(cam.position.x - cx0, cam.position.z - cz0) > 7) return;
      // House supplies a cinema-local camera. Mesh matrices include the basement transform.
      projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      if (contents.parent) projection.multiply(inverse.copy(contents.parent.matrixWorld).invert());
      frustum.setFromProjectionMatrix(projection);
      cameraWorld.copy(cam.position);if(contents.parent)cameraWorld.applyMatrix4(contents.parent.matrixWorld);
      // Hysteresis prevents rapid texture swaps while standing near the threshold.
      distant = cam.position.z - cz0 - FZ > (distant ? 1.35 : 1.55);
      let driveUpload=0;
      if (now >= driveAt) {
        const powered = !!e.dev("pdu").st.a || !!e.dev("pdu").st.b;
        if ((powered || driveLit) && frustum.intersectsObject(driveMesh)) {
          if (powered) drive.draw();
          else display.getContext("2d")!.clearRect(0,0,840,630);
          texture.needsUpdate = true;driveUpload=1;
          driveLit = powered;
        }
        driveAt = now + (mobile ? 250 : 125);
      }
      const mainPowered=Boolean(e.dev("pow").st.main);
      if (!dirty && !mainPowered && !pendingVisibleRefresh()) { next = nextField = now + 200; return; }
      const period = 1000 / (mobile ? mainPowered ? 20 : 10 : 30), fieldPeriod = 1000 / (mobile ? 8 : 12);
      if (now >= nextField && nextField <= next) {
        if (frustum.intersectsObject(surface)) paintField(now);
        nextField = Math.max(now + fieldPeriod * .75, nextField + fieldPeriod);
      } else if (now >= next) {
        if (dirty) {
          const signature = e.cables.map(c => c.id).join(",");
          if (signature !== sig) { sig = signature; rebuild(); }
          revision++;
          syncFaders();
        }
        paintBudgeted(now,driveUpload,mainPowered);
        next = Math.max(now + period * .75, next + period);
        dirty = false;
      }
    },
  };
}
