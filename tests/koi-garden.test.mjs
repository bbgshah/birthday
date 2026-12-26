import test from "node:test";
import assert from "node:assert/strict";
import {KOI as b,KOI_ENTRY as entry,KOI_PATH as path,KOI_PONDS,KOI_SEATS,KOI_LIGHTS} from "../src/rooms/mansion/koi-layout.ts";
import {koiPose,koiFeedingBlend} from "../src/rooms/mansion/koi-motion.ts";
import {annexSupplyBounds,annexAtPoint,annexLightFade} from "../src/rooms/mansion/annex-lighting.ts";
import {chooseEstateProbe,chooseDetailedEstateProbe,detailParent} from "../src/rooms/mansion/reflection-probes.ts";
import {reflectionCircuit} from "../src/rooms/mansion/reflection-exposure.ts";
import {lawnDetailAllowed} from "../src/rooms/mansion/ground-surface.ts";
import {sampleRoomEnvironment} from "../src/rooms/mansion/environment-audio.ts";
import {outdoorFogZone} from "../src/rooms/mansion/atmosphere-model.ts";
import {readFileSync} from "node:fs";
import {gunzipSync} from "node:zlib";
const core={x1:4,x2:32,z1:-10,z2:20},grounds={x1:-21,x2:57,z1:-38,z2:42};

test("koi garden fits vacant west lawn, safe central aisle and independent supply",()=>{
  assert.ok(b.x1>grounds.x1&&b.x2<core.x1);
  assert.ok(Math.abs((b.x2-entry.x))<1e-9);
  assert.equal(path.x-path.width/2,entry.x);
  for(const p of KOI_PONDS){
    assert.ok(p.x-p.width/2>b.x1&&p.x+p.width/2<b.x2);
    assert.ok(p.z-p.depth/2>b.z1&&p.z+p.depth/2<b.z2);
    assert.ok(Math.abs(p.z-entry.z)-p.depth/2>entry.width/2);
    for(const s of KOI_SEATS)assert.ok(s.x+1.15<p.x-p.width/2-.26,"stand exit must remain outside pond collision");
    assert.equal(lawnDetailAllowed(p.x,p.z,grounds,core),false);
  }
  const supply=annexSupplyBounds("koi");
  for(const name of ["conservatory","observatory","court","wellness","atelier","library"]){
    const other=annexSupplyBounds(name);
    assert.ok(supply.x2<other.x1||supply.x1>other.x2||supply.z2<other.z1||supply.z1>other.z2,name);
  }
  for(const p of KOI_LIGHTS){assert.equal(annexAtPoint(p.x,p.y,p.z),"koi");assert.equal(annexLightFade("koi",p.x,p.y,p.z),1);}
  assert.equal(lawnDetailAllowed(path.x,path.z,grounds,core),false);
  assert.equal(chooseEstateProbe("estate",1.6,b.x,b.z,"koi",core,4.2),"garden");
  assert.equal(chooseDetailedEstateProbe("garden","garden",b.x,b.z,"koi",core,true),"koi");
  assert.equal(detailParent("koi"),"garden");
  assert.equal(reflectionCircuit("koi",b.x,b.z),"koi");assert.ok(outdoorFogZone("koi"));
});

test("all koi trajectories remain confined to their pond while feeding",()=>{
  for(const p of KOI_PONDS)for(let i=0;i<30;i++)for(let t=0;t<100;t+=.39)for(const f of [0,.37,1]){
    const k=koiPose(p,i,t,f);
    assert.ok(Math.abs(k.x-p.x)<p.width/2-.35&&Math.abs(k.z-p.z)<p.depth/2-.29);
    assert.ok(k.y>.19&&k.y<p.water-.09);
    assert.ok(Number.isFinite(k.yaw)&&Math.abs(k.tail)<=.35);
  }
  let blend=0;for(let i=0;i<150;i++)blend=koiFeedingBlend(blend,true,.05);assert.equal(blend,1);
  for(let i=0;i<150;i++)blend=koiFeedingBlend(blend,false,.05);assert.equal(blend,0);
});

test("pond circulation sound follows shared pump and independent power",()=>{
  const point={x:b.x,y:1.5,z:b.z},channels={housePower:{get:()=>({master:true,koi:true,grounds:false})},"tap:koi-pump":{get:()=>({open:true})}};
  const sample=sampleRoomEnvironment("koi",point,channels);
  assert.equal(sample.outdoor,1);assert.ok(sample.water.find(s=>s.id==="koi-circulation").gain>0);
  channels.housePower.get=()=>({master:true,koi:false,grounds:true});
  assert.equal(sampleRoomEnvironment("koi",point,channels).water.find(s=>s.id==="koi-circulation").gain,0);
});

test("koi garden lighting is baked into the extended west voxel field",()=>{
  const raw=gunzipSync(readFileSync(new URL("../src/assets/mansion-lighting.bin",import.meta.url)));
  const n=raw.readUInt32LE(0),layers=JSON.parse(raw.subarray(4,4+n));const fixed=layers.find(l=>l.layer==="fixed");
  const offset=4+n+layers.slice(0,layers.indexOf(fixed)).reduce((s,l)=>s+l.bytes,0);
  const [w,h,d]=fixed.size;
  const energy=p=>{const [x,y,z]=p.map((v,i)=>Math.floor((v-fixed.origin[i])/fixed.step));return x<0||x>=w||y<0||y>=h||z<0||z>=d?0:24*(raw[offset+4*(x+w*(y+h*z))+3]/255)**2;};
  assert.ok(fixed.origin[0]<=b.x1-.8);
  for(const p of KOI_LIGHTS)assert.ok(energy([p.x,1.5,p.z])>.08);
});
