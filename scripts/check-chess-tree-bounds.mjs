// Verify the chosen footprint against the unchanged deterministic garden
// tree placement, including both canopy LODs and decorative leaf sprays.
import * as T from "three";
import {canopySample,leafSpray} from "../src/rooms/mansion/tree-detail.ts";
import {CHESS} from "../src/rooms/mansion/chess-layout.ts";
const rng=(seed)=>()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
const random=rng(291),p=new T.Vector3(),rot=new T.Euler(),yRot=new T.Quaternion(),axis=new T.Vector3(0,1,0);
const cache=new Map();
function crown(detail){
 if(cache.has(detail))return cache.get(detail);
 const g=new T.IcosahedronGeometry(1,detail),a=g.getAttribute("position"),v=[];
 for(let i=0;i<a.count;i++)v.push(...canopySample([a.getX(i),a.getY(i),a.getZ(i)]).position);
 g.dispose();cache.set(detail,v);return v;
}
function vertices(){
 return [...crown(1),...crown(2),...leafSpray(28,617).positions,...leafSpray(8,617).positions];
}
const crowns=vertices(),tips=[...crown(0),...leafSpray(5,661).positions];
let closest=Infinity,overlaps=0;
function tree(x,z,scale){
 const yaw=random()*6.28;
 yRot.setFromAxisAngle(axis,yaw);
 const relevant=x>=CHESS.x1-5&&x<=CHESS.x2+5&&z>=CHESS.z1-5&&z<=CHESS.z2+5;
 const box=(verts,pos,rotation,shape)=>{
  if(!relevant)return;
  rot.set(...rotation);
  const bounds=new T.Box3(),center=new T.Vector3(...pos),world=new T.Vector3(x,0,z);
  for(let i=0;i<verts.length;i+=3){
   p.set(verts[i]*shape[0],verts[i+1]*shape[1],verts[i+2]*shape[2]).applyEuler(rot)
    .add(center).applyQuaternion(yRot).add(world);
   bounds.expandByPoint(p);
  }
  if(bounds.max.y>=0&&bounds.min.y<=CHESS.height+.2&&bounds.max.x>=CHESS.x1-.15&&bounds.min.x<=CHESS.x2+.15){
   if(bounds.max.z<=CHESS.z1)closest=Math.min(closest,CHESS.z1-bounds.max.z);
   if(bounds.min.z>=CHESS.z2)closest=Math.min(closest,bounds.min.z-CHESS.z2);
   if(bounds.max.z>=CHESS.z1-.15&&bounds.min.z<=CHESS.z2+.15){overlaps++;console.log("canopy AABB overlaps clearance",x,z,bounds.min.toArray(),bounds.max.toArray());}
  }
 };
 for(let i=0;i<10;i++){
  const a=i*2.399,r=(.4+random()*.9)*scale,y=(2.35+random()*1.95)*scale,cx=Math.cos(a)*r,cz=Math.sin(a)*r;
  for(let j=0;j<3;j++){
   const b=a+j*2.1,tx=cx+Math.cos(b)*r*.69,tz=cz+Math.sin(b)*r*.69,ty=y+(.24+j*.16)*scale;
   box(tips,[tx,ty,tz],[a,b,0],[r*.49,.42*scale,r*.48]);
  }
  box(crowns,[cx,y,cz],[a,a,0],[r*.83,scale,r]);
 }
}
for(let i=0;i<24;i++)tree(-21+2.8+i*3.15,-38+2+random()*2.3,.8+random()*.6);
for(let i=0;i<12;i++)tree(57-2.7-random()*2.6,-38+5+i*5.3,.7+random()*.5);
for(let i=0;i<16;i++)tree(-21+4+i*2.0,27+(i%3)*4,.7+random()*.6);
for(const side of [-1,1])for(let i=0;i<4;i++)tree(38+i*3.7,5.5+side*(3.85+random()*1.6),.85+random()*.27);
console.log({closest,overlaps});
if(overlaps)process.exitCode=1;
