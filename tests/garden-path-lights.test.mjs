import test from "node:test";
import assert from "node:assert/strict";
import {GARDEN_BOLLARDS,bollardAngularFalloff} from "../src/rooms/mansion/garden-path-lights.ts";
import {OBSERVATORY_PATH} from "../src/rooms/mansion/observatory-layout.ts";
import {annexSupplyBounds} from "../src/rooms/mansion/annex-lighting.ts";

test("bollard geometry and glow share aligned coordinates on both paths",()=>{
 const rear=GARDEN_BOLLARDS.filter(p=>p.path==="rear"),observatory=GARDEN_BOLLARDS.filter(p=>p.path==="observatory");
 assert.equal(rear.length,10);assert.equal(observatory.length,6);
 for(const p of rear)assert.ok(Math.abs(Math.abs(p.x-(p.z>-20?14:18))-1.570)<1e-8);
 const supply=annexSupplyBounds("observatory");
 for(const p of observatory){
  assert.ok(p.x>OBSERVATORY_PATH.x-OBSERVATORY_PATH.width/2&&p.x<OBSERVATORY_PATH.x+OBSERVATORY_PATH.width/2);
  assert.ok(Math.abs(p.z-OBSERVATORY_PATH.z)>OBSERVATORY_PATH.depth/2+.3);
  assert.ok(p.x-p.range>supply.x2,"garden fixture energy does not touch observatory circuit");
 }
 assert.equal(bollardAngularFalloff(1),1);assert.equal(bollardAngularFalloff(0),1);
 assert.ok(bollardAngularFalloff(-.5)<1&&bollardAngularFalloff(-1)<.25);
});
test("new observatory approach fixtures have actual baked ground illumination",async()=>{
 const {readFileSync}=await import("node:fs"),{gunzipSync}=await import("node:zlib");
 const data=gunzipSync(readFileSync(new URL("../src/assets/mansion-lighting.bin",import.meta.url)));
 const start=4+data.readUInt32LE(0),fixed=JSON.parse(data.subarray(4,start))[0];
 const [w,h,d]=fixed.size;
 function energy(p){
  const [x,y,z]=p.map((a,i)=>Math.floor((a-fixed.origin[i])/fixed.step));
  return x>=0&&x<w&&y>=0&&y<h&&z>=0&&z<d?24*(data[start+4*(x+w*(y+h*z))+3]/255)**2:0;
 }
 for(const x of [4.75,8.5,11.7])assert.ok(energy([x,.02,OBSERVATORY_PATH.z])>.17,x);
 // The former north lawn sample is now inside the lit greenhouse.
 assert.equal(energy([8.5,.02,-33.8]),0);
});
