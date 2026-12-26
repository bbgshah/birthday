import {galleryTubeUV,galleryRodV,galleryStripAround,galleryPeriodicRepeats,GALLERY_METRES_PER_TILE} from "./gallery-uv.ts";
import * as T from "three";
import { paint, woodTexture } from "./tex";
import { galleryMapSizes,generateGalleryPixels,type GalleryFinish } from "./gallery-material-model.ts";
import {isMobileScreen} from "../../video-render";

// Immutable, shared colour tiles carry the material microrelief. The
// gallery remains one prelit vertex-colour pipeline, with no normal maps,
// extra fragment texture fetches, dynamic lights or geometry changes.
function finish(kind:GalleryFinish,size:number,repeatX=1,repeatY=repeatX){
  const pixels=generateGalleryPixels(kind,size);
  const map=paint(size,size,(ctx,w,h)=>{
    const image=ctx.createImageData(w,h);image.data.set(pixels);ctx.putImageData(image,0,0);
  });
  map.name="Gallery "+kind;
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(repeatX,repeatY);
  return map;
}
let textures: ReturnType<typeof make> | undefined;
function make() {
  const mobile=isMobileScreen(navigator),sizes=galleryMapSizes(mobile);
  // A 16-thread tile repeated 12 times creates short-scale acoustic weave
  // on the wall bays; the cone has its own tighter twill and cabinet paint.
  return {wood:woodTexture(),deck:finish("deck",sizes.deck),steel:finish("steel",sizes.steel),
    cloth:finish("cloth",sizes.cloth,12),weave:finish("weave",sizes.weave,5,6),shell:finish("shell",sizes.shell,3)};
}
export const tex = () => (textures ??= make());

// Unlit material: shading is baked into vertex colours and the gallery light volume tints each instance.
export function litMat(color: number, map?: T.Texture, vertexColors = true) {
  return new T.MeshBasicMaterial({ color, map: map ?? null, vertexColors, side: T.DoubleSide });
}

// ---- Geometry ----
const cache = new Map<string, T.BufferGeometry>();
function memo(key: string, make: () => T.BufferGeometry) {
  let g = cache.get(key);
  if (!g) cache.set(key, g = make());
  return g;
}
const k = (...n: number[]) => n.map(v => v.toFixed(4)).join("|");
// World-scaled UVs so a texture keeps its texel size on large and small boxes.
export function boxGeo(w: number, h: number, d: number, tile = 1.2) {
  return memo("b" + k(w, h, d, tile), () => {
    const g = new T.BoxGeometry(w, h, d), uv = g.getAttribute("uv") as T.BufferAttribute;
    const dim = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) {
      const n = f * 4 + i;
      uv.setXY(n, uv.getX(n) * dim[f][0] / tile, uv.getY(n) * dim[f][1] / tile);
    }
    return g;
  });
}
export const cylGeo = (r1: number, r2: number, len: number, seg = 12, open = false) =>
  memo("c" + k(r1, r2, len, seg, open ? 1 : 0), () => {
    const g = new T.CylinderGeometry(r1, r2, len, seg, 1, open), uv = g.getAttribute("uv") as T.BufferAttribute;
    const index=g.index!,seen=new Uint8Array(uv.count);
    for(const group of g.groups)for(let i=group.start;i<group.start+group.count;i++){
      const v=index.getX(i);if(seen[v])continue;seen[v]=1;
      const side=group.materialIndex===0,r=group.materialIndex===1?r1:r2;
      const width=(side?Math.PI*(r1+r2):2*r)/GALLERY_METRES_PER_TILE;
      const height=(side?len:2*r)/GALLERY_METRES_PER_TILE;
      uv.setXY(v,uv.getX(v)*width,uv.getY(v)*height);
    }
    return g;
  });
const unit = new T.Vector3(0, 1, 0), one = new T.Vector3(1, 1, 1);
export const at = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) =>
  new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, "YXZ")), one);
// Unit cylinder (height 1) stretched between two points.
function between(a: T.Vector3, b: T.Vector3) {
  const dir = new T.Vector3().subVectors(b, a), len = dir.length();
  const q = new T.Quaternion().setFromUnitVectors(unit, len ? dir.divideScalar(len) : unit);
  return new T.Matrix4().compose(new T.Vector3().addVectors(a, b).multiplyScalar(.5), q, new T.Vector3(1, len, 1));
}

