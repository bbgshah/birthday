import * as THREE from "three";
import { generateLeatherMaps,leatherMapSize } from "./leather-detail.ts";
import { finishMapSizes, generateWoodMaps, generateLinenMaps,powderCoatSize,generatePowderCoatMaps } from "./surface-detail.ts";
import { isMobileScreen } from "../../video-render";

// Small procedural textures drawn on canvases: no image assets, each generated once and shared.
export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  draw(cv.getContext("2d")!, w, h);
  const t = new THREE.CanvasTexture(cv);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
export function rng(seed: number) {
  return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function repeat(t: THREE.Texture, x: number, y: number) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(x, y);
  return t;
}

let woven:THREE.Texture|undefined;
export function fabricTexture() {
  return woven??=repeat(paint(128, 128, (c, w, h) => {
    c.fillStyle = "#777"; c.fillRect(0, 0, w, h);
    c.strokeStyle = "rgba(255,255,255,.24)"; c.lineWidth = 1;
    for (let i = -h; i < w; i += 4) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + h, h); c.stroke(); }
    c.strokeStyle = "rgba(0,0,0,.22)";
    for (let i = 0; i < w + h; i += 4) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i - h, h); c.stroke(); }
  }, false), 7, 7);
}

// Shared allocations: the estate, cinema and props use the same wood pair.
function mappedFinish(size:number, data:ReturnType<typeof generateWoodMaps>) {
  const texture=(pixels:Uint8ClampedArray,srgb:boolean)=>repeat(paint(size,size,(c,w,h)=>{
    const image=c.createImageData(w,h);
    image.data.set(pixels);
    c.putImageData(image,0,0);
  },srgb),1,1);
  return {color:texture(data.pixels,true),linear:texture(data.linear,false)};
}
let wood:ReturnType<typeof mappedFinish>|undefined,linen:ReturnType<typeof mappedFinish>|undefined,leather:ReturnType<typeof mappedFinish>|undefined,powder:ReturnType<typeof mappedFinish>|undefined;
export function woodSurface() {
  if(!wood){
    const size=finishMapSizes(isMobileScreen(navigator)).wood;
    wood=mappedFinish(size,generateWoodMaps(size));
  }
  return wood;
}
export function woodTexture() { return woodSurface().color; }
export function leatherSurface(){
  if(!leather){
    const size=leatherMapSize(isMobileScreen(navigator));
    leather=mappedFinish(size,generateLeatherMaps(size));
    leather.color.name="Leather grain reflectance";leather.linear.name="Leather grain microrelief";
    for(const map of [leather.color,leather.linear])map.repeat.set(5,5);
  }
  return leather;
}
export function linenSurface() {
  if(!linen){
    const size=finishMapSizes(isMobileScreen(navigator)).linen;
    linen=mappedFinish(size,generateLinenMaps(size));
    for(const map of [linen.color,linen.linear])map.repeat.set(3,3);
  }
  return linen;
}

export function powderCoatSurface(){
  if(!powder){
    const size=powderCoatSize(isMobileScreen(navigator));
    powder=mappedFinish(size,generatePowderCoatMaps(size));
    powder.color.name="Powder-coated chassis reflectance";
    powder.linear.name="Powder coat microrelief and roughness";
  }
  return powder;
}

export function harpTexture() {
  const r = rng(2);
  return repeat(paint(256, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#b98b3e"); g.addColorStop(.5, "#d8b25a"); g.addColorStop(1, "#8f6a2c");
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(60,40,10,.5)"; for (let i = 0; i < 4; i++) c.fillRect(0, 20 + i * 62, w, 8);
    for (let y = 2; y < h; y += 3) { c.fillStyle = r() > .3 ? "rgba(235,235,225,.75)" : "rgba(120,100,70,.7)"; c.fillRect(0, y, w, 1); }
  }), 1, 1);
}
