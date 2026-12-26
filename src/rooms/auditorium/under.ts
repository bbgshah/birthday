import * as THREE from "three";

import { BACKDROP, CENTER, DECK_Y, FRONT_X, UNDER, polar } from "./layout";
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
function wall(s: Surf, r: number, y0: number, y1: number, p0: number, p1: number, inward=false) {
  const n = slices(p0, p1);
  for (let i = 0; i < n; i++) {
    const a = p0 + ((p1 - p0) * i) / n, b = p0 + ((p1 - p0) * (i + 1)) / n;
    if(inward)s.quad(P(r,a,y0),P(r,a,y1),P(r,b,y1),P(r,b,y0));
    else s.quad(P(r, a, y0), P(r, b, y0), P(r, b, y1), P(r, a, y1));
  }
}
// Vertical plate along the radius at angle phi.
const radial = (s: Surf, phi: number, r1: number, r2: number, y0: number, y1: number) =>
  s.quad(P(r1, phi, y0), P(r2, phi, y0), P(r2, phi, y1), P(r1, phi, y1));

// Under the screen: a fan of stairs from the deck down to a landing, the curved wall (same arc as the screen, slightly
// closer to the seats).
export function buildUnder(kit: Kit) {
  const { box, band, add, mats: m } = kit;
  const { half: A, rTop, rBot, rDoor, steps: n, top: T, endHalf: E } = UNDER;
  const run = (rBot - rTop) / n, rise = DECK_Y / n, back = BACKDROP.radius;

  // Wooden fan treads and landing share one mesh.
  const steps = new Surf(), nosing = new Surf();
  for (let k = 0; k < n; k++) {
    const ro = rBot - k * run;
    const y = (k + 1) * rise;
    tread(steps, ro - run, ro, y, -A, A);
    wall(steps, ro, y - .056, y, -A, A);
    // Real lower faces and rear edges for the view from the piano.
    tread(steps, ro, ro-run, y-.056, -A, A);
    wall(steps, ro-run, y, y-.056, -A, A);
    tread(nosing, ro-.046, ro+.004, y+.003, -A, A);
    wall(nosing, ro+.004, y-.018, y+.003, -A, A);
  }
  tread(steps, rBot, rDoor, .02, -A, A); // landing in front of the door
  add(nosing.geometry(), m.brass, 0, 0, 0);
  add(steps.geometry(), m.wood, 0, 0, 0);
  const st = new Surf();
  // Deck apron between the straight front edge and the first step's arc.
  const nz = slices(-A, A);
  for (let i = 0; i < nz; i++) {
    const a = -A + (2 * A * i) / nz, b = -A + (2 * A * (i + 1)) / nz;
    st.quad(P(rTop, a, DECK_Y), [FRONT_X, DECK_Y, CENTER.z + rTop * Math.sin(a)], [FRONT_X, DECK_Y, CENTER.z + rTop * Math.sin(b)], P(rTop, b, DECK_Y));
  }
  add(st.geometry(), m.solid, 0, 0, 0);

  // Radial stringers carry the open treads, leaving the centre of the gallery clear.
  for (const angle of [-.67,-.49,.49,.67]) {
    const a = polar(rTop,angle), b = polar(rBot,angle);
    const girder = box(Math.hypot(rBot-rTop,DECK_Y),.18,.11,(a.x+b.x)/2,DECK_Y/2-.08,(a.z+b.z)/2,m.base);
    girder.rotation.set(0,angle,Math.atan2(DECK_Y,rBot-rTop),"YXZ");
  }
  // Slatted lining follows the back of the landing.
  for (let i=-39;i<=39;i++) {
    const angle = i*E/40;
    const p = polar(rDoor-.046,angle);
    box(.085,T-.25,.175,p.x,T/2,p.z,m.wood).rotation.y = angle;
    if (i%5 === 0) {
      const seam = polar(rDoor-.097,angle);
      box(.018,T-.32,.018,seam.x,T/2,seam.z,m.brass).rotation.y = angle;
    }
  }
  // A restrained curved wood plinth below the existing lining. The dark
  // toe reveal and finished slat root sit over the same authored wall;
  // nothing is added to the stairs' walking surfaces or doorway.
  const plinth=new Surf(),toe=new Surf();
  const plinthRadius=rDoor-.102;
  wall(plinth,plinthRadius,.032,.102,-E,E,true);
  tread(plinth,plinthRadius,rDoor-.009,.102,-E,E);
  wall(toe,rDoor-.091,.001,.032,-E,E,true);
  for(const sign of [-1,1])radial(plinth,sign*E,plinthRadius,rDoor-.009,.032,.102);
  add(plinth.geometry(),m.wood,0,0,0);
  add(toe.geometry(),m.base,0,0,0);
  // Closed curved wall and end plates under the screen.
  const w = new Surf();
  wall(w, rDoor, 0, T, -E, E);
  tread(w, rDoor, back, T, -E, E);
  for (const sgn of [-1, 1]) radial(w, sgn * E, rDoor, back, 0, T);
  add(w.geometry(), m.underWall, 0, 0, 0);

  band(CENTER, rDoor - .02, .05, T - .06, -Math.PI / 2 - E, 2 * E, m.glow);
}
