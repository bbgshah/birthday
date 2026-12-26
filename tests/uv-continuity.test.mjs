import test from "node:test";
import assert from "node:assert/strict";
import {BoxGeometry,CylinderGeometry,ExtrudeGeometry,Matrix4,Shape,Vector2,Vector3} from "three";
import {floorAtlasUV} from "../src/rooms/mansion/architectural-detail.ts";
import {scaleMasonryUV} from "../src/rooms/masonry-uv.ts";
import {galleryTubeUV,galleryRodV,galleryStripAround,galleryPeriodicRepeats,GALLERY_METRES_PER_TILE} from "../src/rooms/auditorium/gallery-uv.ts";
const EPS=1e-5;
const eq=(a,b)=>Math.abs(a-b)<EPS;
test("marble fascia is folded by actual edge depth and preserves top slab atlas joints",()=>{
 const g=new BoxGeometry(4,.2,3,4,2,3);floorAtlasUV(g,9,6,4,20);
 const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;
 const corners=new Map();let sides=0,tops=0;
 for(let i=0;i<p.count;i++){
  const x=(9+p.getX(i)-4)/28,z=(20-6-p.getZ(i))/30,u=uv.getX(i),v=uv.getY(i);
  if(Math.abs(n.getY(i))>.97){assert.ok(eq(u,x)&&eq(v,z));tops++;continue;}
  sides++;const d=.1-p.getY(i),distance=Math.hypot((u-x)*28,(v-z)*30);
  assert.ok(eq(distance,d), "vertical edge texel density must equal actual depth");
  const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>x.toFixed(5)).join(":");
  const old=corners.get(key);if(old)assert.deepEqual([u,v],old,"side corners must not tear");else corners.set(key,[u,v]);
 }
 assert.ok(sides>0&&tops>0);
});
test("curved rotunda fascia duplicate side vertices share exactly matching UVs",()=>{
 const contour=new Shape([new Vector2(-1,0),new Vector2(-.8,-.6),new Vector2(0,-1),new Vector2(.8,-.6),new Vector2(1,0),new Vector2(1,1),new Vector2(-1,1)]);
 const g=new ExtrudeGeometry(contour,{depth:.2,bevelEnabled:false});g.rotateX(-Math.PI/2);floorAtlasUV(g,18,8,4,20);
 const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,seen=new Map();let seam=0;
 for(let i=0;i<p.count;i++){
  if(Math.abs(n.getY(i))>.97)continue;
  const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>x.toFixed(5)).join(":");const value=[uv.getX(i),uv.getY(i)];
  if(seen.has(key)){assert.deepEqual(value,seen.get(key));seam++;}
  else seen.set(key,value);
 }
 assert.ok(seam>10);
});
test("tapered masonry shaft has axial density and periodic seam; caps keep actual diameter",()=>{
 const r0=.225,r1=.25,h=7.5,tile=.42;
 const g=new CylinderGeometry(r0,r1,h,24,4),transform=new Matrix4().makeTranslation(10,5,2);g.applyMatrix4(transform);scaleMasonryUV(g,transform,tile);
 const uv=g.attributes.uv,p=g.attributes.position;
 for(const group of g.groups){
  let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;
  for(let k=group.start;k<group.start+group.count;k++){const i=g.index.getX(k);u0=Math.min(u0,uv.getX(i));u1=Math.max(u1,uv.getX(i));v0=Math.min(v0,uv.getY(i));v1=Math.max(v1,uv.getY(i));}
  if(group.materialIndex===0){
   assert.ok(eq(u1-u0,Math.round(Math.PI*(r0+r1)/tile)));
   assert.ok(eq(v1-v0,Math.hypot(h,r1-r0)/tile)); // length, not vertical cap scaling
  }else{
   const r=group.materialIndex===1?r0:r1;
   assert.ok(eq(u1-u0,2*r/tile)&&eq(v1-v0,2*r/tile));
  }
 }
 // Rotated and stretched rod remains axial rather than world-Y mapped.
 const rod=new CylinderGeometry(.04,.04,1,16,1),m=new Matrix4().makeRotationZ(Math.PI/2).multiply(new Matrix4().makeScale(1,5,1));
 rod.applyMatrix4(m);scaleMasonryUV(rod,m,tile);
 const q=rod.attributes.uv,c=rod.groups[0];let lo=Infinity,hi=-Infinity;
 for(let k=c.start;k<c.start+c.count;k++){const i=rod.index.getX(k);lo=Math.min(lo,q.getY(i));hi=Math.max(hi,q.getY(i));}
 assert.ok(eq(hi-lo,5/tile));
 assert.ok(p.count===g.attributes.uv.count);
});
test("gallery tube UV follows actual arc length and periodic seam, not sample count",()=>{
 const pts=[{x:0,y:0,z:0},{x:.1,y:0,z:0},{x:.1,y:.3,z:.4},{x:1.3,y:.3,z:.4}];
 const r=.031,radial=8,data=galleryTubeUV(pts,r,radial),v=data.uv;assert.equal(data.repeat,1);
 assert.ok(eq(data.length,1.8));
 const ring=radial+1,dist=[0,.1,.6,1.8];
 for(let i=0;i<pts.length;i++){
  assert.ok(eq(v[2*i*ring],0));assert.ok(eq(v[2*(i*ring+radial)],data.repeat));
  for(let j=0;j<ring;j++)assert.ok(eq(v[2*(i*ring+j)+1],dist[i]/GALLERY_METRES_PER_TILE));
 }
 assert.equal(galleryStripAround(0),galleryStripAround(1));
 assert.equal(galleryStripAround(.5),1);assert.ok(eq(galleryStripAround(.25),galleryStripAround(.75)));
 assert.ok(eq(galleryRodV(1/.6,5.4),9));
 assert.equal(galleryPeriodicRepeats(1.25),2);
});
