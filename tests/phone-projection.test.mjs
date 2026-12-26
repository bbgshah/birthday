import test from "node:test";
import assert from "node:assert/strict";
import {phoneProjection} from "../src/phone-projection.ts";
import {phoneModelDetail,mobilePhoneShade} from "../src/phone-model-profile.ts";
const face=[[82,165],[306,165],[306,648],[82,648]];
test("phone uses stable affine transform on mobile and projective transform on desktop",()=>{
  const out=phoneProjection(face,390,844,true);
  assert.ok(out.startsWith("matrix("));
  const [a,b,c,d,e,f]=out.slice(7,-1).split(",").map(Number);
  assert.ok(Math.abs(a*393+e-306)<.12);assert.ok(Math.abs(d*846+f-648)<.12);
  assert.equal(b,0);assert.equal(c,0);
  assert.ok(phoneProjection(face,390,844,false).startsWith("matrix3d("));
  const angled=[[85,171],[307,164],[296,632],[78,655]];
  assert.equal(phoneProjection(angled,390,844,true),null);
  assert.ok(phoneProjection(angled,390,844,false)?.startsWith("matrix3d("));
});
test("phone projection rejects near-plane explosions, folded quads and invalid viewport",()=>{
  for(const q of [null,[[0,0],[1,0],[1,1],[0,1]],[[0,0],[1e8,0],[1e8,800],[0,800]],[[80,0],[300,0],[80,600],[300,600]],[[Infinity,0],[300,0],[300,600],[80,600]]])
    for(const mobile of [true,false])assert.equal(phoneProjection(q,390,844,mobile),null);
  assert.equal(phoneProjection(face,0,844,true),null);
});
test("mobile handset reduces geometry while retaining bounded baked local shading",()=>{
  const mobile=phoneModelDetail(true),desktop=phoneModelDetail(false);
  for(const key of Object.keys(mobile))assert.ok(mobile[key]<desktop[key]);
  for(const normal of [[1,0,0],[0,1,0],[0,0,1],[0,0,-1]])for(const color of [[0,0,0],[.7,.6,.4],[1,1,1]]){
    const rgb=mobilePhoneShade(color,normal,.9,.28);
    assert.ok(rgb.every(v=>Number.isFinite(v)&&v>=0&&v<=1));
  }
  assert.ok(mobilePhoneShade([.6,.6,.6],[0,1,0],.5,.3)[0]>mobilePhoneShade([.6,.6,.6],[0,-1,0],.5,.3)[0]);
});

test("logical phone gestures invert the actual affine and perspective transforms",async()=>{
  const {phoneLocalPoint}=await import("../src/phone-projection.ts");
  for(const [q,mobile] of [[face,true],[[[85,171],[307,164],[296,632],[78,655]],false]]){
    const matrix=phoneProjection(q,390,844,mobile);
    for(const [[x,y],[u,v]] of q.map((p,i)=>[p,[[0,0],[393,0],[393,846],[0,846]][i]])){
      const local=phoneLocalPoint(matrix,x,y);
      assert.ok(Math.abs(local[0]-u)<.2);assert.ok(Math.abs(local[1]-v)<.2);
    }
  }
  assert.deepEqual(phoneLocalPoint("matrix(0,0.5,-0.5,0,400,20)",350,70),[100,100]);
  assert.equal(phoneLocalPoint("matrix(0,0,0,0,0,0)",1,2),null);
  assert.equal(phoneLocalPoint("matrix(1,0,0,1,0,0)",Infinity,2),null);
});
