import test from "node:test";
import assert from "node:assert/strict";
import {WELLNESS as b,WELLNESS_ENTRY as d,WELLNESS_PATH as path,WELLNESS_POOL as pool,WELLNESS_LIGHT_Z,wellnessWalls} from "../src/rooms/mansion/wellness-layout.ts";
test("east pavilion is a separate garden extension with a continuous clear central entrance",()=>{
 assert.ok(b.x1>32&&b.x2<51.7&&b.z1>-38&&b.z2<=-10);
 assert.equal(b.x2-b.x1,12);assert.equal(b.z2-b.z1,15);
 const front=wellnessWalls().filter(w=>w.axis==="x"&&w.at===b.z2);
 assert.equal(front.length,2);assert.equal(front[0].to,d.x-d.width/2);
 assert.equal(front[1].from,d.x+d.width/2);
 assert.equal(path.z-path.depth/2,b.z2);assert.ok(path.width>=d.width);
 assert.ok(pool.width+.28<b.x2-b.x1-3&&pool.depth+.28<b.z2-b.z1-4);
 assert.ok(pool.z+pool.depth/2<-17.7&&pool.z-pool.depth/2>b.z1);
 assert.ok(WELLNESS_LIGHT_Z.every(z=>z>b.z1&&z<b.z2));
});

test("wellness fixed pendants have actual baked light energy",async()=>{
 const {readFileSync}=await import("node:fs"),{gunzipSync}=await import("node:zlib");
 const raw=gunzipSync(readFileSync(new URL("../src/assets/mansion-lighting.bin",import.meta.url)));
 const start=4+raw.readUInt32LE(0),fixed=JSON.parse(raw.subarray(4,start))[0];
 assert.equal(fixed.layer,"fixed");
 const [w,h]=fixed.size;
 for(const p of [[43.5,1.6,-14.1],[43.5,.03,-17],[45.65,1.6,-21.5],[43.5,1.6,-20.1]]){
  const [x,y,z]=p.map((a,i)=>Math.floor((a-fixed.origin[i])/fixed.step));
  const energy=24*(raw[start+4*(x+w*(y+h*z))+3]/255)**2;
  assert.ok(energy>.65,p.join(","));
 }
 const west=readFileSync(new URL("../src/assets/mansion-reflections-conservatory-hd.png",import.meta.url));
 const east=readFileSync(new URL("../src/assets/mansion-reflections-wellness-hd.png",import.meta.url));
 assert.notDeepEqual(east,west,"wellness has its own rendered reflection row");
});
