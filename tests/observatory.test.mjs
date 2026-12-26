import test from "node:test";
import assert from "node:assert/strict";
import {OBSERVATORY as b,OBSERVATORY_ENTRY as e,OBSERVATORY_PATH as p,OBSERVATORY_TELESCOPE as t,OBSERVATORY_SEATS,OBSERVATORY_SKY_SEAT,OBSERVATORY_LAMPS,observatoryRails} from "../src/rooms/mansion/observatory-layout.ts";
import {lawnDetailAllowed} from "../src/rooms/mansion/ground-surface.ts";
test("north terrace occupies unused ground with a clear route to the existing veranda",()=>{
 assert.equal(b.x2-b.x1,10);assert.equal(b.z2-b.z1,14.5);
 assert.ok(b.x1>-21&&b.x2<4&&b.z1>-32&&b.z2<-10);
 assert.equal(p.x-p.width/2,e.x);assert.equal(p.x+p.width/2,14);
 assert.equal(p.z,e.z);
 const east=observatoryRails().filter(r=>r.axis==="z"&&r.at===e.x);
 assert.equal(east.length,2);assert.equal(east[0].to,e.z-e.width/2);
 assert.equal(east[1].from,e.z+e.width/2);
 for(const item of [t,...OBSERVATORY_SEATS,OBSERVATORY_SKY_SEAT,...OBSERVATORY_LAMPS]){
  assert.ok(item.x>b.x1&&item.x<b.x2&&item.z>b.z1&&item.z<b.z2);
 }
 const grounds={x1:-21,x2:57,z1:-38,z2:42},core={x1:4,x2:32,z1:-10,z2:20};
 assert.equal(lawnDetailAllowed(b.x,b.z,grounds,core),false);
 assert.equal(lawnDetailAllowed(p.x,p.z,grounds,core),false);
 assert.equal(lawnDetailAllowed(-14,-19,grounds,core),false); // music pavilion
 assert.equal(lawnDetailAllowed(-18,-32,grounds,core),true);
});
test("terrace pendants contribute fixed baked energy without lighting unrelated lawns",async()=>{
 const {readFileSync}=await import("node:fs"),{gunzipSync}=await import("node:zlib");
 const data=gunzipSync(readFileSync(new URL("../src/assets/mansion-lighting.bin",import.meta.url)));
 const start=4+data.readUInt32LE(0),fixed=JSON.parse(data.subarray(4,start))[0];
 const [w,h,d]=fixed.size;
 function energy(p){
  const [x,y,z]=p.map((a,i)=>Math.floor((a-fixed.origin[i])/fixed.step));
  return x>=0&&x<w&&y>=0&&y<h&&z>=0&&z<d?24*(data[start+4*(x+w*(y+h*z))+3]/255)**2:0;
 }
 for(const lamp of OBSERVATORY_LAMPS)assert.ok(energy([lamp.x+.5,1.6,lamp.z])>.35,lamp.z);
 assert.equal(energy([-11,1.6,-21]),0);
 assert.equal(energy([-3.5,1.6,-31]),0);
});
