import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, DirectionalLight, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Vector3 } from "three";
import { createEstateSunShadows } from "../src/rooms/mansion/sun-shadows.ts";
import { REFLECTION_ROOMS, DETAILED_REFLECTION_ROOMS, detailParent, chooseDetailedEstateProbe, chooseEstateProbe, shouldSwitchReflection } from "../src/rooms/mansion/reflection-probes.ts";
import { staticCubemapCameras } from "../scripts/bake-cube-camera.ts";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { loadGraphics, presetForDevice, wantsRoomPostFX, wantsSunShadows, wantsFineTreeDetail, displayToneProfile } from "../src/graphics-settings.ts";
import { GALLERY_FORMAT, TRACK_SAMPLES, readGalleryBake, galleryBake } from "../src/rooms/auditorium/gallery-light.ts";
import { createResolution, pixelRatio } from "../src/rooms/resolution.ts";

const ultra = { ...presetForDevice("ultra", true), drs: 1 };

test("mobile Auto respects orientation, density and the attachment budget", () => {
  const landscape = pixelRatio(ultra, true, 844, 390, 3, 1);
  assert.equal(landscape, pixelRatio(ultra, true, 390, 844, 3, 1));
  assert.ok(landscape > 2.5 && landscape <= 3);
  assert.ok(Math.floor(844 * landscape) * Math.floor(390 * landscape) <= 2_200_000);
  assert.equal(pixelRatio(ultra, true, 844, 390, 2, 1), 2);
  assert.equal(pixelRatio({ ...ultra, res: "1" }, true, 844, 390, 3, 1), 1);
  assert.equal(presetForDevice("ultra", false).res, "1.5");
});

test("Ultra protects detail under load, recovers and respects disabled scaling", () => {
  const settings = { ...ultra };
  const controller = createResolution(settings, true);
  const ratio = () => controller.ratio(844, 390, 3);
  const full = ratio();
  controller.reset(0);
  controller.reduce(200, 2);
  assert.equal(ratio(), full);
  controller.reduce(2000, 1);
  controller.reduce(2100, 2);
  assert.equal(ratio(), full * .88);
  controller.reduce(3500, 2);
  assert.equal(ratio(), full * .77);
  for (let i = 0; i < 660; i++) controller.observe(16, 10000 + i * 16, 60);
  assert.equal(ratio(), full);
  settings.drs = 0;
  controller.reduce(30000, 2);
  for (let i = 0; i < 200; i++) controller.observe(90, 31000 + i * 90, 60);
  assert.equal(ratio(), full);
});

test("old phone Ultra migrates without overriding later manual choices", t => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
    else delete globalThis.localStorage;
  });
  const saved = { ...presetForDevice("ultra", false), drs: 0 };
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true, value: { getItem: () => JSON.stringify(saved) },
  });
  assert.equal(loadGraphics(false).res, "1.5");
  assert.equal(loadGraphics(true).res, "auto");
  assert.equal(loadGraphics(true).drs, 0);
  saved.scaleVersion = 1;
  assert.equal(loadGraphics(true).res, "1.5");
});

test("Medium defaults to baked reflections and an explicit Off choice survives reload", t => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, "localStorage", descriptor);
    else delete globalThis.localStorage;
  });
  let saved = null;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: () => saved } });
  assert.equal(presetForDevice("med", true).reflections, "baked");
  assert.equal(loadGraphics(true).reflections, "baked");
  saved = JSON.stringify({ q: "med", reflections: "off" });
  assert.equal(loadGraphics(true).reflections, "off");
  saved = JSON.stringify({ q: "med", reflections: "baked" });
  assert.equal(loadGraphics(false).reflections, "baked");
});


test("the published probe volume contains populated, bounded lighting layers", () => {
  const data = gunzipSync(readFileSync(new URL("../src/assets/mansion-lighting.bin", import.meta.url)));
  const start = 4 + data.readUInt32LE(0);
  const layers = JSON.parse(data.subarray(4, start));
  assert.deepEqual(layers.map(layer => layer.layer), ["fixed", "bedroom", "studioCeiling", "studioStrip", "foyerCove", "screen", "hallPendant"]);
  const cove = layers.find(layer => layer.layer === "foyerCove");
  assert.ok(cove.colors[0] > cove.colors[1] && cove.colors[1] > cove.colors[2]);
  // Include the dark padding voxels above the highest lit ceiling sample.
  assert.ok(cove.origin[1] > -2 && cove.origin[1] + cove.size[1] * cove.step <= 11);
  const pendant = layers.find(layer => layer.layer === "hallPendant");
  assert.ok(pendant.colors[0] > pendant.colors[1] && pendant.colors[1] > pendant.colors[2]);
  let offset = start;
  for (const layer of layers) {
    assert.equal(layer.bytes, layer.size.reduce((size, axis) => size * axis, 4));
    assert.equal(data[offset + 3], 0);
    assert.ok(data.subarray(offset, offset + layer.bytes).some((value, index) => index % 4 === 3 && value > 0));
    offset += layer.bytes;
  }
  assert.equal(data.readUInt32LE(offset), GALLERY_FORMAT);
  const sizes = [data.readUInt32LE(offset + 4), data.readUInt32LE(offset + 8)];
  readGalleryBake(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), offset);
  offset += 12;
  for (const [tier, size] of sizes.entries()) {
    const vertices = size - 33 * TRACK_SAMPLES;
    assert.ok(vertices > 0);
    const bake = galleryBake(tier === 1, vertices, 33);
    assert.ok(bake?.vertices.some(value => value > 0));
    for (let rail = 0; rail < 33; rail++) {
      for (const position of [0, 0.5, 1]) {
        const light = bake.rail(rail, position);
        assert.ok(light > 0 && light <= 1.5);
      }
    }
    offset += size;
  }
  assert.equal(offset, data.length);
});

