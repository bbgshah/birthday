import test from "node:test";
import assert from "node:assert/strict";
import {ANNEX_LIGHTS,annexAtPoint,annexLightFade,annexSupplyBounds,ESTATE_PROBE_SPACING} from "../src/rooms/mansion/annex-lighting.ts";
test("annex light spill fades inside its own electrical region, including interpolation",()=>{
 for(const [key,{bounds:b,roof,spill}] of Object.entries(ANNEX_LIGHTS)){
  assert.equal(annexAtPoint(b.x,2,b.z),key);
  assert.equal(annexLightFade(key,b.x,2,b.z),1);
  const midway=annexLightFade(key,b.x2+spill/2,2,b.z);assert.ok(midway>0&&midway<1);
  assert.ok(annexLightFade(key,b.x2+spill+.0001,2,b.z)===0);
  assert.equal(annexLightFade(key,b.x,roof+spill+.0001,b.z),0);
  const region=annexSupplyBounds(key);
  assert.ok(region.x2>=b.x2+spill+ESTATE_PROBE_SPACING-1e-8);
  assert.ok(region.x1<=b.x1-spill-ESTATE_PROBE_SPACING+1e-8);
  assert.ok(region.y2>=roof+spill+ESTATE_PROBE_SPACING-1e-8);
  assert.ok(region.z2>=b.z2+spill+ESTATE_PROBE_SPACING-1e-8);
  assert.ok(region.z1>42||region.z2< -10||region.x1>32||region.x2<4,`Annex supply overlaps the mansion: ${key}`);
 }
 const names=Object.keys(ANNEX_LIGHTS);
 for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){
  const a=annexSupplyBounds(names[i]),b=annexSupplyBounds(names[j]);
  assert.ok(a.x2<=b.x1||b.x2<=a.x1||a.z2<=b.z1||b.z2<=a.z1,
    "Overlapping annex breaker regions: "+names[i]+"/"+names[j]);
 }
 assert.equal(annexAtPoint(18,2,5),null);
});

test("opaque wellness roof attenuates baked spill beyond its glazing and circuit",async()=>{
 const {readFileSync}=await import("node:fs"),{gunzipSync}=await import("node:zlib");
 const data=gunzipSync(readFileSync(new URL("../src/assets/mansion-lighting.bin",import.meta.url)));
 const start=4+data.readUInt32LE(0),fixed=JSON.parse(data.subarray(4,start))[0];
 const [w,h,d]=fixed.size;
 function alpha(p){
   const [x,y,z]=p.map((a,i)=>Math.floor((a-fixed.origin[i])/fixed.step));
   return x>=0&&x<w&&y>=0&&y<h&&z>=0&&z<d?data[start+4*(x+w*(y+h*z))+3]:0;
 }
 // Above the boarded section should be much dimmer than under a pendant.
 assert.ok(alpha([45.8,4.1,-13.0])<45);
 assert.ok(alpha([45.65,1.6,-21.5])>100);
 for(const point of [[43.5,1.6,-7.0],[43.5,6.5,-17.5],[52.1,1.6,-17.5]])assert.equal(alpha(point),0,point.join(","));
});
