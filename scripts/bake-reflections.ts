import * as THREE from "three";
import { createHouse } from "../src/house";
import { AUDITORIUM, DECK_Y, TIER_Y, CONTROL_ROOMS } from "../src/rooms/auditorium/layout";
import { cinemaWorld } from "../src/rooms/mansion/basement";
import { REFLECTION_ROOMS, DETAILED_REFLECTION_ROOMS } from "../src/rooms/mansion/reflection-probes.ts";
import { CONSERVATORY } from "../src/rooms/mansion/conservatory-layout.ts";
import { OBSERVATORY } from "../src/rooms/mansion/observatory-layout.ts";
import { WELLNESS } from "../src/rooms/mansion/wellness-layout.ts";
import { ATELIER } from "../src/rooms/mansion/atelier-layout.ts";
import { SUITES, UPPER } from "../src/rooms/mansion/layout";
import { staticCubemapCameras } from "./bake-cube-camera.ts";

const SIZE = 256, COMPACT = 128;

export function bakeReflections() {
  // The probe compiler uses raw vertex-light values. Reflection images
  // instead need the same linear-to-sRGB pipeline as runtime materials.
  const previousColorManagement=THREE.ColorManagement.enabled;
  THREE.ColorManagement.enabled=true;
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
        color: original.color, map: original.map, vertexColors: original.vertexColors, roughness: Math.max(.38, original.roughness),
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
  atlas.width = COMPACT * 6;
  atlas.height = COMPACT * REFLECTION_ROOMS.length;
  const pixels = atlas.getContext("2d")!;
  const high: Record<string,string> = {};
  // Outdoor gradient reflected by garden glazing and water. The indoor
  // captures retain their neutral studio illumination.
  const skyGeometry=new THREE.SphereGeometry(82,48,24);
  const positions=skyGeometry.getAttribute("position"), vertexColors=new Float32Array(positions.count*3);
  const horizon=new THREE.Color(0xd5dfeb), zenith=new THREE.Color(0x689dda), earth=new THREE.Color(0x9aab9a);
  const sunDirection=new THREE.Vector3(.55,.66,.52).normalize(), direction=new THREE.Vector3(), color=new THREE.Color();
  for(let i=0;i<positions.count;i++){
    direction.fromBufferAttribute(positions,i).normalize();
    color.copy(horizon).lerp(direction.y>0?zenith:earth,THREE.MathUtils.smoothstep(Math.abs(direction.y),0,.9));
    const glare=Math.max(0,direction.dot(sunDirection))**28*.24;
    color.r+=glare;color.g+=glare*.87;color.b+=glare*.62;
    vertexColors.set([color.r,color.g,color.b],i*3);
  }
  skyGeometry.setAttribute("color",new THREE.BufferAttribute(vertexColors,3));
  const dome=new THREE.Mesh(skyGeometry,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,depthWrite:false,toneMapped:false}));
  dome.position.set(18,1.65,35);
  dome.renderOrder=-100;
  dome.visible=false;
  scene.add(dome);
  // These PNGs are static CubeTexture images, not cube render targets.
  const camera = staticCubemapCameras(.15,88);
  const hall = cinemaWorld({ x: AUDITORIUM.x + 2, y: DECK_Y + 1.6, z: AUDITORIUM.z });
  const room = CONTROL_ROOMS[0];
  const studio = cinemaWorld({ x: (room.x1 + room.x2)/2, y: TIER_Y + 1.55, z: (room.z1 + room.z2)/2 });
  const views = [[18, 1.65, 2.1], [18, 5.85, 2.1], [hall.x, hall.y, hall.z], [studio.x, studio.y, studio.z], [18,1.65,35], [CONSERVATORY.x,1.65,CONSERVATORY.z],[WELLNESS.x,1.65,WELLNESS.z],[ATELIER.x,1.65,ATELIER.z]];
  // Additional desktop captures use open circulation areas near the
  // centre of each suite and the two ground-floor living wings.
  views.push(...SUITES.map(suite => [(suite.x1 + suite.x2)/2, UPPER+1.65, (suite.z1+suite.z2)/2]),[8.2,1.65,9],[27.8,1.65,9],[OBSERVATORY.x,1.65,OBSERVATORY.z]);
  const names=[...REFLECTION_ROOMS,...DETAILED_REFLECTION_ROOMS];
  for (const [row, position] of views.entries()) {
    const detail=row>=REFLECTION_ROOMS.length;
    const outdoorDetail=names[row]==="observatory";
    const exterior=row>=4&&!detail||outdoorDetail;
    house.estate.visible = row < 2 || exterior || detail;
    house.liftShaft.visible = row < 2 || exterior || detail;
    house.cinema.visible = row >= 2 && !exterior && !detail;
    dome.visible=exterior;
    if(exterior)dome.position.fromArray(position);
    if (row === 2) {
      scene.background.setHex(0x262531);
      ambient.color.setHex(0xffdfbd);
      ambient.intensity = 1.15;
      key.intensity = .55;
    }
    if (row === 3) {
      ambient.color.setHex(0xffe1c3);
      ambient.intensity = 1.08;
      key.intensity = .2;
      for (const light of lights) light.visible = light.userData.bakeLayer === "studioCeiling" || light.userData.bakeLayer === "studioStrip";
    }
    if(exterior){
      scene.background.setHex(0x9faecc);
      ambient.color.setHex(0xd5dce9);
      ambient.intensity=1.55;
      key.intensity=1.4;
      key.position.set(35,37,26);
      for(const light of lights)light.visible=row===5&&light.userData.conservatory===true||row===6&&light.userData.wellness===true||row===7&&light.userData.atelier===true||outdoorDetail&&light.userData.observatory===true;
    }
    if(detail&&!outdoorDetail){
      scene.background.setHex(0x9faecc);
      ambient.color.setHex(0xd5dce9);
      ambient.intensity=1.78;
      key.intensity=1.04;
      key.position.set(6,11,7);
      for(const light of lights) light.visible=false;
    }
    const hd=document.createElement("canvas");
    hd.width=SIZE*6;hd.height=SIZE;
    const hdPixels=hd.getContext("2d")!;
    camera.position.fromArray(position);
    camera.updateMatrixWorld(true);
    for (let side = 0; side < 6; side++) {
      renderer.render(scene, camera.children[side] as THREE.PerspectiveCamera);
      hdPixels.drawImage(renderer.domElement,side*SIZE,0);
      // Derive compact faces independently to avoid filtering across the
      // borders between unrelated cubemap faces.
      if(!detail)pixels.drawImage(renderer.domElement,0,0,SIZE,SIZE,side*COMPACT,row*COMPACT,COMPACT,COMPACT);
      const face = hdPixels.getImageData(side*SIZE,0,SIZE,SIZE);
      if (!face.data.some((v, i) => i % 4 !== 3 && v > 0)) {
        throw new Error(`Reflection capture ${row}, face ${side} is empty`);
      }
    }
    high[names[row]]=hd.toDataURL("image/png").split(",")[1];
  }
  skyGeometry.dispose();
  dome.material.dispose();
  renderer.dispose();
  THREE.ColorManagement.enabled=previousColorManagement;
  return {compact:atlas.toDataURL("image/png").split(",")[1],high};
}
