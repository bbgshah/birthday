import * as THREE from "three";
import { createHouse } from "../src/house";
import { AUDITORIUM, DECK_Y } from "../src/rooms/auditorium/layout";
import { cinemaWorld } from "../src/rooms/mansion/basement";

const SIZE = 96;

export function bakeReflections() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9faecc);
  const house = createHouse({ root: scene, interact() {} });
  const materials = new Map<THREE.Material, THREE.Material>();
  const lights: THREE.Light[] = [];
  function captureMaterial(material: THREE.Material) {
    const cached = materials.get(material);
    if (cached) return cached;
    const original = material as THREE.MeshStandardMaterial;
    let copy = material;
    if (original.isMeshStandardMaterial) {
      const diffuse = new THREE.MeshStandardMaterial({
        color: original.color, map: original.map, roughness: Math.max(.38, original.roughness),
        emissive: original.emissive, emissiveIntensity: original.emissiveIntensity, side: original.side,
        transparent: original.transparent, depthWrite: original.depthWrite, opacity: original.opacity,
      });
      if ("emissiveNode" in original) {
        diffuse.emissive.setHex(0xffd7a6);
        diffuse.emissiveIntensity = 2.1;
        diffuse.emissiveMap = original.map;
      }
      copy = diffuse;
    }
    materials.set(material, copy);
    return copy;
  }
  scene.traverse(object => {
    if (object instanceof THREE.Light) lights.push(object);
    if (object instanceof THREE.Mesh) {
      const m = object.material;
      if (m.isNodeMaterial && !m.isMeshStandardMaterial) object.visible = false;
      else object.material = Array.isArray(m) ? m.map(captureMaterial) : captureMaterial(m);
    }
  });
  // Give captures stable studio/daylight exposure. The runtime's separate probe field controls diffuse power.
  for (const light of lights) light.visible = false;
  const ambient = new THREE.HemisphereLight(0xc3d5f3, 0x9f7761, 1.85);
  const key = new THREE.DirectionalLight(0xffe4ce, 1.1);
  key.position.set(6, 11, 7);
  scene.add(ambient, key);
  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setSize(SIZE, SIZE, false);
  const renderTarget = new THREE.WebGLCubeRenderTarget(SIZE, { colorSpace: THREE.SRGBColorSpace });
  const atlas = document.createElement("canvas");
  atlas.width = SIZE * 6;
  atlas.height = SIZE * 2;
  const pixels = atlas.getContext("2d")!;
  const buffer = new Uint8Array(SIZE * SIZE * 4);
  const face = pixels.createImageData(SIZE, SIZE);
  const camera = new THREE.CubeCamera(.15, 88, renderTarget);
  const hall = cinemaWorld({ x: AUDITORIUM.x + 2, y: DECK_Y + 1.6, z: AUDITORIUM.z });
  const views = [[18, 3.05, 4.6], [hall.x, hall.y, hall.z]];
  for (const [row, position] of views.entries()) {
    house.estate.visible = row === 0;
    house.liftShaft.visible = row === 0;
    house.cinema.visible = row === 1;
    if (row === 1) {
      scene.background.setHex(0x262531);
      ambient.color.setHex(0xffdfbd);
      ambient.intensity = 1.15;
      key.intensity = .55;
    }
    camera.position.fromArray(position);
    camera.update(renderer, scene);
    for (let side = 0; side < 6; side++) {
      renderer.readRenderTargetPixels(renderTarget, 0, 0, SIZE, SIZE, buffer, side);
      for (let y = 0; y < SIZE; y++) {
        face.data.set(buffer.subarray(y * SIZE * 4, (y + 1) * SIZE * 4), (SIZE - 1 - y) * SIZE * 4);
      }
      pixels.putImageData(face, side * SIZE, row * SIZE);
    }
  }
  renderTarget.dispose();
  renderer.dispose();
  return atlas.toDataURL("image/png").split(",")[1];
}