test("one loading stall preserves detail but repeated late frames reduce it", () => {
  const controller = createResolution(ultra, true);
  const ratio = () => controller.ratio(390,844,3);
  const full = ratio();
  for (const gap of [NaN, Infinity, -1, 0]) controller.observe(gap,0,60);
  for (let i=0;i<18;i++) controller.observe(i===4 ? 250 : 16.7, i*20,60);
  assert.equal(ratio(),full);
  for (let i=0;i<18;i++) controller.observe(i%5===0 ? 55 : 16.7,500+i*20,60);
  assert.ok(ratio()<full);
});

test("compact reflection atlas and desktop HD rows cover every probe", () => {
  const png = readFileSync(new URL("../src/assets/mansion-reflections.png", import.meta.url));
  const face = png.readUInt32BE(16)/6;
  assert.equal(face,128);
  assert.equal(png.readUInt32BE(20),REFLECTION_ROOMS.length*face);
  for(const room of REFLECTION_ROOMS){
    const compact=readFileSync(new URL(`../src/assets/mansion-reflections-${room}-compact.png`,import.meta.url));
    assert.equal(compact.readUInt32BE(16),face*6,room);
    assert.equal(compact.readUInt32BE(20),face,room);
  }
  for(const room of [...REFLECTION_ROOMS,...DETAILED_REFLECTION_ROOMS]){
    const hd=readFileSync(new URL(`../src/assets/mansion-reflections-${room}-hd.png`,import.meta.url));
    assert.equal(hd.readUInt32BE(16),6*256);
    assert.equal(hd.readUInt32BE(20),256);
    if(DETAILED_REFLECTION_ROOMS.includes(room)){
      const parent=readFileSync(new URL(`../src/assets/mansion-reflections-${detailParent(room)}-hd.png`,import.meta.url));
      assert.notDeepEqual(hd,parent);
    }
  }
});

test("desktop detailed reflection probes follow guest suites and hold through wing transitions",()=>{
  const core={x1:4,x2:32,z1:-10,z2:20};
  const pick=(p,base,x,z,zone,enabled=true)=>chooseDetailedEstateProbe(p,base,x,z,zone,core,enabled);
  for(const [zone,probe] of [["L2","suite-l2"],["L3","suite-l3"],["L4","suite-l4"],["L5","suite-l5"]]){
    assert.equal(pick("upper","upper",8,10,zone),probe);
    assert.equal(pick(probe,"upper",8,10,zone,false),"upper");
    assert.equal(pick(probe,"upper",18,10,"gallery"),"upper");
  }
  assert.equal(pick("estate","estate",8,9,"foyer"),"west-ground");
  assert.equal(pick("west-ground","estate",12.9,9,"foyer"),"west-ground");
  assert.equal(pick("estate","estate",12.9,9,"foyer"),"estate");
  assert.equal(pick("west-ground","estate",13.2,9,"foyer"),"estate");
  assert.equal(pick("estate","estate",27.8,9,"foyer"),"east-ground");
  assert.equal(pick("east-ground","estate",23,9,"foyer"),"east-ground");
  assert.equal(pick("east-ground","garden",30,22,"grounds"),"garden");
  assert.equal(pick("east-ground","estate",27.8,9,"foyer",false),"estate");
  assert.equal(pick("garden","garden",-3.5,-21.75,"observatory"),"observatory");
  assert.equal(pick("observatory","garden",-3.5,-21.75,"observatory",false),"garden");
});

test("estate reflection probe follows floors and holds through garden doors", () => {
  const core={x1:4,x2:32,z1:-10,z2:20};
  const pick=(p,y,x,z,zone)=>chooseEstateProbe(p,y,x,z,zone,core,4.2);
  assert.equal(pick("estate",1.6,18,20.1,"grounds"),"estate");
  assert.equal(pick("estate",1.6,18,21,"grounds"),"garden");
  assert.equal(pick("garden",1.6,18,19.9,"foyer"),"garden");
  assert.equal(pick("garden",1.6,18,19,"foyer"),"estate");
  assert.equal(pick("estate",5.8,18,10,"gallery"),"upper");
  assert.equal(pick("upper",4.1,18,10,"gallery"),"upper");
  assert.equal(pick("upper",3.8,18,10,"foyer"),"estate");
  assert.equal(pick("garden",1.6,-3.5,5.5,"conservatory"),"conservatory");
  assert.equal(pick("conservatory",1.6,1.7,5.5,"grounds"),"conservatory");
  assert.equal(pick("conservatory",1.6,3,5.5,"grounds"),"garden");
  assert.equal(pick("garden",1.6,43.5,-15,"wellness"),"wellness");
  assert.equal(pick("wellness",1.6,43.5,-9.75,"grounds"),"wellness");
  assert.equal(pick("wellness",1.6,43.5,-8,"grounds"),"garden");
});

