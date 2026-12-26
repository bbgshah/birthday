import test from "node:test";
import assert from "node:assert/strict";
import {hallAccents} from "../src/rooms/auditorium/architectural-light-layout.ts";
import {AUDITORIUM as A, DECK_Y, TIER_Y} from "../src/rooms/auditorium/layout.ts";
test("architectural practicals fit the existing auditorium and direct their light",()=>{
 const lights=hallAccents();
 assert.equal(lights.filter(l=>l.kind==="wall").length,12);
 assert.equal(lights.filter(l=>l.kind==="side").length,8);
 assert.equal(lights.filter(l=>l.kind==="gallery").length,4);
 for(const l of lights){
  const {position:p,target:t}=l;
  assert.ok(p.x>A.x1&&p.x<A.x2&&p.y>0&&p.y<A.height&&p.z>A.z1&&p.z<A.z2);
  assert.ok(t.y<p.y,"all fixtures shield the screen from upward beam spill");
  assert.ok(Math.hypot(t.x-p.x,t.y-p.y,t.z-p.z)<l.range);
  assert.ok(l.angle<Math.PI/3&&l.penumbra>=.6&&l.penumbra<=1);
  if(l.kind==="side")assert.ok(p.y>DECK_Y&&p.y<TIER_Y+.5);
 }
});

import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
import {AUDITORIUM_DOOR} from "../src/rooms/auditorium/layout.ts";
test("architectural accents are backed by the real directional light field",()=>{
  const raw=gunzipSync(readFileSync(new URL("../src/assets/mansion-lighting.bin",import.meta.url)));
  const n=raw.readUInt32LE(0),layers=JSON.parse(raw.subarray(4,4+n));const fixed=layers.find(l=>l.layer==="fixed");
  const at=4+n+layers.slice(0,layers.indexOf(fixed)).reduce((s,l)=>s+l.bytes,0),[w,h,d]=fixed.size;
  const sample=(p)=>{
    const world=[18-AUDITORIUM_DOOR.z+p.z,-14+p.y,-2.5+AUDITORIUM_DOOR.x-p.x];
    const [x,y,z]=world.map((v,i)=>Math.floor((v-fixed.origin[i])/fixed.step));
    if(x<0||x>=w||y<0||y>=h||z<0||z>=d)return 0;
    return 24*(raw[at+4*(x+w*(y+h*z))+3]/255)**2;
  };
  const lights=hallAccents();
  for(const kind of ["wall","side","foyer","gallery"]){
    const energy=lights.filter(l=>l.kind===kind).map(l=>sample(l.target));
    assert.ok(energy.filter(v=>v>.03).length>=energy.length*.75,kind+" "+energy.join(","));
  }
});
