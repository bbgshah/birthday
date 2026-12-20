import * as T from "three";
import { fixtureFalloff } from "../src/rooms/mansion/fixture-energy";

import { galleryShell } from "../src/rooms/auditorium/speaker-gallery";
import { GALLERY_FORMAT, TRACK_SAMPLES, type Box } from "../src/rooms/auditorium/gallery-light";

function blocked(a: T.Vector3, b: T.Vector3, boxes: Box[]) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  // Slab intersection without allocating three nested arrays per ray and box.
  for (const box of boxes) {
    let t0=0,t1=1;
    for(let k=0;k<6;k+=2){
      const o=k===0?a.x:k===2?a.y:a.z, d=k===0?dx:k===2?dy:dz;
      const lo=box[k],hi=box[k+1];
      if(Math.abs(d)<1e-9){
        if(o<lo||o>hi){ t0=2; break; }
        continue;
      }
      t0=Math.max(t0,((d>0?lo:hi)-o)/d);
      t1=Math.min(t1,((d>0?hi:lo)-o)/d);
      if(t0>t1)break;
    }
    if (t0 > .002 && t0 < t1 && t0 < .98) return true;
  }
  return false;
}

function lightVolume(lamps: T.Vector3[], boxes: Box[], lo: [number, number, number], hi: [number, number, number], step = .8, radius = 5.6) {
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

// Bake the exact vertex order for each LOD. Only the two scalar streams,
// never the occlusion volume or the fixture list, are shipped to the game.
function bakeTier(small: boolean) {
  const {shell, metal, hardware, occluders, movers} = galleryShell(small);
  const light = lightVolume(shell.lamps, occluders, [-38.5,-.4,-10.4], [4.5,15.8,21.2], .4);
  const values = new Uint8Array(shell.vertexCount() + TRACK_SAMPLES * movers.length);
  const encode = (energy: number) => Math.round(170 * Math.max(.16, Math.min(1.5, energy)));
  let offset = 0;
  for (const [material, meshes] of shell.bins) {
    if (!shell.mats.includes(material as T.MeshBasicMaterial)) continue;
    for (const mesh of meshes) {
      const p = mesh.getAttribute("position"), n = mesh.getAttribute("normal");
      for (let i = 0; i < p.count; i++) {
        const nx=n.getX(i), ny=n.getY(i), nz=n.getZ(i);
        const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
        const irradiance = light(x+nx*.16,y+ny*.16,z+nz*.16,nx,ny,nz);
        // A narrow grazing highlight on the machined surfaces, stored in the bake.
        const sheen = material===hardware
          ? .095+.49*Math.pow(Math.abs(nx*.51+ny*.80+nz*.31),8)
          : material===metal ? .05*Math.pow(Math.abs(nx*.42+ny*.81+nz*.40),8) : 0;
        // Compress hot fixture pools to retain steel edges in SDR.
        const energy=material===hardware ?  .83*irradiance/(.86+.39*irradiance)+sheen : irradiance+sheen;
        values[offset++] = encode(material===hardware?Math.min(1.02,energy):energy);
      }
    }
  }
  for(const {home,axis,base,travel} of movers){
    const point={...home};
    for(let j=0;j<TRACK_SAMPLES;j++){
      point[axis]=base+travel*(2*j/(TRACK_SAMPLES-1)-1);
      values[offset++]=encode(light(point.x,point.y,point.z,0,1,0));
    }
  }
  if (offset !== values.length) throw new Error("Gallery vertex count changed during bake");
  return values;
}

export function bakeGallery() {
  const full=bakeTier(false), compact=bakeTier(true);
  const data=new Uint8Array(12+full.length+compact.length);
  const header=new DataView(data.buffer);
  header.setUint32(0,GALLERY_FORMAT,true);
  header.setUint32(4,full.length,true);
  header.setUint32(8,compact.length,true);
  data.set(full,12);
  data.set(compact,12+full.length);
  return data;
}
