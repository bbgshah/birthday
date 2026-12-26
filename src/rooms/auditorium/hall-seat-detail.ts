import * as THREE from "three";
import {roundedSeamPath,SEAT_SEAMS,stitches} from "./hall-detail-model.ts";

export function seatSeamGeometries(compact:boolean){
 const make=({w,h,r}:{w:number;h:number;r:number})=>{
  const path=roundedSeamPath(w,h,r,compact?4:7);
  const curve=new THREE.CurvePath<THREE.Vector3>();
  for(let i=0;i<path.length;i++){
   const a=path[i],b=path[(i+1)%path.length];
   curve.add(new THREE.LineCurve3(new THREE.Vector3(...a,0),new THREE.Vector3(...b,0)));
  }
  const welt=new THREE.TubeGeometry(curve,compact?44:72,.0023,compact?4:6,true);
  const pos:number[]=[],normal:number[]=[],uv:number[]=[],idx:number[]=[];
  for(const {point:[x,y],dir:[dx,dy]} of stitches(path,compact ? .020 : .013)){
   // The thread crosses the leather just outside the raised welt. Rotate
   // its longitudinal direction slightly to mimic a saddle stitch.
   const ox=dy,oy=-dx,cx=x+ox*.0046,cy=y+oy*.0046;
   const ax=dx*.0034+ox*.0015,ay=dy*.0034+oy*.0015;
   const bx=-dy*.00083,by=dx*.00083,n=pos.length/3;
   for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    pos.push(cx+u*ax+v*bx,cy+u*ay+v*by,.0008);normal.push(0,0,1);uv.push((u+1)/2,(v+1)/2);
   }
   idx.push(n,n+1,n+2,n,n+2,n+3);
  }
  const thread=new THREE.BufferGeometry();thread.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  thread.setAttribute("normal",new THREE.Float32BufferAttribute(normal,3));thread.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));thread.setIndex(idx);
  return {welt,thread};
 };
 return {cushion:make(SEAT_SEAMS.cushion),lumbar:make(SEAT_SEAMS.lumbar),head:make(SEAT_SEAMS.head)};
}
