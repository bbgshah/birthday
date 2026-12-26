import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import {PAWN,KNIGHT,BISHOP,ROOK,QUEEN,KING} from "./chess-rules.ts";

// Club-size Staunton-inspired profiles. Each type shares a single
// instanced geometry across both sides, with compact radial tessellation.
export const PIECE_HEIGHTS=[0,.113,.166,.181,.146,.204,.219] as const;
export function chessPieceGeometry(kind:number,compact:boolean){
 const segments=compact?12:24,parts:THREE.BufferGeometry[]=[];
 const profile=(points:number[][])=>parts.push(new THREE.LatheGeometry(points.map(([r,y])=>new THREE.Vector2(r,y)),segments));
 const base=[[0,0],[.047,0],[.055,.008],[.056,.016],[.046,.024],[.039,.026],[.035,.034]];
 const body=[[.035,.034],[.027,.043],[.020,.068],[.021,.078],[.034,.083],[.037,.091],[.031,.096]];
 const stem=(height:number,radius=.030)=>[[.030,.096],[.021,.109],[.018,height-.030],[radius,height-.025],[radius,height-.018],[.029,height-.013]];
 if(kind===PAWN)profile([...base,[.026,.040],[.021,.064],[.031,.071],[.031,.076],[.027,.082],[.019,.083],[.026,.088],[.027,.097],[.019,.108],[0,.113]]);
 else if(kind===KNIGHT){
  profile([...base,[.033,.042],[.036,.052],[.039,.061],[.032,.070],[0,.070]]);
  // Distinct hand-carved horse silhouette with a projecting muzzle, not a
  // generic cone. Narrow front/back bevels catch light at close range.
  const s=new THREE.Shape(),points=[[-.029,.06],[-.031,.089],[-.016,.116],[-.021,.15],[-.018,.165],[-.004,.154],[.006,.164],[.012,.148],[.031,.135],[.042,.120],[.036,.107],[.011,.106],[.008,.09],[.026,.065]];
  s.moveTo(...points[0] as [number,number]);
  for(const p of points.slice(1))s.lineTo(...p as [number,number]);s.closePath();
  const horse=new THREE.ExtrudeGeometry(s,{depth:.034,bevelEnabled:true,bevelSize:.002,bevelThickness:.002,bevelSegments:compact?1:2,steps:1}).translate(0,0,-.017);
  horse.deleteAttribute("uv");horse.setAttribute("uv",new THREE.Float32BufferAttribute(new Float32Array(horse.getAttribute("position").count*2),2));parts.push(horse);
 }else if(kind===ROOK){
  profile([...base,[.037,.044],[.027,.057],[.027,.109],[.039,.118],[.043,.128],[.043,.139],[0,.139]]);
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3,g=new THREE.BoxGeometry(.022,.014,.017).rotateY(-a).translate(Math.cos(a)*.034,.139,Math.sin(a)*.034);parts.push(g);
  }
 }else if(kind===BISHOP){
  profile([...base,...body,...stem(.150),[.031,.142],[.033,.148],[.030,.154],[.013,.173],[0,.181]]);
  // Brass-dark engraved seam is represented by real narrow inset collar.
 }else if(kind===QUEEN){
  profile([...base,...body,...stem(.177),[.039,.164],[.042,.174],[.033,.184],[.023,.195],[.020,.199],[0,.204]]);
  for(let i=0;i<7;i++){
   const a=i*Math.PI*2/7,g=new THREE.SphereGeometry(.006,compact?6:10,compact?4:6).translate(Math.cos(a)*.034,.183,Math.sin(a)*.034);
   parts.push(g);
  }
 }else if(kind===KING){
  profile([...base,...body,...stem(.182),[.039,.168],[.041,.177],[.025,.190],[0,.194]]);
  parts.push(new THREE.BoxGeometry(.013,.035,.011).translate(0,.201,0),new THREE.BoxGeometry(.033,.011,.011).translate(0,.204,0));
 }else throw new RangeError("Unknown chess piece");
 const nonIndexed=parts.map(g=>g.index?g.toNonIndexed():g);
 const geometry=mergeGeometries(nonIndexed,false)!;
 for(const g of new Set([...parts,...nonIndexed]))g.dispose();
 geometry.computeBoundingSphere();return geometry;
}
