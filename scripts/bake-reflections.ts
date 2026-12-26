import * as THREE from "three";
import { createHouse } from "../src/house";
import { REFLECTION_ROOMS, DETAILED_REFLECTION_ROOMS,reflectionFixtureForRow,type ReflectionRoom } from "../src/rooms/mansion/reflection-probes.ts";
import {REFLECTION_CAPTURE_POINTS} from "../src/rooms/mansion/reflection-capture-layout";
import { staticCubemapCameras } from "./bake-cube-camera.ts";
import {bakeSkyPixels} from "../src/rooms/mansion/baked-sky.ts";
import {liftLeafPlacement} from "../src/rooms/mansion/lift-reflection-model.ts";

const SIZE = 256, COMPACT = 128;

export function bakeReflections(selected?:readonly ReflectionRoom[]) {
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
  // Match the live two-layer cloud field in the static daytime sky. The
  // same spherical sky surrounds every estate probe, including windows
  // viewed from indoors; underground cinema captures remain unchanged.
  const skyGeometry=new THREE.SphereGeometry(82,96,48);
  const skyTexture=new THREE.DataTexture(bakeSkyPixels(),1024,512);
  skyTexture.colorSpace=THREE.SRGBColorSpace;
  skyTexture.wrapS=THREE.RepeatWrapping;
  skyTexture.magFilter=THREE.LinearFilter;
  skyTexture.minFilter=THREE.LinearMipmapLinearFilter;
  skyTexture.generateMipmaps=skyTexture.needsUpdate=true;
  const dome=new THREE.Mesh(skyGeometry,new THREE.MeshBasicMaterial({map:skyTexture,side:THREE.BackSide,depthWrite:false,toneMapped:false}));
  dome.position.set(18,1.65,35);
  dome.renderOrder=-100;
  dome.visible=false;
  scene.add(dome);
  // These PNGs are static CubeTexture images, not cube render targets.
  const camera = staticCubemapCameras(.15,88);
  const names=[...REFLECTION_ROOMS,...DETAILED_REFLECTION_ROOMS];
  if(selected&&(!selected.length||new Set(selected).size!==selected.length||selected.some(name=>!names.includes(name))))throw Error("Invalid reflection selection");
  const views=names.map(name=>REFLECTION_CAPTURE_POINTS[name]);
  for (const [row, position] of views.entries()) {
    if(selected&&!selected.includes(names[row]))continue;
    // Each capture begins with its own deterministic profile, independent
    // of which earlier rows were skipped in a selective bake.
    scene.background.setHex(0x9faecc);
    ambient.color.setHex(0xd5dce9);ambient.intensity=1.78;
    key.intensity=1.04;key.position.set(6,11,7);
    for(const light of lights)light.visible=false;
    const detail=row>=REFLECTION_ROOMS.length;
    const outdoorDetail=names[row]==="observatory"||names[row]==="koi";
    const electrical=names[row]==="electrical",liftCabin=names[row]==="lift-cabin";
    const exterior=!electrical&&!liftCabin&&(row>=4&&!detail||outdoorDetail);
    house.estate.visible = row < 2 || exterior || detail;
    house.liftShaft.visible = row < 2 || exterior || detail;
    house.cinema.visible = row >= 2 && !exterior && !detail && !liftCabin;
    dome.visible=house.estate.visible;
    if(dome.visible)dome.position.fromArray(position);
    if (row === 2) {
      scene.background.setHex(0x262531);
      ambient.color.setHex(0xffdfbd);
      ambient.intensity = 1.15;
      key.intensity = .55;
    }
    if (row === 3) {
      scene.background.setHex(0x262531);
      ambient.color.setHex(0xffe1c3);
      ambient.intensity = 1.08;
      key.intensity = .2;
      for (const light of lights) light.visible = light.userData.bakeLayer === "studioCeiling" || light.userData.bakeLayer === "studioStrip";
    }
    if(electrical){
      scene.background.setHex(0x262531);
      ambient.color.setHex(0xffe2c8);ambient.intensity=1.05;
      key.intensity=.18;
      for(const light of lights)light.visible=reflectionFixtureForRow("electrical",light.userData);
    }
    let closedCabin:THREE.Object3D|undefined,hiddenCabinGroups:Map<THREE.Object3D,boolean>|undefined;
    if(liftCabin){
      // Clone the native car at its authored zero floor, using the exact
      // native leaf hardware and closed positions. Do not mutate the
      // live lift, landing tracks or any state used by subsequent rows.
      const source=house.liftShaft.children.find(c=>c.userData.liftCabinCapture===true);
      if(!source)throw Error("Native lift cabin missing from capture");
      closedCabin=source.clone(true);
      closedCabin.position.set(0,0,0);closedCabin.visible=true;
      let closedLeaves=0,cabinLamps=0;
      closedCabin.traverse(object=>{
        const side=object.userData.liftCabinLeafSide;
        if(side===-1||side===1){
          const pose=liftLeafPlacement(side,0);
          object.position.x=pose.x;object.scale.x=pose.scaleX;object.visible=pose.visible;closedLeaves++;
        }
        if((object as THREE.Light).isLight){object.visible=object.userData.liftCabinLamp===true;if(object.visible)cabinLamps++;}
      });
      if(closedLeaves!==4||cabinLamps!==1)throw Error("Unexpected native closed cabin fixtures");
      hiddenCabinGroups=new Map(house.groups.map(group=>[group,group.visible]));
      for(const group of hiddenCabinGroups.keys())group.visible=false;
      scene.add(closedCabin);
      scene.background.setHex(0x1c1b19);
      ambient.color.setHex(0xffe2c5);ambient.intensity=.88;
      key.intensity=.16;
    }
    if(exterior){
      scene.background.setHex(0x9faecc);
      ambient.color.setHex(0xd5dce9);
      ambient.intensity=1.55;
      key.intensity=1.4;
      key.position.set(35,37,26);
      for(const light of lights)light.visible=reflectionFixtureForRow(names[row],light.userData);
    }
    if(names[row]==="music"||names[row]==="screening"||names[row]==="chef"){
      ambient.color.setHex(0xffe0bf);ambient.intensity=1.05;key.intensity=.20;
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
    closedCabin?.removeFromParent();
    if(hiddenCabinGroups)for(const [group,visible] of hiddenCabinGroups)group.visible=visible;
  }
  skyGeometry.dispose();
  skyTexture.dispose();
  dome.material.dispose();
  renderer.dispose();
  THREE.ColorManagement.enabled=previousColorManagement;
  // The combined atlas remains useful for visual inspection and bake
  // verification. Each row is also encoded independently for live lazy
  // loading; draw the exact atlas pixels without resampling a face.
  const compactRows:Record<string,string>={};
  for(const [i,name] of REFLECTION_ROOMS.entries()){
    if(selected&&!selected.includes(name))continue;
    const row=document.createElement("canvas");
    row.width=COMPACT*6;row.height=COMPACT;
    row.getContext("2d")!.drawImage(atlas,0,i*COMPACT,row.width,row.height,0,0,row.width,row.height);
    compactRows[name]=row.toDataURL("image/png").split(",")[1];
  }
  return {compact:selected?null:atlas.toDataURL("image/png").split(",")[1],compactRows,high,compactNames:[...REFLECTION_ROOMS]};
}
