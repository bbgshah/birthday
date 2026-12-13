import { silverSteel } from "../auditorium/silver";
import * as THREE from "three";
import { Batch, boxG, cylG, rboxG, type V3 } from "../auditorium/prop";
import { paint, rng, woodTexture } from "../auditorium/tex";
import type { Bounds, Point } from "./layout";

export type Interact = (size: V3, point: Point, label: string, range: number, available: (p: Point) => boolean, action: () => void) => void;
export type Seating = { k: string; n: string; x: number; y: number; z: number; yaw: number; pitch: number; out: { x: number; z: number; yaw: number } };

export function finishes() {
  const stone = paint(512, 512, (c, w, h) => {
    c.fillStyle = "#f2e8d8"; c.fillRect(0, 0, w, h);
    const random = rng(158);
    for (let i = 0; i < 100; i++) {
      const y = random() * h, phase = random() * Math.PI * 2;
      c.strokeStyle = i % 4 ? "rgba(109,101,95,.08)" : "rgba(171,133,78,.17)";
      c.lineWidth = 1 + random() * 4;
      c.beginPath();
      for (let x = 0; x <= w; x += 4) {
        const yy = y + x * .22 + Math.sin(x * .013 + phase) * 26 + Math.sin(x * .039 + phase) * 9;
        if (x === 0) c.moveTo(x, yy); else c.lineTo(x, yy);
      }
      c.stroke();
    }
  });
  const tile = stone.clone();
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping;
  tile.repeat.set(8, 8);
  tile.needsUpdate = true;
  const fabric = paint(128, 128, (c, w, h) => {
    c.fillStyle = "#ddd4c7"; c.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 3) { c.fillStyle = "rgba(71,61,52,.16)"; c.fillRect(x, 0, 1, h); }
    for (let y = 0; y < h; y += 3) { c.fillStyle = "rgba(255,255,255,.4)"; c.fillRect(0, y, w, 1); }
  });
  const wood = woodTexture();
  const material = (color: number, roughness = .72, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const palette = {
    plaster: material(0xe6dacc), limestone: material(0xd4a17d), trim: material(0xfff3dc),
    marble: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: tile, roughness: .24, clearcoat: .55, clearcoatRoughness: .25 }),
    stone: new THREE.MeshStandardMaterial({ color: 0xfffbf0, map: stone, roughness: .4 }),
    walnut: new THREE.MeshPhysicalMaterial({ color: 0x80543a, map: wood, roughness: .44, clearcoat: .33 }),
    brass: material(0xcb9a59, .29, .72), iron: material(0x232529, .34, .52), steel: silverSteel(),
    linen: Object.assign(new THREE.MeshPhysicalMaterial({ color: 0xfff1dc, map: fabric, roughness: .88 }), { userData: { fabric: 1 } }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xb4d5d2, metalness: .12, roughness: .15, clearcoat: .7, transparent: true, opacity: .21, depthWrite: false, side: THREE.DoubleSide }),
    glow: new THREE.MeshBasicMaterial({ color: 0xe7b982 }),
  };
  // Linear-data maps give the finish highlights texture without additional lights.
  const grain = (seed: number, pattern: (x: number, y: number) => number) => {
    const sample = rng(seed);
    return paint(128, 128, (c, w, h) => {
      const pixels = c.createImageData(w, h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (x + y * w) * 4;
        const v = pattern(x, y) + 16 * sample();
        pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v;
        pixels.data[i + 3] = 255;
      }
      c.putImageData(pixels, 0, 0);
    }, false);
  };
  const mineral = grain(21, (x, y) => 188 + 29 * Math.sin(.09 * x + .26 * y + Math.sin(.09 * y)));
  mineral.wrapS = mineral.wrapT = THREE.RepeatWrapping;
  mineral.repeat.copy(tile.repeat);
  palette.marble.roughnessMap = mineral;
  palette.walnut.roughnessMap = grain(22, (x, y) => 196 + 38 * Math.sin(.65 * x + .25 * Math.sin(y * .18)));
  palette.linen.roughnessMap = grain(23, (x, y) => 212 + 20 * ((x % 3 === 0 || y % 3 === 0) ? 1 : 0));
  palette.steel.roughnessMap = grain(24, (_x, y) => 177 + 57 * ((y % 5) / 5));
  const outlook = Array.from({ length: 6 }, (_, side) => {
    return paint(128, 128, (c, w, h) => {
      const sky = c.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, side === 3 ? "#636049" : "#7a9cbf");
      sky.addColorStop(.38, "#ccd9df");
      sky.addColorStop(.54, "#e1c8a6");
      sky.addColorStop(.58, "#4e6350");
      sky.addColorStop(1, "#383d2b");
      c.fillStyle = sky;
      c.fillRect(0, 0, w, h);
      if (side === 0 || side === 4) {
        const sunlight = c.createRadialGradient(w * .62, h * .32, 0, w * .62, h * .32, w * .3);
        sunlight.addColorStop(0, "rgba(255,246,216,.95)");
        sunlight.addColorStop(1, "rgba(255,246,216,0)");
        c.fillStyle = sunlight;
        c.fillRect(0, 0, w, h);
      }
    }).image;
  });
  const reflection = new THREE.CubeTexture(outlook);
  reflection.colorSpace = THREE.SRGBColorSpace;
  reflection.needsUpdate = true;
  for (const surface of [palette.marble, palette.stone, palette.walnut, palette.brass, palette.steel, palette.glass, palette.plaster, palette.limestone, palette.trim]) {
    surface.envMap = reflection;
    surface.envMapIntensity = surface === palette.glass ? .72 : .38;
    surface.userData.estateReflection = surface === palette.glass ? "glass" :
      surface === palette.marble || surface === palette.stone ? "floor" :
      surface === palette.plaster || surface === palette.limestone || surface === palette.trim ? "wall" : "finish";
  }
  return palette;
}

export type Finish = ReturnType<typeof finishes>;
export type Block = Bounds & { bottom: number; top: number; open?: () => boolean };
export function buildKit(batch: Batch, materials: Finish, blocks: Block[]) {
  return {
    batch, materials,
    block(x: number, z: number, w: number, d: number, bottom: number, top: number, open?: () => boolean) {
      blocks.push({ x1: x - w / 2, x2: x + w / 2, z1: z - d / 2, z2: z + d / 2, bottom, top, open });
    },
    box(w: number, h: number, d: number, p: V3, m: THREE.Material, radius = 0) {
      batch.add(radius ? rboxG(w, h, d, radius) : boxG(w, h, d), m, p);
    },
    column(x: number, z: number, base: number, h: number, radius = .25) {
      batch.add(cylG(radius * .9, radius, h - .33, 24), materials.limestone, [x, base + h / 2, z]);
      for (const y of [base + .13, base + h - .13]) {
        batch.add(rboxG(radius * 2.9, .16, radius * 2.9, .025), materials.trim, [x, y, z]);
        batch.add(cylG(radius * 1.23, radius * 1.28, .09, 24), materials.stone, [x, y + .14, z]);
      }
      for (let i = 0; i < 18; i++) {
        const a = i * Math.PI * 2 / 18;
        batch.rod([x + Math.cos(a) * radius * .99, base + .3, z + Math.sin(a) * radius * .99],
          [x + Math.cos(a) * radius * .89, base + h - .3, z + Math.sin(a) * radius * .89], radius * .045, materials.trim);
      }
    },
  };
}
export type Kit = ReturnType<typeof buildKit>;