export function merge(list: T.BufferGeometry[]) {
  let vc = 0, ic = 0;
  const colored = !!list[0]?.getAttribute("color");
  for (const g of list) { const n = g.getAttribute("position").count; vc += n; ic += g.index ? g.index.count : n; }
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2);
  const col = colored ? new Float32Array(vc * 3) : undefined;
  const idx = vc > 65535 ? new Uint32Array(ic) : new Uint16Array(ic);
  let v = 0, i = 0;
  for (const g of list) {
    const p = g.getAttribute("position"), n = g.getAttribute("normal"), t = g.getAttribute("uv"), c = g.getAttribute("color");
    pos.set(p.array as ArrayLike<number>, v * 3);
    if (n) nor.set(n.array as ArrayLike<number>, v * 3);
    if (t) uv.set(t.array as ArrayLike<number>, v * 2);
    if (col && c) col.set(c.array as ArrayLike<number>, v * 3);
    if (g.index) for (let j = 0; j < g.index.count; j++) idx[i++] = g.index.getX(j) + v;
    else for (let j = 0; j < p.count; j++) idx[i++] = v + j;
    v += p.count;
  }
  const out = new T.BufferGeometry();
  out.setAttribute("position", new T.BufferAttribute(pos, 3));
  out.setAttribute("normal", new T.BufferAttribute(nor, 3));
  out.setAttribute("uv", new T.BufferAttribute(uv, 2));
  if (col) out.setAttribute("color", new T.BufferAttribute(col, 3));
  out.setIndex(new T.BufferAttribute(idx, 1));
  return out;
}

// ---- Cables: rounded corners and smooth sweeps instead of straight segments ----
export function fillet(poly: T.Vector3[], radius: number, steps = 8) {
  const out = [poly[0].clone()];
  for (let i = 1; i < poly.length - 1; i++) {
    const p = poly[i], d1 = poly[i - 1].clone().sub(p), d2 = poly[i + 1].clone().sub(p);
    const l1 = d1.length(), l2 = d2.length();
    d1.normalize(); d2.normalize();
    const cut = Math.min(radius, l1 * .49, l2 * .49);
    const s = p.clone().addScaledVector(d1, cut), e = p.clone().addScaledVector(d2, cut);
    for (let j = 0; j <= steps; j++) {
      const t = j / steps;
      out.push(s.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p, 2 * (1 - t) * t).addScaledVector(e, t * t));
    }
  }
  out.push(poly[poly.length - 1].clone());
  return out;
}
const sweepT = new T.Vector3(), sweepN = new T.Vector3(), sweepB = new T.Vector3();
// Writes ring vertices for a tube along `pts` using parallel-transport frames.
export function sweep(pts: T.Vector3[], radius: number, radial: number, pos: Float32Array, nor: Float32Array) {
  const ring = radial + 1;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    sweepT.subVectors(b, a).normalize();
    if (i === 0) {
      sweepN.crossVectors(sweepT, unit);
      if (sweepN.lengthSq() < .01) sweepN.crossVectors(sweepT, new T.Vector3(1, 0, 0));
    } else sweepN.addScaledVector(sweepT, -sweepN.dot(sweepT));
    sweepN.normalize();
    sweepB.crossVectors(sweepT, sweepN);
    for (let j = 0; j < ring; j++) {
      const th = j / radial * Math.PI * 2, c = Math.cos(th), s = Math.sin(th);
      const nx = sweepN.x * c + sweepB.x * s, ny = sweepN.y * c + sweepB.y * s, nz = sweepN.z * c + sweepB.z * s;
      const o = (i * ring + j) * 3;
      pos[o] = pts[i].x + nx * radius; pos[o + 1] = pts[i].y + ny * radius; pos[o + 2] = pts[i].z + nz * radius;
      nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
    }
  }
}
export function tubeIndex(rings: number, radial: number) {
  const ring = radial + 1, idx: number[] = [];
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < radial; j++) {
    const a = i * ring + j, b = a + ring;
    idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  return idx;
}
export function tubeGeo(pts: T.Vector3[], radius: number, radial: number) {
  const ring = radial + 1, pos = new Float32Array(pts.length * ring * 3), nor = new Float32Array(pts.length * ring * 3);
  sweep(pts, radius, radial, pos, nor);
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.BufferAttribute(pos, 3));
  g.setAttribute("normal", new T.BufferAttribute(nor, 3));
  // Only the static textured gallery needs these UVs. Studio leads
  // rebuild frequently and deliberately retain their previous compact
  // normals/positions-only geometry.
  g.userData.galleryTubeRadius=radius;g.userData.galleryTubeRadial=radial;
  g.setIndex(tubeIndex(pts.length, radial));
  return g;
}

