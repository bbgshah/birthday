import * as THREE from "three";
import {TILE,type Tile,type Ring} from "./model.ts";

// Original, view-independent contact approximation; not measured illumination.
// Keep terrain-following gradients in the existing single transparent batch.
type P={x:number;z:number};
type Triangle=[P,P,P];
type Bounds={x1:number;z1:number;x2:number;z2:number};
const CELL=8,EPS=1e-4,WIDTH=.92,EDGE_ALPHA=.48;
const distance=(a:P,b:P)=>Math.hypot(b.x-a.x,b.z-a.z);
const cross=(a:P,b:P,c:P)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
const mix=(a:P,b:P,t:number):P=>({x:Math.fround(a.x+(b.x-a.x)*t),z:Math.fround(a.z+(b.z-a.z)*t)});
function bounds(points:readonly P[]):Bounds{
  const b={x1:Infinity,z1:Infinity,x2:-Infinity,z2:-Infinity};
  for(const p of points){b.x1=Math.min(b.x1,p.x);b.x2=Math.max(b.x2,p.x);b.z1=Math.min(b.z1,p.z);b.z2=Math.max(b.z2,p.z)}
  return b;
}
function overlap(a:Bounds,b:Bounds){return a.x1<b.x2-EPS&&a.x2>b.x1+EPS&&a.z1<b.z2-EPS&&a.z2>b.z1+EPS}
class Grid<T>{
  private buckets=new Map<string,Set<T>>();
  private keys(b:Bounds){
    const out:string[]=[];
    for(let x=Math.floor(b.x1/CELL);x<=Math.floor(b.x2/CELL);x++)
      for(let z=Math.floor(b.z1/CELL);z<=Math.floor(b.z2/CELL);z++)out.push(x+","+z);
    return out;
  }
  put(b:Bounds,v:T){for(const k of this.keys(b)){let s=this.buckets.get(k);if(!s){s=new Set();this.buckets.set(k,s)}s.add(v)}}
  near(b:Bounds){const out=new Set<T>();for(const k of this.keys(b))for(const v of this.buckets.get(k)??[])out.add(v);return out}
}
function ringPoints(r:Ring){
  const out:P[]=[];
  for(let i=0;i+1<r.length;i+=2){const p={x:r[i]/10,z:r[i+1]/10};if(!Number.isFinite(p.x+p.z))return [];if(!out.length||distance(out[out.length-1],p)>EPS)out.push(p)}
  if(out.length>1&&distance(out[0],out[out.length-1])<=EPS)out.pop();
  return out;
}
function onSegment(p:P,a:P,b:P){return Math.abs(cross(a,b,p))<=EPS*distance(a,b)&&p.x>=Math.min(a.x,b.x)-EPS&&p.x<=Math.max(a.x,b.x)+EPS&&p.z>=Math.min(a.z,b.z)-EPS&&p.z<=Math.max(a.z,b.z)+EPS}
function inside(p:P,ring:readonly P[]){
  let hit=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[j],b=ring[i];if(onSegment(p,a,b))return false;
    if((a.z>p.z)!==(b.z>p.z)&&p.x<(b.x-a.x)*(p.z-a.z)/(b.z-a.z)+a.x)hit=!hit;
  }
  return hit;
}
function crossing(a:P,b:P,c:P,d:P){
  const ab=distance(a,b),cd=distance(c,d);if(ab<EPS||cd<EPS)return false;
  const ab1=cross(a,b,c)/ab,ab2=cross(a,b,d)/ab,cd1=cross(c,d,a)/cd,cd2=cross(c,d,b)/cd;
  return (ab1>EPS&&ab2< -EPS||ab1< -EPS&&ab2>EPS)&&(cd1>EPS&&cd2< -EPS||cd1< -EPS&&cd2>EPS);
}
function triangleInside(p:P,t:Triangle){
  const a=cross(t[0],t[1],p)/distance(t[0],t[1]),b=cross(t[1],t[2],p)/distance(t[1],t[2]),c=cross(t[2],t[0],p)/distance(t[2],t[0]);
  return a>EPS&&b>EPS&&c>EPS||a< -EPS&&b< -EPS&&c< -EPS;
}
function triangleHitsRing(t:Triangle,r:readonly P[]){
  const center={x:(t[0].x+t[1].x+t[2].x)/3,z:(t[0].z+t[1].z+t[2].z)/3};
  if(inside(center,r)||t.some(p=>inside(p,r))||r.some(p=>triangleInside(p,t)))return true;
  for(let i=0;i<r.length;i++)for(let j=0;j<3;j++)if(crossing(r[i],r[(i+1)%r.length],t[j],t[(j+1)%3]))return true;
  return false;
}
// Separating axis test: positive-area overlap only, touching edges are fine.
export function contactTrianglesOverlap(a:Triangle,b:Triangle){
  for(const t of [a,b])for(let i=0;i<3;i++){
    const p=t[i],q=t[(i+1)%3],nx=q.z-p.z,nz=p.x-q.x,len=Math.hypot(nx,nz);
    if(len<EPS)continue;
    const a0=a[0].x*nx+a[0].z*nz,a1=a[1].x*nx+a[1].z*nz,a2=a[2].x*nx+a[2].z*nz;
    const b0=b[0].x*nx+b[0].z*nz,b1=b[1].x*nx+b[1].z*nz,b2=b[2].x*nx+b[2].z*nz;
    if(Math.max(a0,a1,a2)<=Math.min(b0,b1,b2)+EPS*len||Math.max(b0,b1,b2)<=Math.min(a0,a1,a2)+EPS*len)return false;
  }
  return true;
}
function outerRing(r:readonly P[]){
  let area=0;for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];area+=a.x*b.z-b.x*a.z}
  if(Math.abs(area)<EPS)return [];
  const winding=Math.sign(area),norm=(a:P,b:P):P=>{const l=distance(a,b);return {x:winding*(b.z-a.z)/l,z:winding*(a.x-b.x)/l}};
  return r.map((v,i)=>{
    const a=norm(r[(i+r.length-1)%r.length],v),b=norm(v,r[(i+1)%r.length]),nx=a.x+b.x,nz=a.z+b.z,l=Math.hypot(nx,nz);
    // Reject folded/cusped corners conservatively; a common endpoint
    // otherwise gives adjacent strips a sealed, non-overlapping miter.
    if(l<EPS)return v;
    const x=nx/l,z=nz/l,scale=Math.min(WIDTH*1.5,WIDTH/Math.max(.25,x*b.x+z*b.z));
    return {x:Math.max(0,Math.min(TILE,v.x+x*scale)),z:Math.max(0,Math.min(TILE,v.z+z*scale))};
  });
}
type IndexedRing={r:P[];b:Bounds};
type IndexedTriangle={t:Triangle;b:Bounds};
export const contactTriangleBudget=(mobile:boolean)=>mobile?4200:8000;
export function buildContactShading(tile:Tile,m:THREE.Material,mobile:boolean,height:(x:number,z:number)=>number){
  const rings:IndexedRing[]=[],buildings=new Grid<IndexedRing>(),placed=new Grid<IndexedTriangle>();
  for(const building of tile.b){
    const r=ringPoints(building[5][0]??[]);if(r.length<3)continue;
    const b=bounds(r);
    // Fail closed on malformed/out-of-tile footprints; contact cannot
    // spill across the tile seam or fabricate measurements.
    if(b.x1< -EPS||b.z1< -EPS||b.x2>TILE+EPS||b.z2>TILE+EPS)continue;
    const q={r,b};rings.push(q);buildings.put(b,q);
  }
  const positions:number[]=[],colors:number[]=[];
  const cap=contactTriangleBudget(mobile);
  let rejected=0;
  const emit=(t:Triangle,alpha:number[])=>{
    if(cross(...t)>0){[t[1],t[2]]=[t[2],t[1]];[alpha[1],alpha[2]]=[alpha[2],alpha[1]]}
    const y=t.map(p=>height(p.x,p.z)+.24);
    if(!y.every(Number.isFinite))return;
    for(let i=0;i<3;i++){positions.push(t[i].x,y[i],t[i].z);colors.push(1,1,1,alpha[i])}
    const b=bounds(t);placed.put(b,{t,b});
  };
  outer:for(const {r} of rings){
    const o=outerRing(r);if(o.length!==r.length)continue;
    for(let i=0;i<r.length;i++){
      const j=(i+1)%r.length;
      // Bounded subdivision conforms to terrain/intersections, even on
      // a long block edge. Keep all geometry below a fixed per-tile cap.
      const n=Math.ceil(distance(r[i],r[j])/10);
      for(let k=0;k<n;k++){
        if(positions.length/9+2>cap)break outer;
        const a=mix(r[i],r[j],k/n),b=mix(r[i],r[j],(k+1)/n),c=mix(o[i],o[j],(k+1)/n),d=mix(o[i],o[j],k/n);
        const t1:Triangle=[a,b,c],t2:Triangle=[a,c,d];
        if(Math.abs(cross(...t1))<=EPS||Math.abs(cross(...t2))<=EPS||contactTrianglesOverlap(t1,t2)){rejected++;continue}
        const candidates=[t1,t2].map(t=>({t,b:bounds(t)}));
        if(candidates.some(({t,b})=>[...buildings.near(b)].some(v=>overlap(b,v.b)&&triangleHitsRing(t,v.r))||[...placed.near(b)].some(v=>overlap(b,v.b)&&contactTrianglesOverlap(t,v.t)))){rejected++;continue}
        emit(t1,[EDGE_ALPHA,EDGE_ALPHA,0]);emit(t2,[EDGE_ALPHA,0,0]);
      }
    }
  }
  if(!positions.length)return null;
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute("color",new THREE.Float32BufferAttribute(colors,4));
  g.computeBoundingSphere();
  const mesh=new THREE.Mesh(g,m);mesh.name="Procedural ground contact shading";
  mesh.userData.contact={triangles:positions.length/9,rejected,cap};
  return mesh;
}
