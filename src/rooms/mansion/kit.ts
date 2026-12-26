import { housePower, type Circuit } from "./power";
import { bakedReflection } from "./baked-reflections";
import { silverSteel } from "../auditorium/silver";
import * as THREE from "three";
import { Batch, boxG, cylG, rboxG, type V3 } from "../auditorium/prop";
import { paint, rng, woodSurface, linenSurface } from "../auditorium/tex";
import { generateMarbleMaps, marbleTextureSizes } from "./marble-surface.ts";
import { generateMasonryMaps, masonryMapSize, type MasonryKind } from "./masonry-surface.ts";
import { assertTextureColorSpaces, detailFinish } from "./material-finishes.ts";
import { GLAZING, type GlazingKind } from "./glazing-profile.ts";
import { isMobileScreen } from "../../video-render";
import type { Bounds, Point } from "./layout";

export type Interact = (size: V3, point: Point, label: string, range: number, available: (p: Point) => boolean, action: () => void) => void;
export type Seating = { k: string; n: string; x: number; y: number; z: number; yaw: number; pitch: number; out: { x: number; z: number; yaw: number } };

export function finishes() {
  function marbleTextures(size: number, slabs: number) {
    const maps=generateMarbleMaps(size,slabs);
    const texture=(data: Uint8ClampedArray,srgb: boolean) => paint(size,size,(c,w,h)=>{
      const image=c.createImageData(w,h);
      image.data.set(data);
      c.putImageData(image,0,0);
    },srgb);
    const color=texture(maps.pixels,true), relief=texture(maps.linear,false);
    assertTextureColorSpaces(color,relief);
    for(const map of [color,relief]){
      map.wrapS=map.wrapT=THREE.RepeatWrapping;
      map.repeat.set(8/slabs,8/slabs);
    }
    return {color,relief};
  }
  // Four distinct marble slabs in each floor tile atlas avoid the repeated
  // identical vein pattern while keeping the original slab dimensions.
  const sizes=marbleTextureSizes(isMobileScreen(navigator));
  const tiles=marbleTextures(sizes.tile,2);
  const counters=marbleTextures(sizes.stone,1);
  for(const map of [counters.color,counters.relief])map.repeat.set(1,1);
  const stone=counters.color, tile=tiles.color;
  const fabric=linenSurface(), wood=woodSurface();
  const material = (color: number, roughness = .72, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const glazingMaterial=(kind:GlazingKind)=>{
    const {grazing,...profile}=GLAZING[kind];
    return new THREE.MeshPhysicalMaterial({...profile,metalness:0,transparent:true,forceSinglePass:true,side:THREE.DoubleSide,
      userData:{glazing:kind,glazingGrazing:grazing,architecturalGlazing:true}});
  };
  const palette = {
    plaster: material(0xe6dacc), limestone: material(0xd4a17d), trim: material(0xfff3dc),
    marble: new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: tile, roughness: .24, clearcoat: .55, clearcoatRoughness: .25 }),
    stone: new THREE.MeshStandardMaterial({ color: 0xfffbf0, map: stone, roughness: .4 }),
    walnut: new THREE.MeshPhysicalMaterial({ color: 0x80543a, map: wood.color, roughness: .53, clearcoat: .48, clearcoatRoughness: .23 }),
    walnutEnd: detailFinish("endGrain"), brassRecess: detailFinish("brassRecess"), touchSteel: detailFinish("touchSteel"),
    rubber: material(0x202021,.86,0),
    brass: material(0xcb9a59, .29, .72), iron: material(0x232529, .34, .52), steel: silverSteel(),
    // Keep some baked diffuse light on the polished finish where the reflection is dark.
    polishedSteel: material(0xdfe4ee, .19, .82),
    // Milky satin silver for door joints and handles.
    hardware: new THREE.MeshPhysicalMaterial({ color: 0xe6e7e8, roughness: .26, metalness: .72, clearcoat: 1, clearcoatRoughness: .12 }),
    linen: Object.assign(new THREE.MeshPhysicalMaterial({ color: 0xfff1dc, map: fabric.color, roughness: .88 }), { userData: { fabric: 1 } }),
    glass: glazingMaterial("clear"),
    visionGlass: glazingMaterial("vision"),
    privacyGlass: glazingMaterial("privacy"),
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
  palette.marble.roughnessMap = palette.marble.bumpMap = tiles.relief;
  palette.marble.bumpScale = .002;
  palette.stone.roughnessMap = palette.stone.bumpMap = counters.relief;
  palette.stone.bumpScale = .003;
  palette.walnut.roughnessMap = wood.linear;
  palette.linen.roughnessMap = fabric.linear;
  const satinGrain = grain(24, (_x, y) => 177 + 57 * ((y % 5) / 5));
  // Color, pore depth and microfacet roughness are correlated. Shared
  // metric UVs keep a large wall and a short doorway at the same scale.
  function masonry(kind:MasonryKind){
    const size=masonryMapSize(isMobileScreen(navigator)),maps=generateMasonryMaps(size,kind);
    const texture=(data:Uint8ClampedArray,srgb:boolean)=>{
      const map=paint(size,size,(c,w,h)=>{
        const image=c.createImageData(w,h);image.data.set(data);c.putImageData(image,0,0);
      },srgb);
      map.wrapS=map.wrapT=THREE.RepeatWrapping;
      return map;
    };
    const result={color:texture(maps.pixels,true),linear:texture(maps.linear,false)};
    assertTextureColorSpaces(result.color,result.linear);return result;
  }
  for(const kind of ["plaster","limestone"] as const){
    const maps=masonry(kind),surface=palette[kind];
    surface.map=maps.color;
    surface.bumpMap=surface.roughnessMap=maps.linear;
    surface.bumpScale=kind==="limestone" ? .008 : .0035;
    surface.roughness=kind==="limestone" ? .87 : .81;
    surface.userData.masonryTile=.42;
  }
  // Painted mouldings retain their much smoother original finish.
  const lime=grain(78,(x,y)=>136+Math.sin(.55*x+Math.sin(y*.36))*4);
  lime.wrapS=lime.wrapT=THREE.RepeatWrapping;
  lime.repeat.set(9,6);
  palette.trim.bumpMap=lime;palette.trim.bumpScale=.006;
  palette.walnut.bumpMap = palette.walnut.roughnessMap;
  palette.walnut.bumpScale = .007;
  palette.linen.bumpMap = palette.linen.roughnessMap;
  palette.linen.bumpScale = .007;
  palette.linen.sheen = .46;
  palette.linen.sheenColor.setHex(0xd2bda1);
  palette.linen.sheenRoughness = .86;
  palette.polishedSteel.roughnessMap = satinGrain;
  palette.polishedSteel.roughness = .31;
  palette.hardware.roughnessMap = satinGrain;
  palette.marble.clearcoat = .35;
  palette.marble.clearcoatRoughness = .2;
  assertTextureColorSpaces(wood.color,wood.linear);assertTextureColorSpaces(fabric.color,fabric.linear);
  // Main traffic zone is honed by use; underlying atlas stays the same.
  const wornMarble=palette.marble.clone();wornMarble.roughness=.34;wornMarble.clearcoat=.18;wornMarble.clearcoatRoughness=.30;
  Object.assign(palette.touchSteel,{color:new THREE.Color(0xf8fafc)});
  palette.walnutEnd.color.setHex(0xb68f70);
  const reflection = bakedReflection("estate");
  const glazing = [palette.glass, palette.visionGlass, palette.privacyGlass];
  for (const surface of [palette.marble, wornMarble, palette.stone, palette.walnut, palette.walnutEnd, palette.brass, palette.brassRecess, palette.touchSteel, palette.steel, palette.polishedSteel, palette.iron, palette.hardware,
    palette.plaster, palette.limestone, palette.trim, ...glazing]) {
    surface.envMap = reflection;
    surface.envMapIntensity = glazing.some(glass => glass === surface) ? 1.25 : surface.metalness >= .5 ? 1.05 : .61;
    surface.userData.estateReflection = glazing.some(glass => glass === surface) ? "glass" :
      surface === palette.marble || surface === wornMarble || surface === palette.stone ? "floor" :
      surface === palette.plaster || surface === palette.limestone || surface === palette.trim ? "wall" : "finish";
  }
  return {...palette,wornMarble};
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
