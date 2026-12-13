import * as THREE from "three";
import rugUrl from "../../assets/original-room-rug.png";
import { Batch, boxG, cylG, rboxG } from "../auditorium/prop";
import { paint, rng } from "../auditorium/tex";
import { ORIGINAL_DOOR, ORIGINAL_ORIGIN, ORIGINAL_ROOM } from "./archive-layout";
import { bakeFixture } from "./light-fixtures";
import { createContactShadows } from "./contact-shadows";
import { buildKit, type Block, type Finish, type Interact, type Seating } from "./kit";
import { EYE, within } from "./layout";

const HEIGHT = 3.2;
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

function cityWindow() {
  const random = rng(571);
  return paint(1024, 384, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "#0e1539");
    sky.addColorStop(1, "#4a517d");
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#ccd5ff";
    for (let i = 0; i < 105; i++) c.fillRect(random() * w, random() * 230, 1 + random() * 2, 1);
    for (let layer = 0; layer < 2; layer++) {
      for (let x = -15; x < w;) {
        const width = 37 + 52 * random(), top = (layer ? 142 : 124) + random() * 104;
        c.fillStyle = layer ? "#11182d" : "#202a52";
        c.fillRect(x, top, width, h - top);
        for (let xx = x + 7; xx < x + width - 7; xx += 11) {
          for (let y = top + 10; y < h; y += 13) {
            if (random() > .63) continue;
            c.fillStyle = random() > .68 ? "#a8b9ef" : random() > .4 ? "#f5ce87" : "#8a7158";
            c.fillRect(xx, y, 4, 3);
          }
        }
        x += width + 3 + random() * 12;
      }
    }
  });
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

export function buildOriginalRoom(root: THREE.Group, m: Finish, interact: Interact, sit?: (spot: Seating) => void) {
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
    Math.abs(p.y - EYE) < .46 && within(ORIGINAL_ROOM, p.x, p.z);
  const walnut = m.walnut.clone();
  const windowGlass = m.glass.clone();
  const pink = grey(0xd778a2, .9);
  const violet = grey(0x8a78bc, .92);
  const lightPink = grey(0xe4abc6, .91);
  const trim = grey(0xe6ccc8);
  const wall = grey(0xffffff);
  wall.map = wallpaper();
  const ceiling = grey(0x60505e, .92);
  const floor = new THREE.MeshPhysicalMaterial({ map: planks(), roughness: .33, clearcoat: .52, clearcoatRoughness: .26 });
  floor.userData.estateReflection = "floor";
  floor.envMap = m.walnut.envMap;
  floor.envMapIntensity = .61;
  frame.add(new THREE.PlaneGeometry(8, 8), floor, [0, .004, 0], [-Math.PI / 2, 0, 0]);
  box(8, .18, 8, 0, -.09, 0, walnut);
  box(8, .23, 8, 0, HEIGHT + .115, 0, ceiling);
  for (const side of [-1, 1]) {
    const spans = side < 0 ? [[-4, 4, 0, HEIGHT]] : [
      [-4, -3.1, 0, HEIGHT], [-1.3, 4, 0, HEIGHT], [-3.1, -1.3, 0, .07], [-3.1, -1.3, 2.25, HEIGHT],
    ];
    for (const [from, to, bottom, top] of spans) {
      frame.add(new THREE.PlaneGeometry(to - from, top - bottom), wall,
        [side * 4, (top + bottom) / 2, (from + to) / 2], [0, -side * Math.PI / 2, 0]);
    }
    box(.055, .12, 8, side * 3.97, .06, 0, trim);
  }
  const doorX = ORIGINAL_DOOR.x - cx, halfDoor = ORIGINAL_DOOR.width / 2;
  const wallSection = (left: number, right: number, low: number, high: number, z: number) =>
    frame.add(new THREE.PlaneGeometry(right - left, high - low), wall,
      [(left + right) / 2, (low + high) / 2, z], [0, z > 0 ? Math.PI : 0, 0]);
  wallSection(-4, doorX - halfDoor, 0, HEIGHT, 4);
  wallSection(doorX + halfDoor, 4, 0, HEIGHT, 4);
  wallSection(doorX - halfDoor, doorX + halfDoor, 2.46, HEIGHT, 4);
  // Keep the window seat and the view through the former balcony doorway.
  wallSection(-4, 4, 0, .75, -4);
  wallSection(-4, 4, 2.8, HEIGHT, -4);
  for (const [left, right] of [[-4, -2.3], [2.3, 4]]) wallSection(left, right, .75, 2.8, -4);
  const skyline = new THREE.MeshBasicMaterial({ map: cityWindow(), toneMapped: false });
  frame.add(new THREE.PlaneGeometry(4.6, 2.05), skyline, [0, 1.775, -4.015]);
  frame.add(new THREE.PlaneGeometry(4.6, 2.05), windowGlass, [0, 1.775, -3.993]);
  box(4.68, .07, .14, 0, .75, -3.97, trim);
  frame.add(new THREE.PlaneGeometry(1.8, 2.18), skyline, [4.012, 1.16, -2.2], [0, -Math.PI / 2, 0]);
  frame.add(new THREE.PlaneGeometry(1.8, 2.18), windowGlass, [3.986, 1.16, -2.2], [0, -Math.PI / 2, 0]);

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
  const rugTexture = new THREE.TextureLoader().load(rugUrl, texture => {
    rug.scale.y = texture.image.height / texture.image.width;
    rug.visible = true;
  });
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
  const ceilingLight = bakeFixture(new THREE.PointLight(0xffd5ad, 25, 6), "bedroom");
  ceilingLight.position.set(cx, 2.54, cz);
  root.add(ceilingLight);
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
  for (const side of [-1, 1]) for (const p of [-2.7, 0, 2.7]) {
    for (const [x,z] of [[side * 3.78, p], [p, side * 3.78]]) {
      const light = bakeFixture(new THREE.PointLight(0xffd5ad, 4.5, 3.6), "fixed");
      light.position.set(cx + x, 2.85, cz + z);
      root.add(light);
    }
  }
  batch.flush(root, "Original L1 bedroom");
  return {
    blocks,
    bedroomLighting(strength: number) {
      ceilingLight.intensity = 25 * strength;
      pendantBulb.color.setHex(0xffe7ba).multiplyScalar(.06 + .94 * strength);
    },
  };
}
