import { sharedSwitch } from "../../../party-state";
import * as THREE from "three";
import { Batch, boxG, cylG, rboxG } from "../../auditorium/prop";
import { paint } from "../../auditorium/tex";
import type { createContactShadows } from "../contact-shadows";
import type { Block, Finish, Interact, Seating } from "../kit";
import { EYE, within, type Point } from "../layout";
import { fixedCurtains } from "./curtains";
import { buildCurtain, type CurtainControl } from "../curtains";
import { BALCONY_PASSAGE, LEGACY_HEIGHT, ORIGINAL_BALCONY } from "./layout";

export function dressBirthdayBalcony(
  root: THREE.Group, batch: Batch, m: Finish, blocks: Block[], shadow: ReturnType<typeof createContactShadows>,
  interact: Interact, curtains: Record<"side" | "back", CurtainControl>, sit?: (spot: Seating) => void,
) {
  const { x1, x2, z1, z2 } = ORIGINAL_BALCONY;
  const width = x2 - x1, depth = z2 - z1, x = (x1 + x2) / 2, z = (z1 + z2) / 2;
  const floor = new THREE.MeshStandardMaterial({ color: 0x726375, roughness: .83 });
  batch.add(boxG(width, .15, depth), floor, [x, -.075, z]);
  const curtain = fixedCurtains(batch);
  const onBalcony = (p: Point) => Math.abs(p.y - EYE) < .45 && within(ORIGINAL_BALCONY, p.x, p.z);
  const panel = new THREE.MeshStandardMaterial({ color: 0xb28c9e, roughness: .72 });
  batch.add(boxG(.07, LEGACY_HEIGHT, depth), panel, [x2, LEGACY_HEIGHT / 2, z]);
  batch.add(boxG(width, LEGACY_HEIGHT, .07), panel, [x, LEGACY_HEIGHT / 2, z1]);
  const sideCurtain = buildCurtain(root, m, interact, {
    center: [x2 - .15, 0, z], width: depth - .46, height: LEGACY_HEIGHT - .16, alongX: false,
    label: "Balcony side curtains", available: onBalcony, control: curtains.side,
  });
  const backCurtain = buildCurtain(root, m, interact, {
    center: [x, 0, z1 + .15], width: width - .46, height: LEGACY_HEIGHT - .16, alongX: true,
    label: "Balcony back curtains", available: onBalcony, control: curtains.back,
  });
  curtain(width, LEGACY_HEIGHT, x, LEGACY_HEIGHT / 2, z2 - .1, Math.PI);
  curtain(width + .03, depth + .03, x, LEGACY_HEIGHT - .08, z, 0, true);
  const passageStart = BALCONY_PASSAGE.z - BALCONY_PASSAGE.width / 2;
  const passageEnd = BALCONY_PASSAGE.z + BALCONY_PASSAGE.width / 2;
  for (const [start, end] of [[z1, passageStart], [passageEnd, z2]]) {
    curtain(end - start, LEGACY_HEIGHT, x1 + .045, LEGACY_HEIGHT / 2, (start + end) / 2, Math.PI / 2);
  }
  const valance = LEGACY_HEIGHT - BALCONY_PASSAGE.height;
  curtain(BALCONY_PASSAGE.width, valance, x1 + .045, LEGACY_HEIGHT - valance / 2, BALCONY_PASSAGE.z, Math.PI / 2);

  const tx = x + .24, tz = z;
  const ivory = new THREE.MeshStandardMaterial({ color: 0xffe7dc, roughness: .57 });
  const linen = new THREE.MeshStandardMaterial({ color: 0xe6a6bc, roughness: .92, side: THREE.DoubleSide });
  const fondant = new THREE.MeshStandardMaterial({ color: 0xf5b5d2, roughness: .52 });
  const ribbon = new THREE.MeshStandardMaterial({ color: 0xc24686, roughness: .39 });
  const flameMaterial = new THREE.MeshBasicMaterial({ color: 0xffefae, toneMapped:false });
  const wood = m.walnut;
  const table = batch.frame(tx, 0, tz);
  shadow(tx, 0, tz, 1.42, 1.42);
  shadow(tx,0,tz,.77,.77,0,"foot");
  table.add(cylG(.24, .32, .065, 24), wood, [0, .034, 0]);
  table.add(cylG(.055, .08, .67, 20), wood, [0, .36, 0]);
  table.add(cylG(.58, .58, .045, 48), wood, [0, .72, 0]);
  const cloth = new THREE.LatheGeometry([
    new THREE.Vector2(0, .752), new THREE.Vector2(.58, .752), new THREE.Vector2(.606, .73),
    new THREE.Vector2(.62, .56), new THREE.Vector2(.637, .43),
  ], 72);
  const positions = cloth.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    const px = positions.getX(i), pz = positions.getZ(i), py = positions.getY(i);
    const angle = Math.atan2(px, pz);
    const pleat = 1 + .065 * (.752 - py) / .322 * Math.cos(12 * angle);
    positions.setXYZ(i, px * pleat, py, pz * pleat);
  }
  cloth.computeVertexNormals();
  table.add(cloth, linen, [0, 0, 0]);
  cloth.dispose();

  table.add(cylG(.104, .117, .022, 32), ivory, [0, .764, 0]);
  table.add(cylG(.036, .061, .055, 24), ivory, [0, .797, 0]);
  table.add(cylG(.254, .225, .023, 48), ivory, [0, .834, 0]);
  table.add(cylG(.169, .176, .16, 48), fondant, [0, .925, 0]);
  table.add(cylG(.178, .179, .024, 48), ribbon, [0, .862, 0]);
  const pearl = new THREE.SphereGeometry(.009, 8, 6);
  for (let i = 0; i < 24; i++) {
    const angle = i * Math.PI / 12;
    table.add(pearl, ivory, [.171 * Math.cos(angle), .991, .171 * Math.sin(angle)]);
  }
  pearl.dispose();
  for (const side of [-1, 1]) {
    const loop = new THREE.TorusGeometry(.047, .011, 8, 24);
    table.add(loop, ribbon, [side * .045, 1.041, 0], [.29, 0, -side * .37], [1.14, .63, 1]);
    loop.dispose();
    table.add(rboxG(.035, .079, .012, .005), ribbon, [side * .03, 1.014, .049], [-1.23, 0, -side * .42]);
  }
  table.add(rboxG(.034, .035, .025, .011), ribbon, [0, 1.039, .008]);
  const plaque = new THREE.MeshBasicMaterial({
    transparent: true, depthWrite: false,
    map: paint(192, 64, (c, w, h) => {
      c.fillStyle = "#862951";
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.font = "italic 42px Georgia";
      c.fillText("Zaina", w / 2, h / 2);
    }),
  });
  table.add(new THREE.PlaneGeometry(.17, .048), plaque, [-.201, .8465, 0], [-Math.PI / 2, 0, -Math.PI / 2]);

  const flames = new THREE.Group(), flameBatch = new Batch().frame(tx, 0, tz);
  const halo = new THREE.SpriteMaterial({ map: paint(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,"#fff4b6"); g.addColorStop(.3,"#ff942d80"); g.addColorStop(1,"#ff660000");
    c.fillStyle=g; c.fillRect(0,0,64,64);
  }), blending:THREE.AdditiveBlending, depthWrite:false, toneMapped:false });
  const flame = new THREE.SphereGeometry(.01, 10, 8);
  for (const [dx, dz] of [[-.105, .082], [-.072, .116], [.072, .116], [.105, .082]]) {
    table.add(cylG(.007, .007, .077, 10), ivory, [dx, 1.042, dz]);
    table.add(cylG(.0015, .0015, .014, 6), wood, [dx, 1.083, dz]);
    const glow = new THREE.Sprite(halo);
    glow.position.set(tx+dx,1.103,tz+dz);
    glow.scale.set(.108,.135,1);
    flames.add(glow);
    flameBatch.add(flame, flameMaterial, [dx, 1.098, dz], [0, 0, 0], [.74, 1.62, .74]);
  }
  flame.dispose();
  flames.name = "Birthday cake candle flames";
  flameBatch.flush(flames, "Candle flame mesh");
  root.add(flames);
  sharedSwitch("cake:flames",()=>flames.visible,v=>flames.visible=v);
  interact([.49, .33, .49], { x: tx, y: .96, z: tz }, "Blow out candles", 2.4,
    p => flames.visible && onBalcony(p), () => { flames.visible = false; });
  interact([.49, .33, .49], { x: tx, y: .96, z: tz }, "Light candles", 2.4,
    p => !flames.visible && onBalcony(p), () => { flames.visible = true; });

  const block = (px: number, pz: number, w: number, d: number, top: number) =>
    blocks.push({ x1: px - w / 2, x2: px + w / 2, z1: pz - d / 2, z2: pz + d / 2, bottom: 0, top });
  block(tx, tz, 1.26, 1.26, .76);
  for (const side of [-1, 1]) {
    const chairZ = tz + side * 1.18, yaw = side > 0 ? 0 : Math.PI;
    const chair = batch.frame(tx, 0, chairZ, yaw);
    shadow(tx, 0, chairZ, .61, .62);
    chair.add(rboxG(.48, .065, .46, .022), wood, [0, .46, 0]);
    for (const leg of [-1, 1]) {
      chair.rod([leg * .195, .46, -.18], [leg * .225, .02, -.22], .022, wood);
      chair.rod([leg * .196, .97, .23], [leg * .225, .02, .22], .025, wood);
      for(const dz of [-.22,.22])shadow.foot(tx,0,chairZ,yaw,leg*.225,dz,.14);
    }
    chair.add(rboxG(.44, .075, .053, .02), wood, [0, .951, .229]);
    for (const h of [.61, .72, .83]) chair.add(rboxG(.4, .036, .036, .013), wood, [0, h, .223]);
    block(tx, chairZ, .50, .52, .98);
    if (sit) interact([.54, .97, .55], { x: tx, y: .49, z: chairZ }, "Balcony chair", 2.6, onBalcony,
      () => sit({ k: "balcony", n: "balcony chair", x: tx, y: 1.16, z: chairZ, yaw, pitch: -.21,
        out: { x: tx - .88, z: chairZ, yaw } }));
  }
  return (dt: number) => { sideCurtain(dt); backCurtain(dt); };
}