test("old live reflection preferences and High quality use baked captures", t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  t.after(() => {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  });
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true, value: {getItem: () => JSON.stringify({q:"high", reflections:"live"})},
  });
  for (const mobile of [false,true]) {
    assert.equal(loadGraphics(mobile).reflections,"baked");
    assert.equal(presetForDevice("high",mobile).reflections,"baked");
  }
});


test("desktop high includes contact shading while protected mobile paths stay lean", () => {
  assert.equal(wantsRoomPostFX("med","baked",false,false),false);
  assert.equal(wantsRoomPostFX("high","baked",false,false),true);
  assert.equal(wantsRoomPostFX("ultra","off",false,false),true);
  assert.equal(wantsRoomPostFX("high","baked",true,false),false);
  assert.equal(wantsRoomPostFX("ultra","high",true,false),true);
  assert.equal(wantsRoomPostFX("ultra","high",true,true),false);
});


test("cached estate sunlight shadows are desktop Ultra only", () => {
  assert.equal(wantsSunShadows("ultra",false,false),true);
  assert.equal(wantsSunShadows("high",false,false),false);
  assert.equal(wantsSunShadows("ultra",true,false),false);
  assert.equal(wantsSunShadows("ultra",true,true),false);
});


test("sun shadow map caches static estate casters and refreshes only on demand", () => {
  const estate = new Group(), garden = new Group(), sun = new DirectionalLight();
  garden.name = "Garden";
  estate.add(garden);
  const solid = new MeshStandardMaterial();
  const lawn = new Mesh(new PlaneGeometry(5,5),solid);
  lawn.rotation.x = -Math.PI/2;
  const tree = new Mesh(new BoxGeometry(1,3,1),solid);
  const glass = new Mesh(new BoxGeometry(1,2,.1),new MeshStandardMaterial({transparent:true,opacity:.3}));
  const furniture = new Mesh(new BoxGeometry(1,1,1),solid);
  garden.add(lawn,tree,glass);
  estate.add(furniture);
  const shadows = createEstateSunShadows(sun,estate);
  shadows.setEnabled(true);
  assert.equal(sun.castShadow,true);
  assert.equal(sun.shadow.autoUpdate,false);
  assert.equal(lawn.castShadow,false);
  assert.equal(lawn.receiveShadow,true);
  assert.equal(tree.castShadow,true);
  assert.equal(glass.castShadow,false);
  assert.equal(furniture.castShadow,false);
  shadows.update(true,.6);
  assert.equal(sun.shadow.needsUpdate,true);
  sun.shadow.needsUpdate=false;
  shadows.update(true,.602);
  assert.equal(sun.shadow.needsUpdate,false);
  shadows.update(true,.61);
  assert.equal(sun.shadow.needsUpdate,true);
  sun.shadow.needsUpdate=false;
  shadows.update(false,.61);
  assert.equal(sun.shadow.needsUpdate,false);
  shadows.update(true,.61);
  assert.equal(sun.shadow.needsUpdate,true);
  shadows.setEnabled(false);
  assert.equal(sun.castShadow,false);
  assert.equal(tree.castShadow,false);
  assert.equal(lawn.receiveShadow,false);
});


test("static cubemap cameras use upright image-space orientation", () => {
  const root=staticCubemapCameras(.1,100);
  root.updateMatrixWorld(true);
  const axis=[[-1,0,0],[1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  for(const [i,camera] of root.children.entries()){
    assert.equal(camera.fov,90);
    assert.ok(camera.getWorldDirection(new Vector3()).distanceTo(new Vector3(...axis[i]))<1e-8);
  }
  assert.deepEqual(root.children[2].up.toArray(),[0,0,-1]);
  assert.deepEqual(root.children[3].up.toArray(),[0,0,1]);
});


test("SDR uses the calibrated AgX filmic curve while HDR keeps its extended exposure", () => {
  assert.deepEqual(displayToneProfile(false),{curve:"agx",exposure:.9});
  assert.deepEqual(displayToneProfile(true),{curve:"extended-filmic",exposure:.7});
});

test("fine landscape geometry follows desktop High/Ultra presets",()=>{
  for(const q of ["low","med","high","ultra"]){
    assert.equal(wantsFineTreeDetail(q,false),q==="high"||q==="ultra");
    assert.equal(wantsFineTreeDetail(q,true),false);
  }
});


test("a pending room reflection does not replace a valid previous capture",()=>{
 assert.equal(shouldSwitchReflection(128,1),false);
 assert.equal(shouldSwitchReflection(256,1),false);
 assert.equal(shouldSwitchReflection(1,1),true);
 assert.equal(shouldSwitchReflection(256,128),true);
 assert.equal(shouldSwitchReflection(128,256),true);
});
