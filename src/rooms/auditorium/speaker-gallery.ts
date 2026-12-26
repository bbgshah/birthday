import type {PlantReflective} from "./plant-finishes";
import {cableSleeveColors,cableSleevePose} from "./cable-identification.ts";
import { plantShell } from "./plant";
import { buildSwitchgear } from "./switchgear";
import { buildPowerPanel } from "./power-panel";
import type { Interact } from "../mansion/kit";
import * as T from "three";
import { wiring, cableRadius } from "./gallery-wiring";
import { backstage } from "./backstage";
import { west, entry, landing } from "./backstage-route";
import { AUDITORIUM as A, DECK_Y, WALL } from "./layout";
import silverMap from "../../assets/brushed-silver.png?url";
import { bindPlantReflections } from "./plant-reflection";
import { rearWall, rearTrack, guardX, outerX, aisleX, rightStair, linkLeft, links, decks, flights, stair, north, south, roof } from "./service-route";
import { rails } from "./studio/objects";
import { simple, motionFrame, soft } from "./studio/motion";
import { housePower } from "../mansion/power";
import { plates, wallBays } from "./gallery-trim";
import { Shell, sweep, tex, tubeIndex } from "./gallery-kit";
import { galleryBake, type Box } from "./gallery-light";
import { KEYS, cabinetGeometry, cabinetMaterials, glandSide, glandTip, rigGeometry } from "./gallery-speaker";

// Tints follow the auditorium palette (wall, timber, deck, brass) lifted a little for the baked-only gallery.
const WALL_C = 0x533128, BASE = 0x503024, CEIL = 0x4b3028, DECK = 0xb7c3ce, UNDER = 0x482e25;
const BRASS = 0xf0b070, NICKEL = 0xb4c2cd, STEEL = 0xc8ccd2, DARK = 0x7a828a;
type Rect = [number, number, number, number];

function cut(r: Rect, h: Rect): Rect[] {
  const [l, rr, t, b] = r, [hl, hr, ht, hb] = h;
  if (hr <= l || hl >= rr || hb <= t || ht >= b) return [r];
  const out: Rect[] = [];
  if (ht > t) out.push([l, rr, t, ht]);
  if (hb < b) out.push([l, rr, hb, b]);
  const mt = Math.max(t, ht), mb = Math.min(b, hb);
  if (hl > l) out.push([l, hl, mt, mb]);
  if (hr < rr) out.push([hr, rr, mt, mb]);
  return out;
}
const subtract = (r: Rect, holes: Rect[]) => holes.reduce<Rect[]>((list, h) => list.flatMap(x => cut(x, h)), [r]);

