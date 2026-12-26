import test from "node:test";
import assert from "node:assert/strict";
import {BoxGeometry,Mesh,MeshBasicMaterial,Raycaster,Vector3} from "three";
import {LINEAR_SWATCHES,SRGB_TO_LINEAR,LINEAR_TO_SRGB,detailMapSize,generateDetailMaps,surfaceProfile} from "../src/rooms/mansion/material-model.ts";
import {floorAtlasUV,floorWearStrips,gasketFrame} from "../src/rooms/mansion/architectural-detail.ts";
import {marbleJointProfile} from "../src/rooms/mansion/marble-surface.ts";

test("neutral color swatches preserve linear values and sRGB transfer",()=>{
  assert.equal(LINEAR_SWATCHES.find(s=>s.linear===.18).srgb,118);
  assert.equal(LINEAR_SWATCHES.at(-1).srgb,255);
  for(const {linear,srgb} of LINEAR_SWATCHES){
    assert.ok(Math.abs(SRGB_TO_LINEAR(srgb/255)-linear)<.004);
    assert.ok(Math.abs(SRGB_TO_LINEAR(LINEAR_TO_SRGB(linear))-linear)<1e-10);
  }
});
test("material detail pairs are bounded periodic deterministic maps with compact mobile allocation",()=>{
  for(const kind of ["touchSteel","brassRecess","endGrain"]){
    assert.equal(detailMapSize(kind,false),2*detailMapSize(kind,true));
    const a=generateDetailMaps(64,kind),b=generateDetailMaps(64,kind);
    assert.deepEqual(a,b);
    assert.equal(a.pixels.length,64*64*4);
    for(let i=3;i<a.linear.length;i+=4){assert.equal(a.linear[i],255);assert.equal(a.pixels[i],255);}
    for(let i=0;i<12;i++){
      const v=i/12;
      assert.deepEqual(surfaceProfile(kind,0,v),surfaceProfile(kind,1,v));
      assert.deepEqual(surfaceProfile(kind,v,0),surfaceProfile(kind,v,1));
    }
  }
  assert.throws(()=>generateDetailMaps(8,"touchSteel"));
});
test("localized touch marks and brushed steel never fake nonmetal emission; protected brass oxide is rougher and nonmetal",()=>{
  const near=surfaceProfile("touchSteel",.52,.5),remote=surfaceProfile("touchSteel",0,0);
  assert.ok(near.roughness>remote.roughness+.1);assert.equal(near.metalness,1);assert.equal(remote.metalness,1);
  let clean=0,oxidized=0,cleanR=0,oxidizedR=0;
  for(let y=0;y<64;y++)for(let x=0;x<64;x++){
    const p=surfaceProfile("brassRecess",x/64,y/64);
    if(p.metalness>.96){clean++;cleanR+=p.roughness;}
    if(p.metalness<.3){oxidized++;oxidizedR+=p.roughness;}
  }
  assert.ok(clean>100);assert.ok(oxidized>20);assert.ok(oxidizedR/oxidized>cleanR/clean+.22);
  assert.equal(surfaceProfile("endGrain",.7,.8).metalness,0);
});
test("physically fixed narrow joint width conserves filtered coverage across texture quality",()=>{
  // Integrate the joint's coverage from the edge into a slab; both tiers
  // should represent same physical width (6mm full depth + 12mm bevel).
  function area(span){let width=0;for(let i=0;i<span/2;i++)width+=marbleJointProfile((i+.5)/span,span)*3.5/span;return width;}
  assert.ok(Math.abs(area(256)-.012)<1e-10);
  assert.ok(Math.abs(area(512)-.012)<1e-10);
  assert.equal(marbleJointProfile(.15,256),0);
});
test("continuous gasket frame leaves the glass center open and closes its edges",()=>{
  const g=gasketFrame(2,3,.04,.023);g.computeBoundingBox();
  const b=g.boundingBox;
  assert.ok(Math.abs(b.min.x+1)<1e-6&&Math.abs(b.max.y-1.5)<1e-6);
  assert.ok(Math.abs(b.min.z+.02)<1e-6);
  const mesh=new Mesh(g,new MeshBasicMaterial());mesh.updateMatrixWorld();
  const ray=new Raycaster(new Vector3(0,0,1),new Vector3(0,0,-1));
  assert.equal(ray.intersectObject(mesh).length,0);
  ray.ray.origin.set(.99,0,1);assert.ok(ray.intersectObject(mesh).length>0);
  ray.ray.origin.set(.99,1.49,1);assert.ok(ray.intersectObject(mesh).length>0);
  assert.throws(()=>gasketFrame(1,1,.01,.5));
});
test("floor wear zones cover exactly the authored slab bounds and preserve world-aligned UV joins",()=>{
  for(const [left,right] of [[4,32],[4,16],[16,20],[19,32],[14.5,21.5]]){
    const strips=floorWearStrips(left,right,4);
    assert.equal(strips[0].a,left);assert.equal(strips.at(-1).b,right);
    assert.equal(strips.reduce((n,s)=>n+s.b-s.a,0),right-left);
    for(let i=1;i<strips.length;i++)assert.equal(strips[i-1].b,strips[i].a);
    for(const s of strips)assert.ok(s.b>s.a);
  }
  const left=floorAtlasUV(new BoxGeometry(2,.22,2),13.5,3,4,20);
  const right=floorAtlasUV(new BoxGeometry(2,.22,2),15.5,3,4,20);
  function boundary(g,x,pos){
    const p=g.getAttribute("position"),uv=g.getAttribute("uv"),n=g.getAttribute("normal"),out=[];
    for(let i=0;i<p.count;i++)if(n.getY(i)>.99&&Math.abs(x+p.getX(i)-pos)<1e-6)out.push([uv.getX(i),uv.getY(i)]);
    return out.sort((a,b)=>a[1]-b[1]);
  }
  assert.deepEqual(boundary(left,13.5,14.5),boundary(right,15.5,14.5));
});
