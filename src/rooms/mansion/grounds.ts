import {CAMPUS_GATE,campusGateWallBlocks} from "./campus-layout.ts";
import {buildCampus} from "./campus";
import * as THREE from "three";
import { cylG, rboxG } from "../auditorium/prop";
import { paint, rng } from "../auditorium/tex";
import { LIFT } from "./basement";
import { GROUNDS } from "./layout";
import type { Kit,Interact } from "./kit";
import { wettableSurface } from "./wet-surfaces";
import { generateGroundMaps, groundMapSize, lawnMacroTint } from "./ground-surface.ts";
import { isMobileScreen } from "../../video-render";
import { buildGardenTrees, gardenTreeFinishes } from "./garden-trees";
import { buildGardenFountain } from "./garden-fountain";

export function buildGrounds(kit:Kit, root:THREE.Group,interact:Interact) {
  const {batch,block,materials:m,column}=kit;
  const pavers=wettableSurface(m.stone);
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
  const grass = new THREE.MeshStandardMaterial({ map:turf.color,roughnessMap:turf.linear,bumpMap:turf.linear,bumpScale:.011,roughness:.98,vertexColors:true,userData:{weatherSurface:"turf"} });
  const granite = new THREE.MeshStandardMaterial({ map:aggregate.color,roughnessMap:aggregate.linear,bumpMap:aggregate.linear,bumpScale:.011,roughness:.91,envMap:m.stone.envMap,envMapIntensity:.24,userData:{estateReflection:"floor",weatherSurface:"aggregate"} });
  const gravelBed=granite.clone();gravelBed.color.setHex(0x7b7467);gravelBed.envMap=null;gravelBed.envMapIntensity=0;
  delete gravelBed.userData.estateReflection;
  const treeFinishes=gardenTreeFinishes(isMobileScreen(navigator));
  const {foliage}=treeFinishes;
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
  // Narrow exposed gravel bedding just outside the original arrival
  // drive. The lawn and path collision planes retain their old height.
  for(const [inner,outer] of [[8.69,8.8],[13.1,13.21]]){
    const border=new THREE.RingGeometry(inner,outer,72);
    const uv=border.getAttribute("uv");
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*26.42/1.2,uv.getY(i)*26.42/1.2);
    batch.add(border,gravelBed,[18,-.039,30],[-Math.PI/2,0,0]);border.dispose();
  }
  function sideBedding(x:number,z:number,w:number,d:number){
    // Side strips leave joined ends exactly as authored.
    for(const sign of [-1,1]){
      const g=new THREE.BoxGeometry(.072,.014,d-.1);
      const uv=g.getAttribute("uv");
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.072/1.2,uv.getY(i)*(d-.1)/1.2);
      batch.add(g,gravelBed,[x+sign*(w/2+.036),-.039,z]);g.dispose();
    }
  }
  sideBedding(14,-15.7,2.5,9.6);sideBedding(18,-24.95,2.85,8.9);
  batch.add(rboxG(6.5, .045, 3.6, .02), pavers, [18, -.025, 21]);
  batch.add(rboxG(3.2, .045, 2.1, .02), pavers, [14, -.024, -10.99]);
  const pad=rboxG(5,.045,3.7,.02).clone(),padUV=pad.getAttribute("uv");
  for(let i=0;i<padUV.count;i++)padUV.setXY(i,padUV.getX(i)*5/1.2,padUV.getY(i)*3.7/1.2);
  batch.add(pad,granite,[33.4,-.024,5.5]);pad.dispose();

  // Stone paths join the veranda and rear garden.
  batch.add(rboxG(2.5, .046, 9.6, .02), pavers, [14, -.024, -15.7]);
  batch.add(rboxG(4.0, .046, 2.5, .02), pavers, [16, -.024, -20.55]);
  batch.add(rboxG(2.85, .047, 8.9, .02), pavers, [18, -.024, -24.95]);
  const setTreeDetail=buildGardenTrees(batch,block,random,treeFinishes,root);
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
  const fence = (x: number, z: number, length: number, yaw: number,gate=false) => {
    const f = batch.frame(x, 0, z, yaw);
    const half=gate?CAMPUS_GATE.width/2:0;
    const segments=gate?[[-length/2,-half],[half,length/2]]:[[-length/2,length/2]];
    for(const [a,b] of segments){
      f.add(rboxG(b-a,.44,.35,.07),m.limestone,[(a+b)/2,.22,0]);
      for(const y of [.6,1.44])f.rod([a,y,0],[b,y,0],.04,m.steel);
    }
    const rows = Math.floor(length / .36);
    for (let i = 0; i <= rows; i++) {
      const x = (i / rows - .5) * length;
      if(gate&&Math.abs(x)<half+.025)continue;
      f.add(cylG(.016, .02, 1.18, 6), m.steel, [x, 1.02, 0]);
      f.add(finial, m.steel, [x, 1.67, 0]);
    }
    for (let i = -length / 2; i <= length / 2; i += 5.45) {
      if(gate&&Math.abs(i)<half+.25)continue;
      f.add(rboxG(.39, 1.71, .39, .038), m.limestone, [i, .855, 0]);
      f.add(rboxG(.49, .12, .49, .028), m.trim, [i, 1.72, 0]);
    }
  };
  for (const z of [z1, z2]) fence((x1 + x2) / 2, z, x2 - x1, 0,z===z2);
  for (const x of [x1, x2]) fence(x, (z1 + z2) / 2, z2 - z1, Math.PI / 2);

  for(const b of campusGateWallBlocks())block((b.x1+b.x2)/2,(b.z1+b.z2)/2,b.x2-b.x1,b.z2-b.z1,0,1.8);
  const campus=buildCampus(kit,root,interact,{grass,paving:granite,gravel:gravelBed});
  const updateFountain=buildGardenFountain(root,kit,interact);
  for (const x of [12.4, 23.6]) column(x, -15.1, 0, 2.2, .18);
  return {setTreeDetail,updateFountain,campus};
}
