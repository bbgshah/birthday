import test from "node:test";
import assert from "node:assert/strict";
import {diffuseTransport,finishReflectance,sameOwnerSeed,transportEnergyBound,transportLinks,transportReceivers,TRANSPORT_GAIN,TRANSPORT_SEED_CAP} from "../src/rooms/mansion/probe-transport.ts";
const grid={size:[12,9,9],origin:[0,0,0],step:1},[nx,ny,nz]=grid.size,n=nx*ny*nz,idx=(x,y,z)=>x+nx*(y+ny*z);
const scene=(owner=()=>1,boxes=[])=>{
 const owners=new Uint16Array(n),active=new Uint8Array(n).fill(1),seed=new Float32Array(n);
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)owners[idx(x,y,z)]=owner(x,y,z);
 const links=transportLinks(grid,boxes),receivers=transportReceivers(grid,owners,active,links);
 return {owners,seed,links,receivers,bake(albedo=[0,.7,.7]){return diffuseTransport(grid,owners,receivers,links,seed,albedo);}};
};
test("both indirect passes never cross a distinct breaker, including the trilinear guard ring",()=>{
 const s=scene(x=>x<6?1:2);s.seed[idx(3,4,4)]=4;s.seed[idx(5,4,4)]=4;
 assert.equal(sameOwnerSeed(s.owners,idx(6,4,4),1,10),0);
 assert.equal(sameOwnerSeed(s.owners,idx(3,4,4),1,2),2);
 assert.equal(s.receivers[idx(5,4,4)],0);assert.equal(s.receivers[idx(6,4,4)],0);
 const {first,second}=s.bake();
 assert.ok(first[idx(4,4,4)]>0);assert.ok(second[idx(4,4,4)]>0);
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=5;x<nx;x++){assert.equal(first[idx(x,y,z)],0);assert.equal(second[idx(x,y,z)],0);}
});
test("thin opaque walls block both one-step and two-step gathering, even within the same owner",()=>{
 const s=scene(()=>1,[{min:[5.87,0,0],max:[5.96,9,9]}]);
 assert.ok(s.links[idx(5,4,4)]&1);assert.equal(s.receivers[idx(5,4,4)],0);assert.equal(s.receivers[idx(6,4,4)],0);
 s.seed[idx(4,4,4)]=4;s.seed[idx(5,4,4)]=4;
 const {first,second}=s.bake();
 assert.ok(first[idx(3,4,4)]>0);
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=6;x<nx;x++)assert.equal(first[idx(x,y,z)]+second[idx(x,y,z)],0);
});
test("opaque horizontal slabs reject vertical transfer through floors; gap permits transmission",()=>{
 const closed=scene(()=>1,[{min:[0,4.9,0],max:[12,4.99,9]}]);
 const open=scene(()=>1,[{min:[0,4.9,0],max:[5,4.99,9]},{min:[7,4.9,0],max:[12,4.99,9]}]);
 closed.seed[idx(6,4,4)]=open.seed[idx(6,4,4)]=4;
 assert.ok(closed.links[idx(6,4,4)]&2);assert.equal(open.links[idx(6,4,4)]&2,0);
 const c=closed.bake(),o=open.bake();
 assert.equal(c.first[idx(6,5,4)]+c.second[idx(6,5,4)],0);
 assert.ok(o.first[idx(6,5,4)]>0);
});
test("authored finish swatches tint the estimated diffuse reflectance, but scalar encoding stays luminance-only",()=>{
 const art=finishReflectance("art"),screen=finishReflectance("screening"),wood=finishReflectance("quiet");
 assert.ok(art.rgb[0]>art.rgb[2]);assert.ok(art.luminance>screen.luminance*2);assert.ok(wood.luminance>screen.luminance);
 for(const p of [art,screen,wood,finishReflectance("unknown")])assert.ok(p.luminance>=.04&&p.luminance<=.82);
 const s=scene();s.seed[idx(4,4,4)]=4;
 const a=s.bake([0,art.luminance]),b=s.bake([0,screen.luminance]);
 assert.ok(a.first[idx(3,4,4)]>b.first[idx(3,4,4)]);
});
test("infinite or extreme direct values cannot amplify either pass; normalized sum is energy bounded",()=>{
 const s=scene();s.seed.fill(900);s.seed[idx(4,4,4)]=Infinity;s.seed[idx(5,4,4)]=NaN;s.seed[idx(6,4,4)]=-20;
 const {first,second}=s.bake([0,1]),limit=transportEnergyBound(1),rho=.82;
 for(let i=0;i<n;i++){assert.ok(Number.isFinite(first[i])&&Number.isFinite(second[i]));assert.ok(first[i]>=0&&second[i]>=0&&first[i]+second[i]<=limit+1e-6);}
 const sum=a=>a.reduce((n,v)=>n+v,0);
 assert.ok(sum(first)<=n*TRANSPORT_SEED_CAP*TRANSPORT_GAIN*rho+1e-6);
 assert.ok(sum(second)<=sum(first)*TRANSPORT_GAIN*rho+1e-6);
});
