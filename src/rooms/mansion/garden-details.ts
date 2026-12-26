import { housePower } from "./power";
import * as THREE from "three";
import { cylG,rboxG } from "../auditorium/prop";
import { paint, rng } from "../auditorium/tex";
import type { Kit } from "./kit";
import { CORE,GROUNDS } from "./layout";
import { lawnCell,lawnDetailAllowed } from "./ground-surface.ts";
import { isMobileScreen } from "../../video-render";
import { OBSERVATORY_PATH } from "./observatory-layout.ts";
import { ATELIER_PATH } from "./atelier-layout.ts";
import {gardenWeather,windBend,butterflyPose,seasonalFlowerTint} from "./outdoor-model.ts";
import { GARDEN_BOLLARDS } from "./garden-path-lights.ts";
import {waterShore} from "./water-impacts";
import { waterSurface } from "./water-surface";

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
  const turf=new THREE.InstancedMesh(tuft,new THREE.MeshStandardMaterial({color:0xffffff,roughness:.94,side:THREE.DoubleSide,userData:{weatherSurface:"turf"}}),((radius*2+1)**2)*perCell);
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
  type PlantPose={x:number;z:number;scale:number;yaw:number};
  const beds: { x: number; z: number; near: THREE.InstancedMesh; far: THREE.InstancedMesh;poses:PlantPose[];moving:boolean }[] = [];
  const grassMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, side: THREE.DoubleSide, roughness: .94, emissive: 0x162412, emissiveIntensity: .18,userData:{weatherSurface:"foliage"} });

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
    dummy.rotation.set(0,yaw,0);
    dummy.scale.set(width, height, width);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    mesh.setColorAt(i, color.setHex(tint));
  };

  const mulch = new THREE.MeshStandardMaterial({ color: 0x564437, roughness: .98, userData:{weatherSurface:"mulch"} });
  const soil=new THREE.MeshStandardMaterial({color:0x655444,roughness:1,userData:{weatherSurface:"soil"}});
  function plantBed(x: number, z: number, width: number, depth: number) {
    const near = new THREE.InstancedMesh(closeLeaves, grassMaterial, 40);
    const far = new THREE.InstancedMesh(distantLeaves, grassMaterial, 12);
    near.name = "Ornamental grass";
    far.name = "Ornamental grass at distance";
    const poses:PlantPose[]=[];
    near.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const ferns = new THREE.InstancedMesh(fern, fernMaterial, 6);
    const flowers = new THREE.InstancedMesh(flower, flowerMaterial, 24);
    ferns.name = "Garden ferns";
    flowers.name = "Border flowers";
    for (let i = 0; i < 40; i++) {
      const px = x + (random() - .5) * width, pz = z + (random() - .5) * depth;
      const scale = .55 + .78 * random(), yaw = random() * Math.PI * 2;
      const shade = shades[Math.floor(random() * shades.length)];
      poses.push({x:px,z:pz,scale,yaw});
      place(near, i, px, 0, pz, scale * 1.4, scale, yaw, shade);
      if (i < far.count) place(far, i, px, 0, pz, scale * 1.4, scale, yaw, shade);
      if (i < ferns.count) place(ferns, i, px, 0, pz, 1.45, .95, yaw, 0x427f48);
      if (i < flowers.count) place(flowers, i, px, scale * .58, pz, 1.45, 1.15, yaw, blooms[i % blooms.length]);
    }
    for (const mesh of [near, far, ferns, flowers]) mesh.computeBoundingSphere();
    near.add(ferns, flowers);
    far.visible = false;
    root.add(near, far);
    beds.push({ x, z, near, far,poses,moving:false });
    batch.add(rboxG(width+.45,.026,depth+.45,.012),soil,[x,-.031,z]);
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
  const evergreen = new THREE.MeshStandardMaterial({ roughness: .93, color: 0x458154, emissive: 0x0c2113,userData:{weatherSurface:"foliage"} });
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

  // Low-strength near-field glow complements the baked photometric light.
  // The same fixture locations drive both, so there are no floating halos.
  const glowMap = paint(64, 64, (c, w, h) => {
    const glow = c.createRadialGradient(w/2, h/2, 0, w/2, h/2, w/2);
    glow.addColorStop(0, "rgba(255,216,166,.48)");
    glow.addColorStop(.45, "rgba(255,202,141,.19)");
    glow.addColorStop(1, "rgba(255,187,130,0)");
    c.fillStyle = glow; c.fillRect(0, 0, w, h);
  });
  const pools = new THREE.MeshBasicMaterial({ map: glowMap, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, userData:{gardenPathGlow:true} });

  const marker=new THREE.MeshBasicMaterial({color:0x514639});
  const pool = new THREE.PlaneGeometry(1,1);
  for(const {x,z,range,path} of GARDEN_BOLLARDS){
    batch.add(pool,pools,[x,.018,z],[-Math.PI/2,0,0],[range,range,1]);
    // Tiny recessed edge guide beside each existing bollard, no lamp.
    const mx=path==="rear"?x-Math.sign(x-(z> -20?14:18))*.23:x;
    const mz=path==="rear"?z:z-Math.sign(z-(path==="atelier"?ATELIER_PATH.z:OBSERVATORY_PATH.z))*.23;
    batch.add(cylG(.039,.044,.009,12),m.hardware,[mx,.005,mz]);
    batch.add(cylG(.027,.027,.004,12),marker,[mx,.011,mz]);
  }

  // Reflecting basin set back from the veranda path. Ripple normals reuse the
  // estate's static reflection map and require no additional scene render.
  const waterX = 25.2, waterZ = -15.8;
  const reflectingWater=waterSurface("Veranda reflecting basin",m.glass.envMap,0x387b80,[2.6,1.5]);
  reflectingWater.material.userData.weatherSurface="water";
  const surface = new THREE.PlaneGeometry(4.45, 2.42);
  batch.add(rboxG(4.8, .37, 2.78, .11), m.stone, [waterX, .17, waterZ]);
  batch.add(surface, reflectingWater.material, [waterX, .37, waterZ], [-Math.PI / 2, 0, 0]);
  waterShore(root,waterX,.372,waterZ,4.45,2.42);
  for (const side of [-1, 1]) {
    batch.add(rboxG(4.84, .12, .19, .044), m.trim, [waterX, .4, waterZ + side * 1.3]);
    batch.add(rboxG(.19, .12, 2.45, .044), m.trim, [waterX + side * 2.32, .4, waterZ]);
  }
  block(waterX, waterZ, 4.84, 2.8, 0, .7);

  // A handful of low-poly butterfly wings use a single lazy instanced draw.
  // Their roots come only from existing beds, never walkways; rain and
  // night hide them completely.
  let butterflies:THREE.InstancedMesh|undefined;
  const butterflyCount=mobile?3:7;
  function updateInsects(camera:THREE.Camera,epoch:number,day:number,rain:number){
    const near=beds.some(b=>Math.hypot(camera.position.x-b.x,camera.position.z-b.z)<9);
    if(!near||camera.position.y>6||camera.position.y<-.4||day<.50||rain>.12){
      if(butterflies){butterflies.visible=false;butterflies.count=0;}return;
    }
    if(!butterflies){
      const wing=new THREE.BufferGeometry();
      wing.setAttribute("position",new THREE.Float32BufferAttribute([0,0,0,.044,0,-.035,.075,0,-.02,.057,0,.035,.019,0,.048],3));
      wing.setIndex([0,1,2,0,2,3,0,3,4]);wing.computeVertexNormals();
      butterflies=new THREE.InstancedMesh(wing,new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}),butterflyCount*2);
      butterflies.name="Garden butterflies";butterflies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);butterflies.frustumCulled=false;root.add(butterflies);
    }
    let count=0;
    for(let i=0;i<beds.length&&count<butterflyCount*2;i++){
      const b=beds[i];if(Math.hypot(camera.position.x-b.x,camera.position.z-b.z)>9)continue;
      const q=butterflyPose(b.x,b.z,epoch,i);
      for(const side of [-1,1]){
        dummy.position.set(q.x,q.y,q.z);dummy.rotation.set(0,q.yaw,side*q.wing,"YXZ");
        dummy.scale.set(side,1,1);dummy.updateMatrix();butterflies.setMatrixAt(count,dummy.matrix);
        butterflies.setColorAt(count++,color.setHex(i%2?0xe8a95f:0xf6d5a0));
      }
    }
    butterflies.count=count;butterflies.visible=count>0;butterflies.instanceMatrix.needsUpdate=true;
    if(butterflies.instanceColor)butterflies.instanceColor.needsUpdate=true;
  }
  let last = -Infinity,season=-1;
  return (camera: THREE.Camera, dayStrength: number) => {
    const now = performance.now();
    if (now - last < 65) return;
    const dt=Number.isFinite(last)?(now-last)/1000:0;
    last = now;
    updateTurf(camera);
    const epoch=Date.now()/1000,rain=gardenWeather().rain,month=new Date(epoch*1000).getMonth();
    if(month!==season){season=month;flowerMaterial.color.setRGB(...seasonalFlowerTint(month));}
    for (const bed of beds) {
      const distance=Math.hypot(camera.position.x-bed.x,camera.position.z-bed.z),close=distance<LOD_DISTANCE;
      bed.near.visible=close;bed.far.visible=!close;
      const moving=distance<(mobile?8:13)&&camera.position.y>-.4&&camera.position.y<6;
      if(moving||bed.moving){
        for(let i=0;i<bed.poses.length;i++){
          const p=bed.poses[i],bend=moving?windBend(p.x,p.z,epoch,rain):{x:0,z:0,tip:0};
          dummy.position.set(p.x,0,p.z);dummy.rotation.set(bend.x,p.yaw,bend.z,"YXZ");
          dummy.scale.set(p.scale*1.4,p.scale,p.scale*1.4);dummy.updateMatrix();bed.near.setMatrixAt(i,dummy.matrix);
        }
        bed.near.instanceMatrix.needsUpdate=true;bed.moving=moving;
      }
    }
    updateInsects(camera,epoch,dayStrength,rain);
    const dusk = 1 - THREE.MathUtils.smoothstep(dayStrength, .13, .65);
    pools.opacity = housePower.on("grounds") ? dusk * .42 : 0;
    pools.visible = pools.opacity > .01;
    marker.color.setHex(0x514639);if(housePower.on("grounds"))marker.color.lerp(color.setHex(0xd9b587),dusk*.65);
    reflectingWater.step(dt,false);
  };
}