export function galleryShell(small:boolean,brushedFinish?:T.Texture) {
  const t = tex(), shell = new Shell();
  const timber = shell.material(t.wood), plateSteel = shell.material(t.deck), metal = shell.material(t.steel), plain = shell.material();
  const finish=brushedFinish??new T.TextureLoader().load(silverMap);
  finish.wrapT=T.RepeatWrapping;
  const hardware=shell.material(finish);
  hardware.userData.brushed=true;
  const lampMat = new T.MeshBasicMaterial({ color: 0xffe8c0 });
  const cloth=shell.material(t.cloth), identify=plates(shell,small);
  const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
  // A single U-shaped soffit over the side runs and rear bypass. Butt the
  // corners together, leaving the steep stair flight outside its footprint.
  const soffit=7.92, east=outerX+.23;
  for(const z of [north,south]){
    shell.box(metal,STEEL,(linkLeft+east)/2,soffit+.05,z,east-linkLeft,.1,1.66);
    for(const x of [linkLeft+.2,-30,-24,-18,-12,-6,aisleX]){
      const overReturn=x<-33 && z===south;
      const top=overReturn?roof-.127:x>=-33&&x<=-9?roof-.133:15.52;
      const anchor=z===north?z+.4:z-.4;
      shell.pin(hardware,STEEL,x,(soffit+.1+top)/2,anchor,"y",.033,top-soffit-.1,8);
    }
  }
  shell.box(metal,STEEL,aisleX,soffit+.05,A.z,1.66,.1,south-north-1.66);
  for(const z of [stair,rightStair])
    shell.box(metal,STEEL,-19.5,15.46,z,24,.12,.5);
  function lamp(x: number, y: number, z: number, mount=soffit) {
    shell.lamp(x, y, z);
    // Suspended brass channel with inset diffuser, folded edges and suspension wires.
    shell.box(metal, DARK, x,y+.034,z,.98,.066,.182);
    shell.box(lampMat, 0xffffff,x,y-.001,z,.87,.013,.13);
    for(const side of [-1,1]){
      shell.box(metal, BRASS,x,y+.014,z+side*.086,.99,.054,.014);
      const end=x+side*.39;
      shell.pin(hardware,STEEL,end,(mount+y+.068)/2,z,"y",.014,mount-y-.068,8);
      shell.pin(hardware,BRASS,end,y+.078,z,"y",.021,.028,8);
      shell.pin(hardware,NICKEL,end,mount,z,"y",.037,.019,8);
    }
  }

  const movers = rails.map((rail, i) => ({ ...rail, i })).filter(r => r.travel).map(r => {
    const rear = r.axis === "z", upper = r.home.y > A.height;
    return { ...r, home:rear?{...r.home,x:rearTrack}:r.home, rear, upper, side: rear ? 1 : Math.sign(r.home.z - A.z) || 1 };
  });
  const occluders: Box[] = [[A.x1, A.x2, 11.99, 12.03, A.z1, A.z2]];
  const holes: Rect[] = movers.filter(m => m.upper).map(m =>
    [m.home.x - m.travel - .5, m.home.x + m.travel + .5, m.home.z - .36, m.home.z + .36]);

  // ---- Walkways: steel plate, silver fascia and a dark soffit; the ceiling deck opens around each overhead rail ----
  for (const [l, r, tz, bz, y] of decks) {
    const pieces = y === roof ? subtract([l, r, tz, bz], holes) : [[l, r, tz, bz] as Rect];
    for (const [a, b, c, d] of pieces) {
      shell.floor(plateSteel, DECK, a, b, c, d, y - .003, true, 1.15, 1.4);
      shell.floor(plain, UNDER, a, b, c, d, y - .133, false, 2.5);
      occluders.push([a, b, y - .133, y - .003, c, d]);
    }
    for (const z of [tz, bz]) shell.box(hardware, STEEL, (l + r) / 2, y - .068, z, r - l, .13, .02);
    for (const x of [l, r]) shell.box(hardware, STEEL, x, y - .068, (tz + bz) / 2, .02, .13, bz - tz);
    for (const z of [tz, bz]) shell.box(metal, BRASS, (l + r) / 2, y - .004, z, r - l, .008, .026);
  }
  for (const [x1, x2, z1, z2] of holes) {
    const y = roof;
    shell.wall(plain, 0x303338, "x", x1, z1, z2, y - .133, y - .003, 1);
    shell.wall(plain, 0x303338, "x", x2, z1, z2, y - .133, y - .003, -1);
    shell.wall(plain, 0x303338, "z", z1, x1, x2, y - .133, y - .003, 1);
    shell.wall(plain, 0x303338, "z", z2, x1, x2, y - .133, y - .003, -1);
    for (const z of [z1, z2]) shell.box(metal, BRASS, (x1 + x2) / 2, y + .004, z, x2 - x1 + .03, .014, .03);
    for (const x of [x1, x2]) shell.box(metal, BRASS, x, y + .004, (z1 + z2) / 2, .03, .014, z2 - z1);
  }
  shell.floor(plateSteel, DECK, A.x1, A.x2, A.z1, A.z2, 12.026, true, 2.4, .9);

  // ---- Stairs ----
  for (const { start, end, low, high, count, z:stair } of flights) {
    const run = (start - end) / count, rise = (high - low) / count, ang = -Math.atan2(high - low, start - end);
    for (let i = 0; i < count; i++) {
      const x = start - run * (i + .5), y = low + rise * (i + 1);
      // Each exposed face belongs to one part. A solid nosing replaces the
      // leading edge of the tread instead of sharing its face with the riser.
      const front=x+run/2, nose=.045, cap=.055;
      shell.box(plateSteel, DECK, x-nose/2, y-cap/2, stair, run-nose, cap, 2);
      shell.box(hardware, STEEL, front-nose/2, y-cap/2, stair, nose, cap, 2);
      shell.box(metal, DARK, front-.024, y-(rise+cap)/2, stair, .032, rise-cap, 1.99);
      shell.box(lampMat, 0xffffff, front-.006, y-.071, stair, .009, .018, 1.9);
      if (i % 10 === 0) lamp(x, y + 2.4, stair,15.4);
      if (i % 4 === 0) for (const side of [-1, 1]) {
        const length=1.08-rise/2;
        shell.pin(hardware,STEEL,x,y+length/2,stair+side*.98,"y",.018,length,8);
      }
    }
    for (const side of [-1, 1]) {
      const z = stair + side * .98;
      shell.box(metal, DARK, (start + end) / 2, (low + high) / 2 - .14, stair + side * 1.0, Math.hypot(start - end, high - low), .26, .05, 0, 0, ang);
      shell.rod(hardware, STEEL, V(start, low + 1.08, z), V(end, high + 1.08, z), .024, small ? 6 : 10);
      shell.rod(hardware, STEEL, V(start, low + .54, z), V(end, high + .54, z), .012, 6);
    }
  }
  function rail(x:number,z:number,u:number,v:number,y:number,end=y) {
    const n=Math.ceil(Math.hypot(u-x,v-z)/1.25);
    for(let i=0;i<=n;i++){
      const t=i/n;
      shell.pin(hardware, STEEL, x+t*(u-x), y+t*(end-y)+.54, z+t*(v-z), "y", .019, 1.08, 6);
    }
    for(const h of [.09,.56,1.08])
      shell.rod(hardware,STEEL,V(x,y+h,z),V(u,end+h,v),h===1.08?.026:.015,6);
  }
  const h=DECK_Y;
  rail(outerX,north-1,outerX,south+1,h);
  rail(guardX,north+1,guardX,south-1,h);
  for(const {side,start,end,l,r,low,high} of links){
    const center=side<0?stair:rightStair, outer=end+side*2;
    rail(-16,center+side*.98,-14,center+side*.98,h);
    rail(-14,center+.98,-14,outer,h);
    rail(-16,center-side*.98,-16,outer,h);
    rail(linkLeft,outer,-16,outer,h);
    rail(-14,outer,outerX,outer,h);
    const run=end-start, mid=(end+start)/2;
    shell.box(metal,STEEL,(l+r)/2,(low+high)/2-.067,mid,r-l,.125,
      Math.hypot(run,high-low),-Math.atan((high-low)/run));
    for(const x of [l,r])rail(x,start,x,end,low,high);
    rail(l,end,l,end+side*2,h);
    rail(r,end,guardX,end,h);
    lamp((l+r)/2,6,end+side);
  }
  rail(-31,north,-9,north,roof);
  rail(-31,south,-9,south,roof);
  rail(-31,south,-31,rightStair-1,roof);
  rail(-9,north,-9,south,roof);
  rail(-33,stair-1,-33,entry,roof);
  rail(-33,entry+landing,-33,rightStair+1,roof);
  rail(-31,stair+1,-31,north,roof);
  for(const [l,r,t,b] of holes){
    for(const z of [t,b])rail(l,z,r,z,roof);
    for(const x of [l,r])rail(x,t,x,b,roof);
  }
  for (const z of [north, south]) for (let x = -28; x <= 2; x += 4) lamp(x, 6.12, z);
  for (let z = north; z < south; z += 4) {
    lamp(aisleX, 6, z);
    for (let x = -32; x < -8; x += 5) lamp(x, 15, z,15.52);
  }
  lamp(-7, 2.7, north,DECK_Y-.133);

  // ---- Enclosure: timber lined, with battens and brass bands like the hall walls ----
  const wallN = stair - 1.15 + .08, wallS = rightStair + 1.07, wallW = west, wallE = east, top = 15.52, bottom = -.21;
  shell.wall(timber, WALL_C, "z", wallN, wallW, wallE, bottom, top, 1);
  shell.wall(timber, WALL_C, "z", wallS, wallW, wallE, bottom, top, -1);
  shell.wall(timber, WALL_C, "x", wallW, wallN, wallS, bottom, top, 1);
  shell.wall(timber, WALL_C, "x", wallE, wallN, wallS, bottom, top, -1);
  shell.floor(timber, CEIL, wallW, wallE, wallN, wallS, top, false, 2.4);
  shell.floor(plateSteel, DECK, wallW, wallE, wallN, wallS, bottom, true, 2.4);
  // Sealed rear service plenum separates the complete carriage travel from
  // the moving lift and both approaches. Each end returns to the hall wall.
  const length=A.z2-A.z1+.4;
  shell.box(timber,WALL_C,rearWall-.06,6,A.z,.12,12,length);
  for(const z of [A.z1-.14,A.z2+.14])
    shell.box(timber,WALL_C,(rearWall-.12+A.x2)/2,6,z,rearWall-.12-A.x2,12,.12);
  occluders.push([rearWall-.12,rearWall,0,12,A.z-length/2,A.z+length/2]);
  wallBays(shell,timber,metal,cloth,wallW,wallE,wallN,wallS,small);
  const step = small ? .9 : .45, mid = (top + bottom) / 2, tall = top - bottom;
  for (let x = wallW + step; x < wallE; x += step) {
    shell.box(timber, BASE, x, mid, wallN + .014, .05, tall, .026);
    shell.box(timber, BASE, x, mid, wallS - .014, .05, tall, .026);
  }
  for (let z = wallN + step; z < wallS; z += step) {
    shell.box(timber, BASE, wallW + .014, mid, z, .026, tall, .05);
    shell.box(timber, BASE, wallE - .014, mid, z, .026, tall, .05);
  }
  for (const y of [1.1, DECK_Y + 1.1, roof + 1.1]) {
    shell.box(metal, BRASS, (wallW + wallE) / 2, y, wallN + .03, wallE - wallW, .022, .018);
    shell.box(metal, BRASS, (wallW + wallE) / 2, y, wallS - .03, wallE - wallW, .022, .018);
    shell.box(metal, BRASS, wallW + .03, y, (wallN + wallS) / 2, .018, .022, wallS - wallN);
    shell.box(metal, BRASS, wallE - .03, y, (wallN + wallS) / 2, .018, .022, wallS - wallN);
  }

  // ---- Rails, wall channels, portal frames, vents and cable runs ----
  const loom=wiring(shell,hardware,plain,small);
  const anchors: T.Vector3[] = [], alongs: T.Vector3[] = [];
  const nLouvre = small ? 5 : 9, cableR = cableRadius;
  for (const m of movers) {
    const p = m.home, tr = m.travel, rear = m.rear, upper = m.upper;
    const u0 = rear ? p.z : p.x, c0 = rear ? p.x : p.z;
    const s = upper ? -1 : m.side;
    identify(m.i,rear,upper,m.side,p.x,p.y,p.z);
    const P = (u: number, y: number, c: number): [number, number, number] => rear ? [c, y, u] : [u, y, c];
    const boxA = (mat: T.Material, tint: number, u: number, y: number, c: number, lu: number, h: number, lc: number, tilt = 0) =>
      shell.box(mat, tint, ...P(u, y, c), rear ? lc : lu, h, rear ? lu : lc, rear ? 0 : tilt, 0, rear ? tilt : 0);
    const pinA = (mat: T.Material, tint: number, u: number, y: number, c: number, dir: "u" | "y" | "c", r: number, len: number) =>
      shell.pin(mat, tint, ...P(u, y, c), dir === "y" ? "y" : (dir === "u") === rear ? "z" : "x", r, len, 6);
    const yR = p.y + (upper ? .38 : .49), L = 2 * tr + .6;
    // Vent grille on the gallery side of the hall opening.
    if (upper) {
      const yS = 12.026;
      boxA(plain, 0x15161a, u0, yS + .006, c0, L, .016, .53);
      for (const k of [-1, 1]) boxA(metal, BRASS, u0, yS + .012, c0 + k * .279, L + .06, .02, .028);
      for (const k of [-1, 1]) boxA(metal, BRASS, u0 + k * (L / 2 + .014), yS + .012, c0, .028, .02, .586);
      for (let k = 0; k < nLouvre; k++) boxA(metal, STEEL, u0, yS + .024, c0 - .215 + k * .43 / (nLouvre - 1), L - .05, .004, .034, .6);
    } else {
      const cf = rear ? rearWall : s < 0 ? A.z1 - WALL : A.z2 + WALL, cv = cf + s * .008;
      boxA(plain, 0x15161a, u0, p.y, cv, L, .53, .014);
      for (const k of [-1, 1]) boxA(metal, BRASS, u0, p.y + k * .279, cv + s * .006, L + .06, .028, .02);
      for (const k of [-1, 1]) boxA(metal, BRASS, u0 + k * (L / 2 + .014), p.y, cv + s * .006, .028, .586, .02);
      for (let k = 0; k < nLouvre; k++) boxA(metal, STEEL, u0, p.y - .215 + k * .43 / (nLouvre - 1), cv + s * .014, L - .05, .034, .004, .6);
      // Wall channel, brass edges and bolts carry the rails.
      boxA(metal, STEEL, u0, yR, cf + s * .025, 2 * tr + .9, .1, .05);
      for (const k of [-1, 1]) boxA(metal, BRASS, u0, yR + k * .056, cf + s * .025, 2 * tr + .9, .012, .054);
      for (let u = u0 - tr - .35; u <= u0 + tr + .36; u += .5) pinA(hardware, NICKEL, u, yR, cf + s * .053, "c", .014, .01);
      for (const e of [-1, 1]) {
        const far = c0 + s * .1625, near = cf + s * .05;
        boxA(metal, STEEL, u0 + e * (tr + .235), yR, (far + near) / 2, .02, .09, Math.abs(far - near));
      }
    }
    for (const k of [-1, 1]) {
      const c=c0+k*.12;
      boxA(metal,DARK,u0,yR,c,2*tr+.44,.055,.038);
      boxA(metal,STEEL,u0,yR+.029,c,2*tr+.44,.009,.046);
      // Round running surface, oil groove and captive end bumpers.
      pinA(hardware,NICKEL,u0,yR-.027,c,"u",.009,2*tr+.4);
      boxA(metal,BRASS,u0,yR,c+k*.021,2*tr+.4,.006,.004);
      for(const sign of [-1,1]){
        const end=u0+sign*(tr+.195);
        boxA(plain,0x282529,end,yR+.048,c,.027,.031,.039);
        pinA(hardware,BRASS,end,yR+.067,c,"y",.009,.008);
      }
    }
    // Motor casing, reduction gear, indexing bands and cable strain relief.
    const motor=u0-tr-.228;
    boxA(metal,DARK,motor,yR+.072,c0,.142,.134,.16);
    pinA(hardware,NICKEL,motor,yR+.072,c0,"c",.058,.198);
    for(const side of [-1,1]){
      pinA(hardware,BRASS,motor,yR+.072,c0+side*.103,"c",.032,.014);
      pinA(plain,0x161719,motor,yR+.072,c0+side*.112,"c",.016,.008);
    }
    if(!small)for(let f=-3;f<=3;f++)boxA(metal,STEEL,motor+f*.018,yR+.144,c0,.006,.012,.135);
    for (const e of [-1, 1]) {
      const uE = u0 + e * (tr + .235);
      for (const k of [-1, 1]) pinA(hardware, NICKEL, uE + e * .016, yR, c0 + k * .12, "u", .012, .012);
      if (!upper) continue;
      boxA(metal, STEEL, uE, yR, c0, .02, .09, .6);
      for (const k of [-1, 1]) {
        const cp = c0 + k * .285, yB = 12.03;
        pinA(hardware, NICKEL, uE, (yB + yR - .045) / 2, cp, "y", .014, yR - .045 - yB);
        pinA(hardware, NICKEL, uE, yB + .004, cp, "y", .04, .008);
        shell.rod(hardware, NICKEL, V(...P(uE, yR - .25, cp)), V(...P(uE + e * .2, yB, cp)), .008, 6);
      }
    }
    const a = V(...P(u0 + tr + .3, yR + .07, c0 + s * .22));
    loom.branch(a,rear,upper,m.side);
    anchors.push(a);
    alongs.push(V(...P(-1,0,0)));
  }
  const body=cabinetGeometry(small), cabMats=cabinetMaterials();
  backstage(shell,body,cabMats,plateSteel,metal,hardware,lampMat,loom,identify.plate,occluders);
  plantShell(shell,plateSteel,metal,hardware,plain,lampMat,small,occluders);
  return { plateSteel, metal, hardware, shell, lampMat, movers, anchors, alongs, occluders, cableR, body, cabMats };
}

