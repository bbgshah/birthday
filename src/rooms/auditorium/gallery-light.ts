import * as T from "three";
import { fixtureFalloff } from "../mansion/fixture-energy";

// Light volume computed once when the gallery loads (same idea as the L1 room volume): each cell stores summed
// lamp energy and direction, with the decks and the hall roof blocking light. Surfaces sample it, so no live lights.
export type Box = [number, number, number, number, number, number]; // x1 x2 y1 y2 z1 z2

function blocked(a: T.Vector3, b: T.Vector3, boxes: Box[]) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  for (const [x1, x2, y1, y2, z1, z2] of boxes) {
    let t0 = 0, t1 = 1;
    for (const [o, d, lo, hi] of [[a.x, dx, x1, x2], [a.y, dy, y1, y2], [a.z, dz, z1, z2]]) {
      if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { t0 = 2; break; } continue; }
      let n = (lo - o) / d, f = (hi - o) / d;
      if (n > f) [n, f] = [f, n];
      t0 = Math.max(t0, n); t1 = Math.min(t1, f);
      if (t0 > t1) break;
    }
    if (t0 > .002 && t0 < t1 && t0 < .98) return true;
  }
  return false;
}

export function lightVolume(lamps: T.Vector3[], boxes: Box[], lo: [number, number, number], hi: [number, number, number], step = .8, radius = 5.6) {
  const nx = Math.ceil((hi[0] - lo[0]) / step) + 1, ny = Math.ceil((hi[1] - lo[1]) / step) + 1, nz = Math.ceil((hi[2] - lo[2]) / step) + 1;
  const data = new Float32Array(nx * ny * nz * 4);
  const cell = new T.Vector3(), dir = new T.Vector3();
  for (const lamp of lamps) {
    const range = (c: number, o: number, n: number): [number, number] => [Math.max(0, Math.floor((c - radius - o) / step)), Math.min(n - 1, Math.ceil((c + radius - o) / step))];
    const [x0, x1] = range(lamp.x, lo[0], nx), [y0, y1] = range(lamp.y, lo[1], ny), [z0, z1] = range(lamp.z, lo[2], nz);
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      cell.set(lo[0] + x * step, lo[1] + y * step, lo[2] + z * step);
      const d = cell.distanceTo(lamp);
      if (d >= radius || d < .01) continue;
      const e = fixtureFalloff(d, radius) * 3.6 * (blocked(cell, lamp, boxes) ? .08 : 1);
      dir.subVectors(lamp, cell).multiplyScalar(1 / d);
      const i = 4 * (x + nx * (y + ny * z));
      data[i] += dir.x * e; data[i + 1] += dir.y * e; data[i + 2] += dir.z * e; data[i + 3] += e;
    }
  }
  const acc = [0, 0, 0, 0];
  // Trilinear lookup. Returns the lighting multiplier for a surface point with unit normal n.
  return (x: number, y: number, z: number, px: number, py: number, pz: number) => {
    const fx = Math.min(nx - 1.001, Math.max(0, (x - lo[0]) / step)), fy = Math.min(ny - 1.001, Math.max(0, (y - lo[1]) / step)), fz = Math.min(nz - 1.001, Math.max(0, (z - lo[2]) / step));
    const ix = Math.floor(fx), iy = Math.floor(fy), iz = Math.floor(fz), tx = fx - ix, ty = fy - iy, tz = fz - iz;
    acc.fill(0);
    for (let c = 0; c < 8; c++) {
      const sx = c & 1, sy = (c >> 1) & 1, sz = c >> 2;
      const w = (sx ? tx : 1 - tx) * (sy ? ty : 1 - ty) * (sz ? tz : 1 - tz);
      const i = 4 * (ix + sx + nx * (iy + sy + ny * (iz + sz)));
      for (let k = 0; k < 4; k++) acc[k] += data[i + k] * w;
    }
    const len = Math.hypot(acc[0], acc[1], acc[2]) || 1;
    const facing = .3 + .7 * Math.max(0, (acc[0] * px + acc[1] * py + acc[2] * pz) / len);
    return .2 + acc[3] * facing;
  };
}
