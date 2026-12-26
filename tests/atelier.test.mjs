import test from "node:test";
import assert from "node:assert/strict";
import { ATELIER as b,ATELIER_ENTRY as entry,ATELIER_PATH as path,ATELIER_SCULPTURE as s,ATELIER_LIGHTS,ATELIER_SEATS,atelierWalls } from "../src/rooms/mansion/atelier-layout.ts";
import { atelierRibbon } from "../src/rooms/mansion/atelier-ribbon.ts";
import { rainSheltered } from "../src/rooms/mansion/rain-model.ts";
import { chooseEstateProbe } from "../src/rooms/mansion/reflection-probes.ts";
import { reflectionCircuit } from "../src/rooms/mansion/reflection-exposure.ts";
import { lawnDetailAllowed } from "../src/rooms/mansion/ground-surface.ts";
const core={x1:4,x2:32,z1:-10,z2:20},grounds={x1:-21,x2:57,z1:-38,z2:42};

test("atelier extends the empty southeast lawn and links safely to arrival drive",()=>{
  assert.ok(b.x1>core.x2&&b.z1>core.z2&&b.x2<51&&b.z2<36);
  assert.equal((b.x2-b.x1)*(b.z2-b.z1),144);
  const west=atelierWalls().filter(w=>w.axis==="z"&&w.at===b.x1);
  assert.equal(west.length,2);
  assert.equal(west[0].to,entry.z-entry.width/2);assert.equal(west[1].from,entry.z+entry.width/2);
  assert.equal(path.x+path.width/2,b.x1);assert.ok(path.depth>=entry.width);
  assert.ok(Math.hypot(path.x-path.width/2-18,path.z-30)<=13.1);
  assert.ok(s.x-s.radius>entry.x+4);
  assert.ok(ATELIER_SEATS.every(q=>Math.hypot(q.x-s.x,q.z-s.z)>2.5));
  assert.ok(ATELIER_LIGHTS.every(p=>p.x>b.x1&&p.x<b.x2&&p.z>b.z1&&p.z<b.z2));
  assert.equal(lawnDetailAllowed(b.x,b.z,grounds,core),false);
  assert.equal(lawnDetailAllowed(path.x,path.z,grounds,core),false);
  assert.equal(rainSheltered(b.x,2,b.z,[{...b,roof:b.height}]),true);
  assert.equal(reflectionCircuit("atelier",b.x,b.z),"atelier");
  assert.equal(chooseEstateProbe("garden",1.6,b.x,b.z,"atelier",core,4.2),"atelier");
  assert.equal(chooseEstateProbe("atelier",1.6,b.x1-.25,b.z,"grounds",core,4.2),"atelier");
  assert.equal(chooseEstateProbe("atelier",1.6,b.x1-1,b.z,"grounds",core,4.2),"garden");
});

test("original silver ribbon has closed seams and outward triangle winding",()=>{
  const {positions,indices,uv,segments,sides}=atelierRibbon(72,12),stride=sides+1;
  assert.equal(positions.length/3,(segments+1)*stride);
  assert.equal(indices.length,segments*sides*6);
  assert.equal(uv.length/2,positions.length/3);
  assert.ok(positions.every(Number.isFinite));
  for(let j=0;j<=sides;j++)for(let k=0;k<3;k++)assert.ok(Math.abs(positions[j*3+k]-positions[(segments*stride+j)*3+k])<1e-9);
  for(let i=0;i<=segments;i++)for(let k=0;k<3;k++)assert.ok(Math.abs(positions[(i*stride)*3+k]-positions[(i*stride+sides)*3+k])<1e-9);
  const pt=i=>positions.slice(i*3,i*3+3),a=pt(indices[0]),b=pt(indices[1]),c=pt(indices[2]),u=b.map((v,i)=>v-a[i]),v=c.map((x,i)=>x-a[i]);
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  assert.ok(n[0]>0,"outward at the positive radial edge");
});

test("atelier fixtures have their own baked illumination and reflection row",async()=>{
  const {readFileSync}=await import("node:fs"),{gunzipSync}=await import("node:zlib");
  const raw=gunzipSync(readFileSync(new URL("../src/assets/mansion-lighting.bin",import.meta.url)));
  const start=4+raw.readUInt32LE(0),fixed=JSON.parse(raw.subarray(4,start))[0];
  const [w,h,d]=fixed.size;
  function energy(p){
    const [x,y,z]=p.map((a,i)=>Math.floor((a-fixed.origin[i])/fixed.step));
    if(x<0||x>=w||y<0||y>=h||z<0||z>=d)return 0;
    return 24*(raw[start+4*(x+w*(y+h*z))+3]/255)**2;
  }
  for(const p of [[39.35,1.6,25.1],[45.85,1.6,31.9],[42.5,1.6,28.5]])assert.ok(energy(p)>.4,p.join(","));
  assert.equal(energy([49.95,1.6,28.5]),0);
  const gallery=readFileSync(new URL("../src/assets/mansion-reflections-atelier-hd.png",import.meta.url));
  const garden=readFileSync(new URL("../src/assets/mansion-reflections-garden-hd.png",import.meta.url));
  assert.notDeepEqual(gallery,garden);
});
