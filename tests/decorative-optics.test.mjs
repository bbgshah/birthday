import test from "node:test";
import assert from "node:assert/strict";
import {BoxGeometry,Matrix4,Vector3} from "three";
import {
 decorativeOptics,decorativeOpacity,DECORATIVE_OPTICS,crystalCutMesh,crystalSides,
 tumblerMesh,tumblerRadius,tumblerSides,TUMBLER,TUMBLER_PROFILE,COUNTER_METRES_PER_TILE
} from "../src/rooms/mansion/decorative-optics-model.ts";
import {masonryUV,scaleMasonryUV} from "../src/rooms/masonry-uv.ts";
test("decorative dielectric IOR and bounded grazing opacity replace metallic fake crystal",()=>{
 for(const kind of ["crystal","tumbler","water"]){
  const desktop=decorativeOptics(kind,false),mobile=decorativeOptics(kind,true);
  assert.equal(desktop.metalness,0);assert.equal(mobile.metalness,0);
  assert.ok(desktop.f0>.019&&desktop.f0<.06);assert.ok(mobile.roughness>=desktop.roughness);assert.equal(mobile.clearcoat,0);
  assert.equal(decorativeOpacity(kind,1),DECORATIVE_OPTICS[kind].opacity);
  assert.ok(Math.abs(decorativeOpacity(kind,0)-DECORATIVE_OPTICS[kind].grazing)<1e-12);
  for(let c=0;c<1;c+=.01)assert.ok(decorativeOpacity(kind,c)>=decorativeOpacity(kind,c+.01)-1e-9);
 }
 assert.ok(decorativeOptics("crystal",false).f0>decorativeOptics("tumbler",false).f0);
});
test("cut pendant preserves original radial envelope, height and hard outward facets",()=>{
 for(const compact of [true,false]){
  const data=crystalCutMesh(compact),p=data.positions;
  assert.equal(data.sides,crystalSides(compact));assert.equal(p.length/9,data.sides*8);
  assert.equal(data.uvs.length,p.length/3*2);
  let yMin=Infinity,yMax=-Infinity,rMax=0;
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),cross=new Vector3(),center=new Vector3();
  for(let i=0;i<p.length;i+=9){
   a.fromArray(p,i);b.fromArray(p,i+3);c.fromArray(p,i+6);
   cross.copy(b).sub(a).cross(c.clone().sub(a));assert.ok(cross.lengthSq()>1e-5,"degenerate cut");
   center.copy(a).add(b).add(c).divideScalar(3);center.y=0;
   assert.ok(cross.dot(center)>0,"inverted facet");
   for(const v of [a,b,c]){yMin=Math.min(yMin,v.y);yMax=Math.max(yMax,v.y);rMax=Math.max(rMax,Math.hypot(v.x,v.z));}
  }
  assert.ok(Math.abs(yMin+.9)<1e-6&&Math.abs(yMax-1)<1e-6&&Math.abs(rMax-1)<1e-6);
 }
 assert.ok(crystalCutMesh(true).positions.length<crystalCutMesh(false).positions.length);
});
test("cut tumbler keeps the previous footprint, has watertight wall path and thick base",()=>{
 for(const compact of [true,false]){
  const data=tumblerMesh(compact),sides=tumblerSides(compact),p=data.positions;
  assert.equal(data.sides,sides);assert.equal(data.rings,TUMBLER_PROFILE.length);
  assert.equal(p.length/3,(sides+1)*data.rings);
  assert.ok(data.indices.every(i=>i<p.length/3));
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),n=new Vector3();
  let outer=0,inner=0;
  for(let i=0;i<data.indices.length;i+=3){
   const k=data.indices[i];a.fromArray(p,k*3);b.fromArray(p,data.indices[i+1]*3);c.fromArray(p,data.indices[i+2]*3);
   n.copy(b).sub(a).cross(c.clone().sub(a));assert.ok(n.lengthSq()>1e-15,"degenerate glass facet");
   const ring=Math.floor(k/(sides+1));
   if(ring===4){assert.ok(n.x*a.x+n.z*a.z>0);outer++;}
   if(ring===13){assert.ok(n.x*a.x+n.z*a.z<0);inner++;}
  }
  assert.ok(outer>0&&inner>0);
  let maxRadius=0,maxHeight=0,minHeight=Infinity;
  for(let i=0;i<p.length;i+=3){maxRadius=Math.max(maxRadius,Math.hypot(p[i],p[i+2]));minHeight=Math.min(minHeight,p[i+1]);maxHeight=Math.max(maxHeight,p[i+1]);}
  assert.ok(Math.abs(maxRadius-TUMBLER.radius)<1e-6&&Math.abs(maxHeight-TUMBLER.height)<1e-6&&minHeight===0);
  for(let ring=0;ring<data.rings;ring++){const first=ring*(sides+1)*3,last=first+sides*3;assert.deepEqual(p.slice(first,first+3),p.slice(last,last+3));}
  for(const [out,inside] of [[4,15],[5,14],[6,13],[7,12],[9,10]])for(let i=0;i<sides;i++){
   assert.ok(tumblerRadius(out,i,sides)-tumblerRadius(inside,i,sides)>=.004-1e-8);
  }
  assert.equal(TUMBLER_PROFILE.at(-1).y,TUMBLER.base);
 }
 const y=TUMBLER.waterY+.002,frac=(y-.055)/(.085-.055),radius=.074+frac*(.0793-.074);
 assert.ok(TUMBLER.waterRadius<=radius+.0002&&TUMBLER.waterRadius>=radius-.0005);
 assert.ok(tumblerMesh(true).indices.length<tumblerMesh(false).indices.length);
});
test("all existing counters use a shared world metre scale without new maps",()=>{
 const tile=COUNTER_METRES_PER_TILE;
 for(const [w,h,d,p] of [[.76,.064,1.16,[4.57,.908,-8.55]],[1.45,.095,2.33,[7.5,.89,-7.48]]]){
  const g=new BoxGeometry(w,h,d,5,5,5),transform=new Matrix4().makeTranslation(...p);g.applyMatrix4(transform);scaleMasonryUV(g,transform,tile);
  const uv=g.attributes.uv,position=g.attributes.position,group=g.groups[2];let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity;
  for(let j=group.start;j<group.start+group.count;j++){
   const i=g.index.getX(j),u=uv.getX(i),v=uv.getY(i),expect=masonryUV(position.getX(i),position.getY(i),position.getZ(i),0,1,0,tile);
   assert.ok(Math.abs(u-expect[0])<1e-5&&Math.abs(v-expect[1])<1e-5);
   minU=Math.min(minU,u);maxU=Math.max(maxU,u);minV=Math.min(minV,v);maxV=Math.max(maxV,v);
  }
  assert.ok(Math.abs(maxU-minU-w/tile)<1e-5&&Math.abs(maxV-minV-d/tile)<1e-5);
 }
});