// ---- Baked static architecture. Colours carry tint and a directional lamp bake; no live lights. ----
export class Shell {
  readonly bins = new Map<T.Material, T.BufferGeometry[]>();
  readonly lamps: T.Vector3[] = [];
  readonly mats: T.MeshBasicMaterial[] = [];
  material(map?: T.Texture) {
    const m = new T.MeshBasicMaterial({ map: map ?? null, vertexColors: true, side: T.DoubleSide });
    this.mats.push(m);
    return m;
  }
  add(g: T.BufferGeometry, mat: T.Material, tint: number, m: T.Matrix4) {
    const c = g.clone();
    let tubeRepeat:number|undefined;
    const radial=g.userData.galleryTubeRadial,radius=g.userData.galleryTubeRadius;
    if(typeof radial==="number"&&typeof radius==="number"&&(mat as T.MeshBasicMaterial).map){
      // The centre of each swept ring is its averaged distinct vertices.
      // Reuse positions already generated by sweep: no per-vertex memory
      // added to the dynamic studio cable paths or untextured jackets.
      const p=c.getAttribute("position"),ring=radial+1,points:T.Vector3[]=[];
      for(let base=0;base<p.count;base+=ring){
        let x=0,y=0,z=0;for(let i=0;i<radial;i++){x+=p.getX(base+i);y+=p.getY(base+i);z+=p.getZ(base+i);}
        points.push(new T.Vector3(x/radial,y/radial,z/radial));
      }
      const coords=galleryTubeUV(points,radius,radial);
      c.setAttribute("uv",new T.BufferAttribute(coords.uv,2));tubeRepeat=coords.repeat;
    }
    // Fit the baked strip highlight across the short axis of each face.
    if(mat.userData.brushed){
      const uv=c.getAttribute("uv");
      if(g instanceof T.BoxGeometry){
        for(let f=0;f<24;f+=4){
          const w=uv.getX(f+1), h=uv.getY(f);
          for(let j=f;j<f+4;j++){
            const u=uv.getX(j), v=uv.getY(j);
            uv.setXY(j,w<h?u/w:v/h,w<h?v:u);
          }
        }
      }else if(tubeRepeat!==undefined){
        // This texture is one strip around the short axis; actual stored
        // path length already supplies the repeating long axis.
        for(let i=0;i<uv.count;i++)uv.setX(i,galleryStripAround(uv.getX(i)/tubeRepeat));
      }
    }
    if(g instanceof T.CylinderGeometry){
      const uv=c.getAttribute("uv"),index=g.index!,seen=new Uint8Array(uv.count),e=m.elements;
      const axial=Math.hypot(e[4],e[5],e[6]),radialX=Math.hypot(e[0],e[1],e[2]),radialZ=Math.hypot(e[8],e[9],e[10]);
      for(const group of g.groups)for(let i=group.start;i<group.start+group.count;i++){
        const v=index.getX(i);if(seen[v])continue;seen[v]=1;
        const torso=group.materialIndex===0,r=group.materialIndex===1?g.parameters.radiusTop:g.parameters.radiusBottom;
        if(mat.userData.brushed){
          const width=(torso?Math.PI*(g.parameters.radiusTop+g.parameters.radiusBottom):2*r)/GALLERY_METRES_PER_TILE;
          if(width>0)uv.setX(v,torso?galleryStripAround(uv.getX(v)/width):uv.getX(v)/width);
        }else if(torso&&(mat as T.MeshBasicMaterial).map?.wrapS===T.RepeatWrapping){
          const width=Math.PI*(g.parameters.radiusTop+g.parameters.radiusBottom);
          if(width>0)uv.setX(v,uv.getX(v)*GALLERY_METRES_PER_TILE/width*galleryPeriodicRepeats(width*(radialX+radialZ)/2));
        }else uv.setX(v,uv.getX(v)*(torso?(radialX+radialZ)/2:radialX));
        uv.setY(v,torso?galleryRodV(uv.getY(v),axial):uv.getY(v)*radialZ);
      }
    }
    c.applyMatrix4(m);
    const n = c.getAttribute("position").count, col = new Float32Array(n * 3), t = new T.Color(tint);
    for (let i = 0; i < n; i++) { col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b; }
    c.setAttribute("color", new T.BufferAttribute(col, 3));
    let list = this.bins.get(mat);
    if (!list) this.bins.set(mat, list = []);
    list.push(c);
  }
  box(mat: T.Material, tint: number, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) {
    this.add(boxGeo(w, h, d), mat, tint, at(x, y, z, rx, ry, rz));
  }
  rod(mat: T.Material, tint: number, a: T.Vector3, b: T.Vector3, r: number, seg = 8) {
    this.add(cylGeo(r, r, 1, seg), mat, tint, between(a, b));
  }
  // Cylinder with its axis along x, y or z.
  pin(mat: T.Material, tint: number, x: number, y: number, z: number, axis: "x" | "y" | "z", r: number, len: number, seg = 8) {
    this.add(cylGeo(r, r, len, seg), mat, tint, at(x, y, z, axis === "z" ? Math.PI / 2 : 0, 0, axis === "x" ? Math.PI / 2 : 0));
  }
  // Horizontal slab, subdivided so the lamp bake gives a gradient.
  floor(mat: T.Material, tint: number, x1: number, x2: number, z1: number, z2: number, y: number, up: boolean, cell = 1.2, tile = 1.4) {
    const w = x2 - x1, d = z2 - z1;
    if (w <= 0 || d <= 0) return;
    const g = new T.PlaneGeometry(w, d, Math.max(1, Math.round(w / cell)), Math.max(1, Math.round(d / cell)));
    this.scaleUV(g, w, d, tile);
    this.add(g, mat, tint, at((x1 + x2) / 2, y, (z1 + z2) / 2, up ? -Math.PI / 2 : Math.PI / 2));
  }
  // Vertical panel on a plane of constant x or z facing +1 or -1 along that axis.
  wall(mat: T.Material, tint: number, axis: "x" | "z", coord: number, a1: number, a2: number, y1: number, y2: number, facing: 1 | -1, cell = 1.5, tile = 1.6) {
    const w = a2 - a1, h = y2 - y1;
    const g = new T.PlaneGeometry(w, h, Math.max(1, Math.round(w / cell)), Math.max(1, Math.round(h / cell)));
    this.scaleUV(g, w, h, tile);
    const yaw = axis === "z" ? (facing > 0 ? 0 : Math.PI) : facing > 0 ? Math.PI / 2 : -Math.PI / 2;
    this.add(g, mat, tint, at(axis === "z" ? (a1 + a2) / 2 : coord, (y1 + y2) / 2, axis === "z" ? coord : (a1 + a2) / 2, 0, yaw));
  }
  private scaleUV(g: T.BufferGeometry, w: number, h: number, tile: number) {
    const uv = g.getAttribute("uv") as T.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * h / tile);
  }
  lamp(x: number, y: number, z: number) { this.lamps.push(new T.Vector3(x, y, z)); }
  vertexCount() {
    let n=0;
    for(const mat of this.mats) for(const g of this.bins.get(mat) ?? []) n+=g.getAttribute("position").count;
    return n;
  }
  flush(parent: T.Object3D, bake?: Uint8Array) {
    let index=0;
    for (const [mat, list] of this.bins) {
      // Consume the bake in authored order before grouping nearby surfaces for culling.
      const cells = new Map<number, T.BufferGeometry[]>();
      const lit = this.mats.includes(mat as T.MeshBasicMaterial);
      for (const g of list) {
        const p = g.getAttribute("position");
        const key = list.length < 80 ? 0 :
          (p.getX(0) < -15 ? 1 : 0) + (p.getZ(0) < 4 ? 2 : 0) + (p.getY(0) > 11.9 ? 4 : 0);
        let cell = cells.get(key);
        if (!cell) cells.set(key, cell = []);
        cell.push(g);
        if (!lit) continue;
        const col=g.getAttribute("color"), normal=g.getAttribute("normal");
        for(let i=0;i<col.count;i++){
          // Older files have no gallery trailer. Use a simple fixed studio key until rebaked.
          const value=bake ? bake[index++]/170 : .55+.29*normal.getY(i)+.12*normal.getZ(i);
          col.setXYZ(i,col.getX(i)*value,col.getY(i)*value,col.getZ(i)*value);
        }
      }
      for (const cell of cells.values()) {
        const mesh = new T.Mesh(merge(cell), mat);
        mesh.matrixAutoUpdate = false;
        parent.add(mesh);
      }
      for (const c of list) c.dispose();
    }
    this.bins.clear();
  }
}
