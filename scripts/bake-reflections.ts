import * as THREE from "three";
import { createHouse } from "../src/house";
import { AUDITORIUM, DECK_Y, TIER_Y, CONTROL_ROOMS } from "../src/rooms/auditorium/layout";
import { cinemaWorld } from "../src/rooms/mansion/basement";

const SIZE = 112;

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
  const ambient = new THREE.HemisphereLight(0xd5dce9, 0xa08975, 1.78);
  const key = new THREE.DirectionalLight(0xffe9d7, 1.04);
  key.position.set(6, 11, 7);
  scene.add(ambient, key);
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE, false);
  const atlas = document.createElement("canvas");
  atlas.width = SIZE * 6;
  atlas.height = SIZE * 3;
  const pixels = atlas.getContext("2d")!;
  const buffer = new Uint8Array(SIZE * SIZE * 3);
  const face = pixels.createImageData(SIZE, SIZE);
  // Use Three's cube face orientation with a 2D readback target for each face.
  const orientation = new THREE.WebGLCubeRenderTarget(1);
  const camera = new THREE.CubeCamera(.15, 88, orientation);
  camera.coordinateSystem = THREE.WebGLCoordinateSystem;
  camera.updateCoordinateSystem();
  const hall = cinemaWorld({ x: AUDITORIUM.x + 2, y: DECK_Y + 1.6, z: AUDITORIUM.z });
  const room = CONTROL_ROOMS[0];
  const studio = cinemaWorld({ x: (room.x1 + room.x2)/2, y: TIER_Y + 1.55, z: (room.z1 + room.z2)/2 });
  const views = [[18, 3.05, 4.6], [hall.x, hall.y, hall.z], [studio.x, studio.y, studio.z]];
  for (const [row, position] of views.entries()) {
    house.estate.visible = row === 0;
    house.liftShaft.visible = row === 0;
    house.cinema.visible = row !== 0;
    if (row === 1) {
      scene.background.setHex(0x262531);
      ambient.color.setHex(0xffdfbd);
      ambient.intensity = 1.15;
      key.intensity = .55;
    }
    if (row === 2) {
      ambient.color.setHex(0xffe1c3);
      ambient.intensity = 1.08;
      key.intensity = .2;
      for (const light of lights) light.visible = light.userData.bakeLayer === "studioCeiling" || light.userData.bakeLayer === "studioStrip";
    }
    camera.position.fromArray(position);
    camera.updateMatrixWorld(true);
    for (let side = 0; side < 6; side++) {
      renderer.render(scene, camera.children[side] as THREE.PerspectiveCamera);
      pixels.drawImage(renderer.domElement, side * SIZE, row * SIZE);
      const face = pixels.getImageData(side * SIZE, row * SIZE, SIZE, SIZE);
      if (!face.data.some((v, i) => i % 4 !== 3 && v > 0)) {
        throw new Error(`Reflection capture ${row}, face ${side} is empty`);
      }
    }
  }
  orientation.dispose();
  renderer.dispose();
  return atlas.toDataURL("image/png").split(",")[1];
}
