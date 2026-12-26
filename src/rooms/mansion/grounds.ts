import * as THREE from "three";
import { cylG, rboxG } from "../auditorium/prop";
import { paint, rng } from "../auditorium/tex";
import { LIFT } from "./basement";
import { GROUNDS } from "./layout";
import type { Kit } from "./kit";
import { generateGroundMaps, groundMapSize, lawnMacroTint } from "./ground-surface.ts";
import { isMobileScreen } from "../../video-render";

export function buildGrounds({ batch, block, materials: m, column }: Kit, root:THREE.Group) {
  const random = rng(291);
  const size=groundMapSize(isMobileScreen(navigator));
  function groundMaps(kind:"turf"|"aggregate",sx:number,sy:number){
    const data=generateGroundMaps(size,kind);
    const texture=(pixels:Uint8ClampedArray,srgb:boolean)=>{
      const t=paint(size,size,(c,w,h)=>{
        const image=c.createImageData(w,h);image.data.set(pixels);c.putImageData(image,0,0);
      },srgb);
      t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(sx,sy);return t;
    };
    return {color:texture(data.pixels,true),linear:texture(data.linear,false)};
  }
  const turf=groundMaps("turf",32,23),aggregate=groundMaps("aggregate",1,1);
  const leafNoise = rng(9813);
  const leaves = paint(256,256,(c,w,h) => {
    c.fillStyle="#939c80"; c.fillRect(0,0,w,h);
    for(let i=0;i<2800;i++) {
      const x=leafNoise()*w, y=leafNoise()*h;
      c.fillStyle = ["#99aa77","#dbdfaa","#768264","#c6d493"][i%4];
      c.beginPath();
      c.ellipse(x,y,3+leafNoise()*6,1.6+leafNoise()*2,leafNoise()*Math.PI,0,Math.PI*2);
      c.fill();
    }
  });
  const grass = new THREE.MeshStandardMaterial({ map:turf.color,roughnessMap:turf.linear,bumpMap:turf.linear,bumpScale:.011,roughness:.98,vertexColors:true });
  const granite = new THREE.MeshStandardMaterial({ map:aggregate.color,roughnessMap:aggregate.linear,bumpMap:aggregate.linear,bumpScale:.011,roughness:.91 });
  const foliage = [0x193f30, 0x365138, 0x506943, 0x66764b].map(color => new THREE.MeshStandardMaterial({ color, map:leaves, roughness: 1 }));
  const bark = new THREE.MeshStandardMaterial({ color: 0x574333, map:m.walnut.map, bumpMap:m.walnut.bumpMap, bumpScale:.035, roughness: .96 });
  const petals = [0xc98177, 0xb77e91, 0xe5c3a3].map(color => new THREE.MeshStandardMaterial({ color, roughness: .8 }));
  const { x1, x2, z1, z2 } = GROUNDS;
  const lawnPanels = [
    [x1 - 2, LIFT.x1, z1 - 2, z2 + 2],
    [LIFT.x2, x2 + 2, z1 - 2, z2 + 2],
    [LIFT.x1, LIFT.x2, z1 - 2, LIFT.z1],
    [LIFT.x1, LIFT.x2, LIFT.z2, z2 + 2],
  ];
  for (const [left, right, back, front] of lawnPanels) {
    const lawn = new THREE.PlaneGeometry(right-left,front-back,Math.ceil((right-left)/2.8),Math.ceil((front-back)/2.8));
    const uv=lawn.getAttribute("uv"),pos=lawn.getAttribute("position"),colors=new Float32Array(pos.count*3);
    for(let i=0;i<uv.count;i++){
      const wx=(left+right)/2+pos.getX(i),wz=(back+front)/2-pos.getY(i);
      uv.setXY(i,(wx-x1)/(x2-x1),(z2-wz)/(z2-z1));
      const tint=lawnMacroTint(wx,wz);
      colors.set([tint,tint,tint],i*3);
    }
    lawn.setAttribute("color",new THREE.BufferAttribute(colors,3));
    const mesh=new THREE.Mesh(lawn,grass);
    mesh.name="Variable turf";
    mesh.position.set((left+right)/2,-.045,(back+front)/2);
    mesh.rotation.x=-Math.PI/2;
    root.add(mesh);

  }

  // Curved arrival drive, rear walk, and stone paving outside the entrance.
  const drive = new THREE.RingGeometry(8.8, 13.1, 72);
  const driveUV=drive.getAttribute("uv");
  for(let i=0;i<driveUV.count;i++)driveUV.setXY(i,driveUV.getX(i)*26.2/1.2,driveUV.getY(i)*26.2/1.2);
  batch.add(drive, granite, [18, -.023, 30], [-Math.PI / 2, 0, 0]);
  batch.add(rboxG(6.5, .045, 3.6, .02), m.stone, [18, -.025, 21]);
  batch.add(rboxG(3.2, .045, 2.1, .02), m.stone, [14, -.024, -10.99]);
  const pad=rboxG(5,.045,3.7,.02).clone(),padUV=pad.getAttribute("uv");
  for(let i=0;i<padUV.count;i++)padUV.setXY(i,padUV.getX(i)*5/1.2,padUV.getY(i)*3.7/1.2);
  batch.add(pad,granite,[33.4,-.024,5.5]);pad.dispose();

  // Stone paths join the veranda and rear garden.
  batch.add(rboxG(2.5, .046, 9.6, .02), m.stone, [14, -.024, -15.7]);
  batch.add(rboxG(4.0, .046, 2.5, .02), m.stone, [16, -.024, -20.55]);
  batch.add(rboxG(2.85, .047, 8.9, .02), m.stone, [18, -.024, -24.95]);
  const crown = new THREE.IcosahedronGeometry(1, 1);
  // Vary the crown silhouette without opening seams at duplicated vertices.
  const positions = crown.getAttribute("position");
  for(let i=0;i<positions.count;i++) {
    const x=positions.getX(i), y=positions.getY(i), z=positions.getZ(i);
    const k=.93+.16*Math.sin(16*x+19*z+5*y)+.09*Math.cos(23*y+6*x);
    positions.setXYZ(i,k*x,k*y,k*z);
  }
  crown.computeVertexNormals();
  const tips = new THREE.IcosahedronGeometry(1,0);
  const tree = (x: number, z: number, scale: number) => {
    const f = batch.frame(x, 0, z, random() * 6.28);
    f.add(cylG(.105 * scale, .24 * scale, 2.6 * scale, 9), bark, [0, 1.3 * scale, 0]);
    for (let i = 0; i < 10; i++) {
      const a = i * 2.399, r = (.4 + random() * .9) * scale, y = (2.35 + random() * 1.95) * scale;
      f.rod([0, 1.5 * scale, 0], [Math.cos(a) * r, y, Math.sin(a) * r], .057 * scale, bark);
      for (let j=0;j<3;j++) {
        const b = a + j*2.1;
        f.add(tips,foliage[(i+j+1)%4],[Math.cos(a)*r+Math.cos(b)*r*.69,y+(.24+j*.16)*scale,Math.sin(a)*r+Math.sin(b)*r*.69],
          [a,b,0],[r*.49,.42*scale,r*.48]);
      }
      f.add(crown, foliage[i % 4], [Math.cos(a) * r, y, Math.sin(a) * r], [a, a, 0], [r * .83, scale, r]);
    }
    block(x, z, .55 * scale, .55 * scale, 0, 5 * scale);
  };
  for (let i = 0; i < 24; i++) tree(x1 + 2.8 + i * 3.15, z1 + 2 + random() * 2.3, .8 + random() * .6);
  for (let i = 0; i < 12; i++) tree(x2 - 2.7 - random() * 2.6, z1 + 5 + i * 5.3, .7 + random() * .5);
  for (let i = 0; i < 16; i++) tree(x1 + 4 + i * 2.0, 27 + (i % 3) * 4, .7 + random() * .6);
  // Frame the east garden view without blocking the walk out of the salon.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) tree(38 + i * 3.7, 5.5 + side * (3.85 + random() * 1.6), .85 + random() * .27);
  }
  const shrub = new THREE.IcosahedronGeometry(1, 2);
  const bloom = new THREE.OctahedronGeometry(1);
  for (const z of [23, -12.7]) for (let x = 5; x < 32; x += 1.15) {
    if (z < 0 ? x > 12 && x < 25.4 : Math.abs(x - 18) < 3.2) continue;
    const s = .42 + random() * .21;
    batch.add(shrub, foliage[Math.floor(random() * foliage.length)], [x, s * .7, z], [0, random(), 0], [s, s * .85, s * .84]);
    for (let i = 0; i < 7; i++) {
      const px=x+(random()-.5)*.88, py=.13+random()*.22, pz=z+.48+random()*.48;
      batch.rod([px-.04,0,pz],[px,py,pz],.006,foliage[0],4);
      for (let j=0;j<6;j++) {
        const t=j*Math.PI/3;
        batch.add(bloom,petals[i%3],[px+.046*Math.sin(t),py,pz+.046*Math.cos(t)],[.36,t,0],[.035,.017,.053]);
      }
      batch.add(bloom,m.limestone,[px,py+.013,pz],[0,0,0],.026);
    }
  }
  // Boundary walls with spear-top ironwork. Collision uses the same rectangle as the fence.
  const finial = new THREE.ConeGeometry(.048, .12, 6);
  const fence = (x: number, z: number, length: number, yaw: number) => {
    const f = batch.frame(x, 0, z, yaw);
    f.add(rboxG(length, .44, .35, .07), m.limestone, [0, .22, 0]);
    for (const y of [.6, 1.44]) f.rod([-length / 2, y, 0], [length / 2, y, 0], .04, m.steel);
    const rows = Math.floor(length / .36);
    for (let i = 0; i <= rows; i++) {
      const x = (i / rows - .5) * length;
      f.add(cylG(.016, .02, 1.18, 6), m.steel, [x, 1.02, 0]);
      f.add(finial, m.steel, [x, 1.67, 0]);
    }
    for (let i = -length / 2; i <= length / 2; i += 5.45) {
      f.add(rboxG(.39, 1.71, .39, .038), m.limestone, [i, .855, 0]);
      f.add(rboxG(.49, .12, .49, .028), m.trim, [i, 1.72, 0]);
    }
  };
  for (const z of [z1, z2]) fence((x1 + x2) / 2, z, x2 - x1, 0);
  for (const x of [x1, x2]) fence(x, (z1 + z2) / 2, z2 - z1, Math.PI / 2);

  // Rear reflecting pool and raised basin.
  const water = new THREE.MeshPhysicalMaterial({ color: 0x3d7775, roughness: .21, metalness: .37, clearcoat: 1 });
  const poolZ = 30;
  batch.add(cylG(2.5, 2.62, .32, 64), m.stone, [18, .15, poolZ]);
  batch.add(cylG(2.32, 2.32, .025, 64), water, [18, .298, poolZ]);
  batch.add(new THREE.TorusGeometry(2.38, .115, 10, 64), m.trim, [18, .32, poolZ], [-Math.PI / 2, 0, 0]);
  batch.add(cylG(.2, .35, 1.04, 20), m.stone, [18, .63, poolZ]);
  batch.add(cylG(.64, .24, .21, 36), m.stone, [18, 1.16, poolZ]);
  block(18, poolZ, 4.9, 4.9, 0, 1.5);
  for (const x of [12.4, 23.6]) column(x, -15.1, 0, 2.2, .18);
}
