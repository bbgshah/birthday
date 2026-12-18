import { housePower, type Circuit } from "./power";
import { bakedReflection } from "./baked-reflections";
import { silverSteel } from "../auditorium/silver";
import * as THREE from "three";
import { Batch, boxG, cylG, rboxG, type V3 } from "../auditorium/prop";
import { paint, rng, woodTexture } from "../auditorium/tex";
import type { Bounds, Point } from "./layout";

export type Interact = (size: V3, point: Point, label: string, range: number, available: (p: Point) => boolean, action: () => void) => void;
export type Seating = { k: string; n: string; x: number; y: number; z: number; yaw: number; pitch: number; out: { x: number; z: number; yaw: number } };

export function finishes() {
  const stone = paint(1024, 1024, (c, w, h) => {
    c.fillStyle = "#f2e8d8"; c.fillRect(0, 0, w, h);
    const random = rng(158);
    for (let i = 0; i < 30; i++) {
      const y = random() * h, phase = random() * Math.PI * 2;
      c.strokeStyle = i % 4 ? "rgba(96,86,81,.11)" : "rgba(160,130,97,.12)";
      c.lineWidth = .38 + random() * 1.65;
      c.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const yy = y + x * .26 + Math.sin(x * .011 + phase) * 24 + Math.sin(x * .042 + phase) * (4 + i % 6);
        if (x === 0) c.moveTo(x, yy); else c.lineTo(x, yy);
      }
      c.save();
      c.shadowBlur = 9; c.shadowColor = "rgba(120,98,79,.45)";
      c.stroke();
      c.restore();
    }
    for (let i = 0; i < 36500; i++) {
      c.fillStyle = i % 2 ? "rgba(71,61,52,.045)" : "rgba(255,255,244,.26)";
      c.fillRect(random() * w, random() * h, 1 + random() * 1.6, 1);
    }
    c.fillStyle = "rgba(94,78,66,.12)";
    c.fillRect(0, 0, w, 1);
    c.fillRect(0, 0, 1, h);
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
    // Keep some baked diffuse light on the polished finish where the reflection is dark.
    polishedSteel: material(0xdfe4ee, .19, .82),
    // Milky satin silver for door joints and handles.
    hardware: new THREE.MeshPhysicalMaterial({ color: 0xe6e7e8, roughness: .26, metalness: .72, clearcoat: 1, clearcoatRoughness: .12 }),
    linen: Object.assign(new THREE.MeshPhysicalMaterial({ color: 0xfff1dc, map: fabric, roughness: .88 }), { userData: { fabric: 1 } }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xb4d5d2, metalness: .12, roughness: .15, clearcoat: .7, transparent: true, opacity: .21, depthWrite: false, side: THREE.DoubleSide }),
    visionGlass: new THREE.MeshPhysicalMaterial({
      color: 0x94a8bc, roughness: .16, metalness: .23, clearcoat: .8, clearcoatRoughness: .1,
      transparent: true, opacity: .53, depthWrite: true, forceSinglePass: true, side: THREE.DoubleSide,
      userData: { glazing: true },
    }),
    privacyGlass: new THREE.MeshPhysicalMaterial({
      color: 0xa1a7aa, roughness: .46, metalness: .11, clearcoat: .42, clearcoatRoughness: .25,
      transparent: true, opacity: .91, depthWrite: true, forceSinglePass: true, side: THREE.DoubleSide,
      userData: { glazing: true },
    }),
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
  // Fine relief catches low-angle light without displacing the collision mesh.
  const lime = grain(78, (x,y) => 136 + Math.sin(.55*x + Math.sin(y*.36))*4);
  lime.wrapS = lime.wrapT = THREE.RepeatWrapping;
  lime.repeat.set(9,6);
  for (const surface of [palette.plaster,palette.limestone,palette.trim]) {
    surface.bumpMap = lime;
    surface.bumpScale = .014;
  }
  palette.walnut.bumpMap = palette.walnut.roughnessMap;
  palette.walnut.bumpScale = .012;
  palette.linen.bumpMap = palette.linen.roughnessMap;
  palette.linen.bumpScale = .019;
  palette.linen.sheen = .46;
  palette.linen.sheenColor.setHex(0xd2bda1);
  palette.linen.sheenRoughness = .86;
  palette.polishedSteel.roughnessMap = palette.steel.roughnessMap;
  palette.polishedSteel.roughness = .31;
  palette.hardware.roughnessMap = palette.steel.roughnessMap;
  palette.marble.clearcoat = .35;
  palette.marble.clearcoatRoughness = .2;
  const reflection = bakedReflection("estate");
  const glazing = [palette.glass, palette.visionGlass, palette.privacyGlass];
  for (const surface of [palette.marble, palette.stone, palette.walnut, palette.brass, palette.steel, palette.polishedSteel, palette.iron, palette.hardware,
    palette.plaster, palette.limestone, palette.trim, ...glazing]) {
    surface.envMap = reflection;
    surface.envMapIntensity = glazing.some(glass => glass === surface) ? 1.25 : surface.metalness >= .5 ? 1.05 : .61;
    surface.userData.estateReflection = glazing.some(glass => glass === surface) ? "glass" :
      surface === palette.marble || surface === palette.stone ? "floor" :
      surface === palette.plaster || surface === palette.limestone || surface === palette.trim ? "wall" : "finish";
  }
  return palette;
}

export function circuitGlow(source: THREE.MeshBasicMaterial, circuit: Circuit) {
  const material = source.clone();
  housePower.listen(() => {
    material.color.copy(source.color).multiplyScalar(housePower.on(circuit) ? 1 : .025);
  });
  return material;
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
