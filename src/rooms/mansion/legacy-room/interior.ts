import * as THREE from "three";
import rugUrl from "../../../assets/original-room-rug.png";
import { Batch, boxG, cylG, rboxG } from "../../auditorium/prop";
import { paint, rng } from "../../auditorium/tex";
import { downlights } from "../downlights";
import { createContactShadows } from "../contact-shadows";
import { buildKit, type Block, type Finish, type Interact, type Seating } from "../kit";
import { EYE } from "../layout";
import { dressBirthdayBalcony } from "./balcony";
import { fixedCurtains } from "./curtains";
import { BALCONY_PASSAGE, inLegacyRoom, LEGACY_HEIGHT as HEIGHT, ORIGINAL_DOOR, ORIGINAL_ORIGIN } from "./layout";

const grey = (color: number, roughness = .78) => new THREE.MeshStandardMaterial({ color, roughness });

function planks() {
  const random = rng(24);
  const texture = paint(512, 512, (c, w) => {
    for (let row = 0; row < 8; row++) {
      const y = row * 64, joint = random() * w;
      for (const [left, right] of [[0, joint], [joint, w]]) {
        const light = 42 + random() * 11;
        c.fillStyle = `hsl(20 38% ${light}%)`;
        c.fillRect(left, y, right - left, 64);
        for (let i = 0; i < 25; i++) {
          const yy = y + random() * 64;
          c.strokeStyle = `hsl(18 45% ${light - 10 + random() * 8}% / .35)`;
          c.beginPath();
          c.moveTo(left, yy);
          c.quadraticCurveTo((left + right) / 2, yy + (random() - .5) * 8, right, yy);
          c.stroke();
        }
        c.fillStyle = "#312019";
        c.fillRect(left, y, right - left, 1.5);
        c.fillRect(left, y, 1.5, 64);
      }
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  return texture;
}

function wallpaper() {
  const texture = paint(256, 256, (c, w, h) => {
    c.fillStyle = "#9c799d";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#a584a5";
    for (let row = 0; row < 4; row++) for (let column = 0; column < 4; column++) {
      const x = 16 + column * 64 + (row % 2) * 25, y = 20 + row * 64;
      c.beginPath();
      c.moveTo(x, y + 6);
      c.bezierCurveTo(x - 18, y - 5, x - 2, y - 12, x, y - 4);
      c.bezierCurveTo(x + 2, y - 12, x + 18, y - 5, x, y + 6);
      c.fill();
    }
  });
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 1);
  return texture;
}

function beanGeometry() {
  const geometry = new THREE.SphereGeometry(.45, 28, 18);
  const positions = geometry.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const angle = Math.atan2(z, x);
    const folds = 1 + .045 * Math.sin(5 * angle + 9 * y) + .03 * Math.sin(9 * angle - 6 * y) + .02 * Math.sin(3 * angle + 15 * y);
    const top = Math.max(0, (y - .35) / .1);
    const height = Math.max(-.22, y * .62) - .025 * top * Math.exp(-40 * (x * x + z * z));
    positions.setXYZ(i, x * folds, height, z * folds);
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function buildLegacyRoom(m: Finish, interact: Interact, sit?: (spot: Seating) => void) {
  const root = new THREE.Group();
  root.name = "Original L1 interior";
  const { x: cx, z: cz } = ORIGINAL_ORIGIN;
  const batch = new Batch();
  const blocks: Block[] = [];
  const kit = buildKit(batch, m, blocks);
  const frame = batch.frame(cx, 0, cz);
  const shadow = createContactShadows(batch);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, radius = 0) =>
    frame.add(radius ? rboxG(w, h, d, radius) : boxG(w, h, d), mat, [x, y, z]);
  const solid = (x: number, z: number, w: number, d: number, top: number) =>
    kit.block(cx + x, cz + z, w, d, 0, top);
  solid(-1, 3.5, 2.42, .88, 1.45);
  solid(-3.91, .5, .18, 2.35, 2.22);
  const inRoom = (p: { x: number; y: number; z: number }) =>
    Math.abs(p.y - EYE) < .46 && inLegacyRoom(p.x, p.z);
  const walnut = m.walnut.clone();
  walnut.envMap = null;
  const pink = grey(0xd778a2, .9);
  const violet = grey(0x8a78bc, .92);
  const lightPink = grey(0xe4abc6, .91);
  const trim = grey(0xe6ccc8);
  const wall = grey(0xffffff);
  wall.map = wallpaper();
  const ceiling = grey(0x60505e, .92);
  const floor = new THREE.MeshPhysicalMaterial({ map: planks(), roughness: .33, clearcoat: .52, clearcoatRoughness: .26 });
  frame.add(new THREE.PlaneGeometry(8, 8), floor, [0, .004, 0], [-Math.PI / 2, 0, 0]);
  box(8, .18, 8, 0, -.09, 0, walnut);
  box(8, .23, 8, 0, HEIGHT + .115, 0, ceiling);
  const passageZ = BALCONY_PASSAGE.z - cz, halfPassage = BALCONY_PASSAGE.width / 2;
  const eastWall = (from: number, to: number, bottom: number, top: number) =>
    frame.add(new THREE.PlaneGeometry(to - from, top - bottom), wall,
      [4, (top + bottom) / 2, (from + to) / 2], [0, -Math.PI / 2, 0]);
  frame.add(new THREE.PlaneGeometry(8, HEIGHT), wall, [-4, HEIGHT / 2, 0], [0, Math.PI / 2, 0]);
  box(.055, .12, 8, -3.97, .06, 0, trim);
  for (const [from, to] of [[-4, passageZ - halfPassage], [passageZ + halfPassage, 4]]) {
    eastWall(from, to, 0, HEIGHT);
    box(.055, .12, to - from, 3.97, .06, (from + to) / 2, trim);
  }
  eastWall(passageZ - halfPassage, passageZ + halfPassage, BALCONY_PASSAGE.height, HEIGHT);
  for (const side of [-1, 1]) {
    box(.16, BALCONY_PASSAGE.height, .07, 4, BALCONY_PASSAGE.height / 2, passageZ + side * halfPassage, walnut);
  }
  box(.16, .07, BALCONY_PASSAGE.width + .07, 4, BALCONY_PASSAGE.height, passageZ, walnut);
  const doorX = ORIGINAL_DOOR.x - cx, halfDoor = ORIGINAL_DOOR.width / 2;
  const wallSection = (left: number, right: number, low: number, high: number, z: number) =>
    frame.add(new THREE.PlaneGeometry(right - left, high - low), wall,
      [(left + right) / 2, (low + high) / 2, z], [0, z > 0 ? Math.PI : 0, 0]);
  wallSection(-4, doorX - halfDoor, 0, HEIGHT, 4);
  wallSection(doorX + halfDoor, 4, 0, HEIGHT, 4);
  wallSection(doorX - halfDoor, doorX + halfDoor, 2.46, HEIGHT, 4);
  wallSection(-4, 4, 0, HEIGHT, -4);
  const curtain = fixedCurtains(frame);
  curtain(4.8, 2.82, 0, 1.57, -3.94);
  frame.rod([-2.45, 2.99, -3.878], [2.45, 2.99, -3.878], .017, walnut);

  box(3.6, .4, .6, 0, .25, -3.7, walnut, .034);
  box(3.5, .14, .56, 0, .52, -3.7, pink, .065);
  for (const [px, material] of [[-1.2, lightPink], [1, pink]] as const) {
    frame.add(rboxG(.5, .4, .16, .07), material, [px, .79, -3.82], [0, 0, -.12 * px]);
  }
  solid(0, -3.7, 3.6, .6, .8);
  shadow(cx, 0, cz - 3.65, 4, 1.05);

  for (const [px, pz, material] of [[-1.5, -.1, pink], [-1.45, 1.05, violet]] as const) {
    frame.add(beanGeometry(), material, [px, .22, pz]);
    solid(px, pz, .76, .76, .6);
    shadow(cx + px, 0, cz + pz, 1.11, .95);
    if (sit) interact([.89, .5, .9], { x: cx + px, y: .27, z: cz + pz }, "Bean bag", 2.8, inRoom,
      () => sit({ k: "bean", n: "bean bag", x: cx + px, y: .82, z: cz + pz, yaw: Math.PI / 2, pitch: .12,
        out: { x: cx + px + .95, z: cz + pz, yaw: Math.PI / 2 } }));
  }
  frame.add(cylG(1.4, 1.4, .017, 64), pink, [0, .013, .30]);
  frame.add(cylG(.9, .9, .01, 64), trim, [0, .024, .30]);
  const rugTexture = new THREE.Texture();
  rugTexture.colorSpace = THREE.SRGBColorSpace;
  rugTexture.anisotropy = 4;
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.35),
    new THREE.MeshStandardMaterial({ map: rugTexture, transparent: true, depthWrite: false, roughness: .97 }));
  rug.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  rug.position.set(cx, .031, cz + .30);
  rug.visible = false;
  root.add(rug);

  box(1.50, .18, 2, 3.2, .21, 2.95, walnut, .04);
  box(1.49, .26, 1.98, 3.2, .415, 2.94, trim, .06);
  box(1.56, .10, 1.76, 3.2, .55, 2.81, lightPink, .045);
  box(1.58, .98, .09, 3.2, .78, 3.95, walnut, .042);
  box(.74, .20, .44, 3.2, .66, 3.64, trim, .089);
  solid(3.2, 2.95, 1.6, 2.12, 1.27);
  shadow(cx + 3.2, 0, cz + 2.95, 1.85, 2.35);
  box(.56, .59, .54, 2.06, .295, 3.66, walnut, .05);
  solid(2.06, 3.66, .56, .54, .65);

  const bookColors = [0x7a778c, 0x874d57, 0xaca07e, 0x597c80, 0x6e784e, 0xb18989].map(color => grey(color));
  const random = rng(718);
  for (const y of [.08, .68, 1.28, 1.88]) box(.38, .055, 1.5, 3.77, y, .64, walnut);
  for (const z of [-.12, 1.4]) box(.39, 1.86, .06, 3.77, .97, z, walnut);
  box(.045, 1.84, 1.5, 3.96, .97, .64, walnut);
  for (let row = 0; row < 3; row++) {
    let z = .01;
    for (let i = 0; i < 12; i++) {
      const width = .052 + .045 * random(), height = .21 + .13 * random();
      box(.23, height, width, 3.74, .111 + .6 * row + height / 2, z, bookColors[(row * 3 + i) % bookColors.length], .011);
      z += width + .011;
    }
  }
  solid(3.77, .64, .43, 1.58, 1.88);

  const plantColors = [grey(0x325941), grey(0x527354), grey(0x607a56)];
  const leaf = new THREE.SphereGeometry(1, 10, 7);
  for (const [px, pz] of [[-3.45, -3.4], [3.45, -3.4]]) {
    frame.add(cylG(.21, .155, .32, 16), trim, [px, .16, pz]);
    for (let i = 0; i < 11; i++) {
      const angle = i * 2.4;
      frame.add(leaf, plantColors[i % 3], [px + .2 * Math.cos(angle), .42 + random() * .16, pz + .2 * Math.sin(angle)],
        [0, -angle, -.63], [.095, .31, .033]);
    }
    solid(px, pz, .44, .44, .55);
  }

  const wire = grey(0x3f3540), bulb = new THREE.MeshBasicMaterial({ color: 0xffe7ba, toneMapped: false });
  const warm = new THREE.SphereGeometry(.035, 8, 6);
  const lights = downlights(root, batch, m.hardware);
  lights.place(cx - 2.55, HEIGHT - .014, cz - 1.25, .1, "L1", { radius: .16, beam: true, visualOnly: true });
  lights.place(cx + 2.4, HEIGHT - .014, cz + .4, .1, "L1", { radius: .16, beam: false, visualOnly: true });
  const ceilingLight = new THREE.PointLight(0xffdfc5, 21, 8);
  ceilingLight.position.set(cx, 2.54, cz);
  const balconyLight = new THREE.PointLight(0xffe1d0, 8, 6);
  balconyLight.position.set(cx + 5.9, 2.28, cz - 2.1);
  const fill = new THREE.HemisphereLight(0xffe3eb, 0xdfacba, 1.35);
  root.add(fill, ceilingLight, balconyLight);
  frame.rod([0, HEIGHT, 0], [0, 2.72, 0], .012, wire);
  frame.add(new THREE.ConeGeometry(.28, .22, 20, 1, true), trim, [0, 2.65, 0]);
  const pendantBulb = bulb.clone();
  frame.add(warm, pendantBulb, [0, 2.57, 0]);
  for (const edge of [-1, 1]) {
    frame.rod([-3.9, 3.03, edge * 3.9], [3.9, 3.03, edge * 3.9], .014, wire);
    frame.rod([edge * 3.9, 3.03, -3.9], [edge * 3.9, 3.03, 3.9], .014, wire);
    for (let i = 0; i < 18; i++) {
      const p = (i - 8.5) * .438, y = 3.005 - .032 * Math.sin(i % 3);
      frame.add(warm, bulb, [p, y, edge * 3.88]);
      frame.add(warm, bulb, [edge * 3.88, y, p]);
    }
  }
  dressBirthdayBalcony(root, batch, m, blocks, shadow, interact, sit);
  batch.flush(root, "Original L1 bedroom and birthday balcony");
  let previousStrength = NaN;
  return {
    root, blocks,
    async loadRug(signal: AbortSignal) {
      if (rug.visible) return;
      try {
        const response = await fetch(rugUrl, { signal });
        if (!response.ok) throw new Error(`Rug request failed (${response.status})`);
        const blob = await response.blob();
        if (signal.aborted) return;
        const bitmap = await createImageBitmap(blob, { imageOrientation: "flipY" });
        if (signal.aborted) {
          bitmap.close();
          return;
        }
        rugTexture.image = bitmap;
        rugTexture.needsUpdate = true;
        rug.scale.y = bitmap.height / bitmap.width;
        rug.visible = true;
      } catch (error) {
        if (!signal.aborted) console.warn("L1 rug could not load", error);
      }
    },
    bedroomLighting(strength: number, powered: boolean) {
      lights.setStrength("L1", strength);
      bulb.color.setHex(powered ? 0xffe7ba : 0x50473f);
      fill.intensity = powered ? 1.35 : .04;
      balconyLight.intensity = powered ? 8 : 0;
      strength = powered ? strength : 0;
      if (previousStrength === strength) return;
      previousStrength = strength;
      ceilingLight.intensity = 21 * strength;
      pendantBulb.color.setHex(0xffe7ba).multiplyScalar(.06 + .94 * strength);
    },
  };
}
