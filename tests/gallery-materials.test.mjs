import test from "node:test";
import assert from "node:assert/strict";
import {galleryMapSizes,galleryColour,treadHeight,generateGalleryPixels,cabinetVertexShade} from "../src/rooms/auditorium/gallery-material-model.ts";

test("gallery tiles are deterministic, seamless and use bounded mobile allocations",()=>{
 const mobile=galleryMapSizes(true),desktop=galleryMapSizes(false);
 assert.ok(Object.values(mobile).reduce((n,v)=>n+v*v*4,0)<512*1024);
 for(const kind of Object.keys(desktop)){
   assert.ok(mobile[kind]<=desktop[kind]);
   const a=generateGalleryPixels(kind,64),b=generateGalleryPixels(kind,64);
   assert.deepEqual(a,b);
   let min=255,max=0,mean=0;
   for(let i=0;i<a.length;i+=4){assert.equal(a[i+3],255);min=Math.min(min,a[i]);max=Math.max(max,a[i]);mean+=a[i];}
   mean/=a.length/4;
   assert.ok(max-min>5,kind);
   assert.ok(mean>135&&mean<245,kind);
   for(const [u,v] of [[.017,.53],[.497,.998],[.993,.001],[0,0]]){
     assert.deepEqual(galleryColour(kind,u,v),galleryColour(kind,u+1,v-1),kind);
   }
 }
});
test("checker floor has raised elongated ribs with alternating orientation and a low shoulder",()=>{
 const pitch=1/16,c=.5*pitch,a=.28*pitch*Math.SQRT1_2;
 assert.equal(treadHeight(c,c),1);
 assert.ok(treadHeight(c+a,c-a)>.9);
 assert.equal(treadHeight(c+a,c+a),0);
 assert.ok(treadHeight(c+pitch+a,c+a)>.9);
 assert.equal(treadHeight(c+pitch+a,c-a),0);
 assert.equal(treadHeight(0,0),0);
});

test("baked cabinet finishes retain a soft key and restrained material-specific metal highlights",()=>{
 for(const kind of ["shell","cloth","cone","rubber","steel","brass"]){
   assert.ok(cabinetVertexShade(kind,0,1,0)>cabinetVertexShade(kind,0,-1,0));
   for(let a=0;a<6.3;a+=.23)for(let b=-1.5;b<1.6;b+=.15){
     const h=cabinetVertexShade(kind,Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b));
     assert.ok(Number.isFinite(h)&&h>=.35&&h<=1.07);
   }
 }
 assert.ok(cabinetVertexShade("steel",0,1,0)>cabinetVertexShade("rubber",0,1,0));
});
