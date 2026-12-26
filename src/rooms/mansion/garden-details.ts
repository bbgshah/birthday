import { housePower } from "./power";
import * as THREE from "three";
import { rboxG } from "../auditorium/prop";
import { paint, rng } from "../auditorium/tex";
import type { Kit } from "./kit";
import { CORE,GROUNDS } from "./layout";
import { lawnCell,lawnDetailAllowed } from "./ground-surface.ts";
import { isMobileScreen } from "../../video-render";

const LOD_DISTANCE = 30;

export function buildGardenDetails(root: THREE.Group, { batch, block, materials: m }: Kit) {
  const random = rng(947);
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  // Small real turf blades follow a bounded grid around the player. Stable
  // seeded positions avoid regeneration shimmer; the grass stays off slabs.
  const mobile=isMobileScreen(navigator),perCell=mobile?25:56,radius=3;
  const tuft=new THREE.BufferGeometry(),turfPos:number[]=[],turfIndex:number[]=[];
  for(let n=0;n<5;n++){
    const a=n*2.39996,h=.044+.008*(n%3),bend=.034;
    const dx=Math.cos(a),dz=Math.sin(a),i=turfPos.length/3;
    turfPos.push(dz*.004,0,-dx*.004,-dz*.004,0,dx*.004,
      dx*bend*.35+dz*.003,h*.55,dz*bend*.35-dx*.003,
      dx*bend*.35-dz*.003,h*.55,dz*bend*.35+dx*.003,dx*bend,h,dz*bend);
    turfIndex.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4);
  }
  tuft.setAttribute("position",new THREE.Float32BufferAttribute(turfPos,3));tuft.setIndex(turfIndex);tuft.computeVertexNormals();
  const turf=new THREE.InstancedMesh(tuft,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.94,side:THREE.DoubleSide}),((radius*2+1)**2)*perCell);
  turf.name="Near turf blades";turf.setColorAt(0,new THREE.Color(0x597c3b));turf.count=0;turf.frustumCulled=false;turf.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  root.add(turf);
  let cellX=Infinity,cellZ=Infinity;
  function updateTurf(camera:THREE.Camera){
    const visible=camera.position.y>-.4&&camera.position.y<10;
    turf.visible=visible;
    if(!visible)return;
    const cx=Math.floor(camera.position.x/2),cz=Math.floor(camera.position.z/2);
    if(cx===cellX&&cz===cellZ)return;
    cellX=cx;cellZ=cz;let i=0;
    for(let z=cz-radius;z<=cz+radius;z++)for(let x=cx-radius;x<=cx+radius;x++){
      for(let n=0;n<perCell;n++){
        const p=lawnCell(x,z,n);
        if(!lawnDetailAllowed(p.x,p.z,GROUNDS,CORE))continue;
        dummy.position.set(p.x,-.044,p.z);dummy.rotation.set(0,p.yaw,0);dummy.scale.setScalar(p.scale);dummy.updateMatrix();
        turf.setMatrixAt(i,dummy.matrix);
        color.setHex(p.tint<.25?0x496831:p.tint<.60?0x597c3b:p.tint<.90?0x718b45:0x9c9756);
        turf.setColorAt(i,color);i++;
      }
    }
    turf.count=i;turf.instanceMatrix.needsUpdate=true;if(turf.instanceColor)turf.instanceColor.needsUpdate=true;
  }
  const beds: { x: number; z: number; near: THREE.InstancedMesh; far: THREE.InstancedMesh }[] = [];
  const grassMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: .94, emissive: 0x162412, emissiveIntensity: .18 });

  // Bent leaves have a solid silhouette and use four triangles each.
  function leaves(count: number) {
    const positions: number[] = [], indices: number[] = [];
    for (let i = 0; i < count; i++) {
      const yaw = i * 2.39996;
      const dx = Math.cos(yaw), dz = Math.sin(yaw);
      const height = .34 + .55 * random(), bend = .14 + .42 * random(), width = .039 + .025 * random();
      const n = positions.length / 3;
      positions.push(0, 0, 0);
      for (const h of [.33, .67]) {
        const offset = bend * h * h;
        for (const side of [-1, 1]) positions.push(dx * offset + dz * width * side, h * height, dz * offset - dx * width * side);
      }
      positions.push(dx * bend, height, dz * bend);
      indices.push(n, n+1, n+2, n+1, n+3, n+2, n+2, n+3, n+4, n+3, n+5, n+4);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }
  const closeLeaves = leaves(9), distantLeaves = leaves(4);
  const fern = leaves(14);
  const fernMaterial = grassMaterial.clone();
  const flower = new THREE.IcosahedronGeometry(.065, 0);
  const flowerMaterial = new THREE.MeshStandardMaterial({ roughness: .8, emissive: 0x361523 });
  const shades = [0x567339, 0x405c38, 0x657f48, 0x80974f];
  const blooms = [0xf2ba73, 0xc75374, 0xbda0dc, 0xf0d4e1];
  const place = (mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number,
    width: number, height: number, yaw: number, tint: number) => {
    dummy.position.set(x, y, z);
    dummy.rotation.y = yaw;
    dummy.scale.set(width, height, width);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.setHex(tint));
  };

  const mulch = new THREE.MeshStandardMaterial({ color: 0x564437, roughness: 1, emissive: 0x221b11 });
  function plantBed(x: number, z: number, width: number, depth: number) {
    const near = new THREE.InstancedMesh(closeLeaves, grassMaterial, 40);
    const far = new THREE.InstancedMesh(distantLeaves, grassMaterial, 12);
    near.name = "Ornamental grass";
    far.name = "Ornamental grass at distance";
    const ferns = new THREE.InstancedMesh(fern, fernMaterial, 6);
    const flowers = new THREE.InstancedMesh(flower, flowerMaterial, 24);
    ferns.name = "Garden ferns";
    flowers.name = "Border flowers";
    for (let i = 0; i < 40; i++) {
      const px = x + (random() - .5) * width, pz = z + (random() - .5) * depth;
      const scale = .55 + .78 * random(), yaw = random() * Math.PI * 2;
      const shade = shades[Math.floor(random() * shades.length)];
      place(near, i, px, 0, pz, scale * 1.4, scale, yaw, shade);
      if (i < far.count) place(far, i, px, 0, pz, scale * 1.4, scale, yaw, shade);
      if (i < ferns.count) place(ferns, i, px, 0, pz, 1.45, .95, yaw, 0x427f48);
      if (i < flowers.count) place(flowers, i, px, scale * .58, pz, 1.45, 1.15, yaw, blooms[i % blooms.length]);
    }
    for (const mesh of [near, far, ferns, flowers]) mesh.computeBoundingSphere();
    near.add(ferns, flowers);
    far.visible = false;
    root.add(near, far);
    beds.push({ x, z, near, far });
    batch.add(rboxG(width + .36, .07, depth + .36, .03), mulch, [x, -.009, z]);
  }
  for (const side of [-1, 1]) {
    for (const z of [-13.8, -18.3, -22.8, -27.3]) plantBed(18 + side * 2.54, z, 1.35, 3.1);
  }
  // Frame the fountain inside the circular drive, clear of the existing hedge at z=23.
  for (const side of [-1, 1]) {
    plantBed(18 + side * 2.95, 24.95, 2.55, 2.15);
    plantBed(18 + side * 4.85, 28.5, 2.8, 3.7);
    plantBed(18 + side * 4.85, 32.65, 2.8, 3.55);
    plantBed(18 + side * 2.95, 35.7, 2.55, 1.8);
    plantBed(34.8, 5.5 + side * 3.55, 3.8, 2.25);
  }

  // Evergreen mounds and flowering clusters stay visible at balcony distances.
  const shrub = new THREE.IcosahedronGeometry(1, 1);
  const evergreen = new THREE.MeshStandardMaterial({ roughness: .93, color: 0x458154, emissive: 0x0c2113 });
  const blossom = new THREE.MeshStandardMaterial({ color: 0xffadbc, emissive: 0x451927 });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 16; i++) {
      const angle = (i / 15 - .5) * 2.3;
      const x = 18 + side * 5.55 * Math.cos(angle), z = 30 + 5.55 * Math.sin(angle);
      const h = .52 + random() * .56;
      batch.add(shrub, evergreen, [x, h * .57, z], [0, i, 0], [.83, h * .7, .85]);
      for (let j = 0; j < 9; j++) {
        const t = j * 2.4, r = .6 * Math.sqrt(j / 9);
        batch.add(flower, blossom, [x + r * Math.cos(t), h * (1.26 - r * r * .53), z + r * Math.sin(t)], [0, t, 0], 1.8);
      }
    }
  }

  // Painted light pools replace per-bollard real-time lights.
  const glowMap = paint(64, 64, (c, w, h) => {
    const glow = c.createRadialGradient(w/2, h/2, 0, w/2, h/2, w/2);
    glow.addColorStop(0, "rgba(255,200,110,.72)");
    glow.addColorStop(.45, "rgba(255,176,78,.29)");
    glow.addColorStop(1, "rgba(255,150,66,0)");
    c.fillStyle = glow; c.fillRect(0, 0, w, h);
  });
  const pools = new THREE.MeshBasicMaterial({ map: glowMap, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });

  const pool = new THREE.PlaneGeometry(2.6, 2.6);
  for (const x of [16.35, 19.65]) for (const z of [-13.4, -17.6, -21.8, -26, -28.4]) {
    batch.add(pool, pools, [x, .011, z], [-Math.PI / 2, 0, 0]);
  }

  // Reflecting basin set back from the veranda path. Ripple normals reuse the
  // estate's static reflection map and require no additional scene render.
  const waterX = 25.2, waterZ = -15.8;
  const waves = paint(128, 128, (c, w, h) => {
    const data = c.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = 2 * Math.PI * x / w, v = 2 * Math.PI * y / h, i = 4 * (x + y * w);
      data.data[i] = 128 + 22 * Math.sin(3*u + 2*v) + 16 * Math.sin(7*u - 3*v);
      data.data[i+1] = 128 + 25 * Math.cos(2*u - 4*v);
      data.data[i+2] = 250;
      data.data[i+3] = 255;
    }
    c.putImageData(data, 0, 0);
  }, false);
  waves.wrapS = waves.wrapT = THREE.RepeatWrapping;
  waves.repeat.set(2.6, 1.5);
  const water = new THREE.MeshPhysicalMaterial({
    color: 0x307876, roughness: .2, metalness: .42, clearcoat: .9,
    envMap: m.glass.envMap, envMapIntensity: .9, normalMap: waves, normalScale: new THREE.Vector2(.48, .48),
  });
  const surface = new THREE.PlaneGeometry(4.45, 2.42);
  batch.add(rboxG(4.8, .37, 2.78, .11), m.stone, [waterX, .17, waterZ]);
  batch.add(surface, water, [waterX, .37, waterZ], [-Math.PI / 2, 0, 0]);
  for (const side of [-1, 1]) {
    batch.add(rboxG(4.84, .12, .19, .044), m.trim, [waterX, .4, waterZ + side * 1.3]);
    batch.add(rboxG(.19, .12, 2.45, .044), m.trim, [waterX + side * 2.32, .4, waterZ]);
  }
  block(waterX, waterZ, 4.84, 2.8, 0, .7);

  let last = -Infinity;
  return (camera: THREE.Camera, dayStrength: number) => {
    const now = performance.now();
    if (now - last < 65) return;
    last = now;
    updateTurf(camera);
    for (const bed of beds) {
      const close = Math.hypot(camera.position.x - bed.x, camera.position.z - bed.z) < LOD_DISTANCE;
      bed.near.visible = close;
      bed.far.visible = !close;
    }
    const dusk = 1 - THREE.MathUtils.smoothstep(dayStrength, .13, .65);
    pools.opacity = housePower.on("grounds") ? dusk * .64 : 0;
    pools.visible = pools.opacity > .01;
    waves.offset.set((now * .000026) % 1, (now * .000019) % 1);
  };
}
