import * as THREE from "three";

import { buildArcSlider } from "./door";
import { BACKDROP, CENTER, DECK_Y, FRONT_X, UNDER, polar, underDoor } from "./layout";
import type { Kit } from "./kit";

// Flat-shaded surfaces from quads, in world coordinates (all static, so the house batches them).
class Surf {
  pos: number[] = []; idx: number[] = [];
  quad(a: number[], b: number[], c: number[], d: number[]) {
    const i = this.pos.length / 3;
    this.pos.push(...a, ...b, ...c, ...d);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setIndex(this.idx);
    const uv: number[] = [];
    for (let i = 0; i < this.pos.length; i += 3) uv.push(this.pos[i] / 2, this.pos[i + 2] / 4);
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }
}
const P = (r: number, phi: number, y: number) => { const p = polar(r, phi); return [p.x, y, p.z]; };
const slices = (p0: number, p1: number) => Math.max(1, Math.ceil((p1 - p0) / .06));
// Horizontal ring sector between radii r1 and r2 at height y.
function tread(s: Surf, r1: number, r2: number, y: number, p0: number, p1: number) {
  const n = slices(p0, p1);
  for (let i = 0; i < n; i++) {
    const a = p0 + ((p1 - p0) * i) / n, b = p0 + ((p1 - p0) * (i + 1)) / n;
    s.quad(P(r1, a, y), P(r2, a, y), P(r2, b, y), P(r1, b, y));
  }
}
// Vertical wall on the arc of radius r.
function wall(s: Surf, r: number, y0: number, y1: number, p0: number, p1: number) {
  const n = slices(p0, p1);
  for (let i = 0; i < n; i++) {
    const a = p0 + ((p1 - p0) * i) / n, b = p0 + ((p1 - p0) * (i + 1)) / n;
    s.quad(P(r, a, y0), P(r, b, y0), P(r, b, y1), P(r, a, y1));
  }
}
// Vertical plate along the radius at angle phi.
const radial = (s: Surf, phi: number, r1: number, r2: number, y0: number, y1: number) =>
  s.quad(P(r1, phi, y0), P(r2, phi, y0), P(r2, phi, y1), P(r1, phi, y1));

// Under the screen: a fan of stairs from the deck down to a landing, the curved wall (same arc as the screen, slightly
// closer to the seats) with an auto-opening curved glass door, and the platform behind it, which is empty for now.
export function buildUnder(kit: Kit) {
  const { band, add, mats: m } = kit;
  const { half: A, rTop, rBot, rDoor, steps: n, top: T, endHalf: E } = UNDER;
  const run = (rBot - rTop) / n, rise = DECK_Y / n, back = BACKDROP.radius, gap = UNDER.doorW / rDoor;

  // Wooden fan treads and landing share one mesh.
  const steps = new Surf();
  for (let k = 0; k < n; k++) {
    const ro = rBot - k * run;
    const y = (k + 1) * rise;
    tread(steps, ro - run, ro, y, -A, A);
    wall(steps, ro, y - .05, y, -A, A);
  }
  tread(steps, rBot, rDoor, .02, -A, A); // landing in front of the door
  add(steps.geometry(), m.wood, 0, 0, 0);
  const st = new Surf();
  // Deck apron between the straight front edge and the first step's arc.
  const nz = slices(-A, A);
  for (let i = 0; i < nz; i++) {
    const a = -A + (2 * A * i) / nz, b = -A + (2 * A * (i + 1)) / nz;
    st.quad(P(rTop, a, DECK_Y), [FRONT_X, DECK_Y, CENTER.z + rTop * Math.sin(a)], [FRONT_X, DECK_Y, CENTER.z + rTop * Math.sin(b)], P(rTop, b, DECK_Y));
  }
  add(st.geometry(), m.solid, 0, 0, 0);

  // Wall under the screen with the door gap, closed top (the separation from the screen), end plates.
  const w = new Surf();
  wall(w, rDoor, 0, T, -E, -gap / 2);
  wall(w, rDoor, 0, T, gap / 2, E);
  wall(w, rDoor, UNDER.doorH, T, -gap / 2, gap / 2);
  tread(w, rDoor, back, T, -E, E);
  for (const sgn of [-1, 1]) radial(w, sgn * E, rDoor, back, 0, T);
  add(w.geometry(), m.underWall, 0, 0, 0);

  // Silver door frame and a lit line along the top of the wall.
  const f = new Surf();
  wall(f, rDoor - .01, UNDER.doorH, UNDER.doorH + .07, -gap / 2 - .02, gap / 2 + .02);
  for (const sgn of [-1, 1]) wall(f, rDoor - .01, 0, UNDER.doorH, sgn * gap / 2, sgn * (gap / 2 + .015));
  add(f.geometry(), m.silverBoth, 0, 0, 0);
  band(CENTER, rDoor - .02, .05, T - .06, -Math.PI / 2 - E, 2 * E, m.glow);

  const doorAt = polar(rDoor, 0);
  const door = buildArcSlider(kit, {
    name: "Under-screen door", cx: CENTER.x, cz: CENTER.z, r: rDoor + .05, half: gap / 2, height: UNDER.doorH,
    near: p => Math.hypot(p.x - doorAt.x, p.z - doorAt.z) < 3.2 && p.y < 3,
  });
  underDoor.open = door.open;
  return door;
}