export function buildGallery(parent:T.Group,interact:Interact) {
  const small=simple(), root=new T.Group();
  const {plateSteel,shell,lampMat,movers,anchors,alongs,cableR,body,cabMats,metal,hardware}=galleryShell(small);
  metal.combine=T.MixOperation;
  metal.reflectivity=.035;
  plateSteel.combine=T.MixOperation;
  plateSteel.reflectivity=.025;
  hardware.combine=T.MixOperation;
  hardware.reflectivity=.09;
  const bake=galleryBake(small,shell.vertexCount(),movers.length);
  shell.flush(root,bake?.vertices);
  const V=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
  root.name="B • Speaker gallery";
  root.userData.galleryLighting=bake?"file":"fallback";
  parent.add(root);
  const silver=new T.MeshBasicMaterial({color:0xbcc6cb,combine:T.MixOperation,reflectivity:.045});
  const reflected:PlantReflective[]=[plateSteel,metal,hardware,silver];
  buildPowerPanel(root,interact,{silver});
  const instruments=buildSwitchgear(root,interact,small,reflected);
  const reflections=bindPlantReflections(reflected);
  root.userData.setReflectionMode=reflections.setMode;

  // ---- Moving cabinets: instanced parts, trolleys and one flexible lead per speaker ----
  const dynamic: T.InstancedMesh[] = [];
  function instances(parts:ReturnType<typeof cabinetGeometry>,count:number) {
    const meshes:T.InstancedMesh[]=[];
    for(const key of KEYS){
      const geo=parts[key];
      if(!geo)continue;
      const mesh=new T.InstancedMesh(geo,cabMats[key],count);
      mesh.frustumCulled=false;
      root.add(mesh);
      meshes.push(mesh);
      dynamic.push(mesh);
    }
    return meshes;
  }
  const cabinets=instances(body,movers.length);
  const counts=[0,0];
  const slot=movers.map(m=>counts[Number(m.upper)]++);
  const rigs=[instances(rigGeometry(.49,false,small),counts[0]),
              instances(rigGeometry(.38,true,small),counts[1])];
  const quats = movers.map(m => {
    const x = m.upper ? V(1, 0, 0) : m.rear ? V(0, 0, 1) : V(-m.side, 0, 0);
    const y = m.upper ? V(0, 0, 1) : V(0, 1, 0);
    const z = m.upper ? V(0, -1, 0) : m.rear ? V(-1, 0, 0) : V(0, 0, -m.side);
    return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
  });
  const tipUp = glandTip(true), tipSide = glandTip(false), sideUp = glandSide(true), sideSide = glandSide(false);
  const lats = movers.map((m, j) => (m.upper ? sideUp : sideSide).clone().applyQuaternion(quats[j]));
  const tips = movers.map((m,j) => (m.upper ? tipUp : tipSide).clone().applyQuaternion(quats[j]));

  const segs = small ? 14 : 28, radial = small ? 7 : 10, ring = radial + 1, rings = segs + 1, per = rings * ring;
  const cablePos = new Float32Array(movers.length * per * 3), cableNor = new Float32Array(movers.length * per * 3);
  const cableIdx: number[] = [];
  const stride = tubeIndex(rings, radial);
  movers.forEach((_, j) => {
    for (const v of stride) cableIdx.push(v + j * per);
  });
  const cableGeo = new T.BufferGeometry();
  const posAttr = new T.BufferAttribute(cablePos, 3).setUsage(T.DynamicDrawUsage);
  const norAttr = new T.BufferAttribute(cableNor, 3).setUsage(T.DynamicDrawUsage);
  cableGeo.setAttribute("position", posAttr);
  cableGeo.setAttribute("normal", norAttr);
  cableGeo.setIndex(new T.BufferAttribute(cableIdx.length > 65535 ? new Uint32Array(cableIdx) : new Uint16Array(cableIdx), 1));
  const cableLight = new T.BufferAttribute(new Float32Array(cablePos.length), 3).setUsage(T.DynamicDrawUsage);
  cableGeo.setAttribute("color", cableLight);
  const cable = new T.Mesh(cableGeo, cabMats.cable);
  cable.frustumCulled = false;
  root.add(cable);
  // Two matching identification sleeves at each cable end. All 132
  // pieces share one geometry/material and follow the actual spline.
  const sleeveMaterial=new T.MeshBasicMaterial({vertexColors:true});
  const sleeves=new T.InstancedMesh(new T.CylinderGeometry(cableR*1.18,cableR*1.18,.031,small?7:10),sleeveMaterial,movers.length*4);
  sleeves.frustumCulled=false;sleeves.name="Cable termination ID sleeves";root.add(sleeves);
  const sleevePos=new T.Vector3(),sleeveDirection=new T.Vector3(),sleeveQ=new T.Quaternion(),sleeveColor=new T.Color();

  const pts = Array.from({ length: rings }, () => new T.Vector3());
  const up = V(0, 1, 0), pos = new T.Vector3(), tip = new T.Vector3(), c1 = new T.Vector3(), c2 = new T.Vector3(), mat = new T.Matrix4();
  const shade = new T.Color();
  const unit = V(1, 1, 1), swings = movers.map(() => 0), lasts = movers.map(m => m.home[m.axis]);
  // Permanent cut lengths by patch number. Roof loops have less clearance
  // between the trolley and the grilles than the wall runs have above the deck.
  const drops=movers.map(m=>(m.upper?.27:.48)+(m.upper?.17:.34)*((m.i*23)%43)/42);
  const positionViews=movers.map((_,i)=>cablePos.subarray(i*per*3,(i+1)*per*3));
  const normalViews=movers.map((_,i)=>cableNor.subarray(i*per*3,(i+1)*per*3));
  const materials=Object.values(cabMats), base=materials.map(m=>m.color.clone());
  let last = -1, first=true, powered:boolean|undefined;
  return (visible: boolean) => {
    root.visible = visible;
    if (!visible) return;
    reflections.refresh();
    if(first){
      let scene:T.Object3D=root;
      while(scene.parent)scene=scene.parent;
      scene.userData.prepareGallery?.(root);
    }
    const now = performance.now(), dt = Math.min(.05, (now - last) / 1000);
    if (now - last < (small ? 16 : 10)) return;
    last = now;
    const f = motionFrame(), power = housePower.on("auditorium"), reduce = soft();
    instruments(now,f,reduce);
    if(powered!==power){
      powered=power;
      shell.mats.forEach(m => m.color.setScalar(power ? 1 : .12));
      lampMat.color.setHex(power ? 0xffe8c0 : 0x2a2620);
      materials.forEach((m, i) => m.color.copy(base[i]).multiplyScalar(power ? 1 : .12));
      sleeveMaterial.color.setScalar(power?1:.12);
      reflections.setPower(power);
    }
    let dirty=false, moved=false;
    movers.forEach((m, j) => {
      const x = m.rear ? m.home.x : f[m.i * 3], y = f[m.i * 3 + 1], z = f[m.i * 3 + 2];
      const value=m.rear?z:x;
      const changed=first || Math.abs(value-lasts[j])>=.0001;
      if(!changed && Math.abs(swings[j])<.0001)return;
      dirty=true;
      pos.set(x, y, z);
      if(changed){
        moved=true;
        mat.compose(pos, quats[j], unit);
        shade.setScalar(bake?.rail(j,.5+(value-m.base)/(2*m.travel)) ?? .83);
        cableLight.array.fill(shade.r, j*per*3, (j+1)*per*3);
        for (const mesh of cabinets) { mesh.setMatrixAt(j, mat); mesh.setColorAt(j, shade); }
        for (const mesh of rigs[Number(m.upper)]) { mesh.setMatrixAt(slot[j], mat); mesh.setColorAt(slot[j], shade); }
      }
      // Service loop sways as the trolley runs, then settles.
      swings[j] = small || reduce ? 0 : Math.max(-.2, Math.min(.2, (swings[j] + value - lasts[j]) * Math.exp(-dt * 4)));
      lasts[j] = value;
      tip.copy(tips[j]).add(pos);
      const a = anchors[j], lat = lats[j], span = a.distanceTo(tip), slack = 1 - Math.min(1, span / (2 * m.travel + .9));
      const drop=drops[j]*(.68+.55*slack);
      c1.copy(a).addScaledVector(alongs[j], .12+.18*(1-slack))
        .addScaledVector(up,-drop*1.56).addScaledVector(lat,.24+swings[j]*.6);
      c2.copy(tip).addScaledVector(up,m.upper?-.18*drop:-.64*drop)
        .addScaledVector(lat,.42+swings[j]);
      for (let k = 0; k < rings; k++) {
        const u = k / segs, w = 1 - u, b0 = w * w * w, b1 = 3 * w * w * u, b2 = 3 * w * u * u, b3 = u * u * u;
        pts[k].set(
          b0 * a.x + b1 * c1.x + b2 * c2.x + b3 * tip.x,
          b0 * a.y + b1 * c1.y + b2 * c2.y + b3 * tip.y,
          b0 * a.z + b1 * c1.z + b2 * c2.z + b3 * tip.z);
      }
      sweep(pts, cableR, radial, positionViews[j], normalViews[j]);
      const colors=cableSleeveColors(m.i);
      const intensity=bake?.rail(j,.5+(value-m.base)/(2*m.travel))??.83;
      for(let end=0;end<2;end++)for(let band=0;band<2;band++){
        const index=j*4+end*2+band;
        if(cableSleevePose(pts,.045+band*.046,!!end,sleevePos,sleeveDirection)){
          sleeveQ.setFromUnitVectors(up,sleeveDirection);
          mat.compose(sleevePos,sleeveQ,unit);sleeves.setMatrixAt(index,mat);
          if(changed)sleeves.setColorAt(index,sleeveColor.setHex(colors[band]).multiplyScalar(intensity));
        }
      }
    });
    first=false;
    if(!dirty)return;
    if(moved){
      for (const mesh of dynamic) {
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
      cableLight.needsUpdate=true;
      if(sleeves.instanceColor)sleeves.instanceColor.needsUpdate=true;
    }
    sleeves.instanceMatrix.needsUpdate=true;
    posAttr.needsUpdate = norAttr.needsUpdate = true;
  };
}
