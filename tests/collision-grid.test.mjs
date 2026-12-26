import test from "node:test";
import assert from "node:assert/strict";
import {createCollisionGrid} from "../src/rooms/collision-grid.ts";
function random(seed=913){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function hit(b,x,z,y,m){
 return y>=b.bottom&&y<b.top&&x>=b.x1-m&&x<=b.x2+m&&z>=b.z1-m&&z<=b.z2+m&&!b.open?.();
}
test("indexed broadphase retains exact intersections, negative cells, margins and floor-specific predicates",()=>{
 const rand=random(),blocks=Array.from({length:360},(_,i)=>{
  const x=rand()*85-30,z=rand()*100-50,y=i%2*4.2;
  return {x1:x,x2:x+rand()*5,z1:z,z2:z+rand()*4,bottom:y,top:y+2.7};
 });
 const grid=createCollisionGrid(blocks);let candidates=0;
 for(let i=0;i<10000;i++){
  const x=rand()*90-32,z=rand()*106-53,y=i%2*4.2,m=[-.1,0,.28,.45,.8][i%5];
  const list=grid.candidates(x,z,m);
  assert.deepEqual(list.filter(b=>hit(b,x,z,y,m)),blocks.filter(b=>hit(b,x,z,y,m)));
  if(m<=.45)candidates+=list.length;
 }
 assert.ok(candidates/8000<12);
 const wall={x1:-2.5,x2:0,z1:2.5,z2:2.5,bottom:0,top:2.7};
 blocks.push(wall);
 for(const [x,z] of [[-2.95,2.05],[.45,2.95],[-2.5,2.5],[0,2.5]])assert.ok(grid.candidates(x,z,.45).includes(wall));
});
test("newly registered cinema obstacles and live door state do not become stale",()=>{
 let opened=false;
 const door={x1:1,x2:2,z1:0,z2:.14,bottom:0,top:3,open:()=>opened},blocks=[door],grid=createCollisionGrid(blocks);
 const blocked=()=>grid.candidates(1.5,.2,.28).some(b=>hit(b,1.5,.2,0,.28));
 assert.equal(blocked(),true);opened=true;assert.equal(blocked(),false);
 const appended={x1:1,x2:2,z1:0,z2:1,bottom:0,top:3};blocks.push(appended);
 assert.equal(blocked(),true);assert.equal(grid.candidates(90,90,.28).length,0);
 blocks.pop();assert.equal(blocked(),false);
});
test("unsupported margins and pathological extents safely use original bounds",()=>{
 const blocks=[{x1:-1e6,x2:1e6,z1:-1e6,z2:1e6}];
 const grid=createCollisionGrid(blocks);
 assert.equal(grid.candidates(0,0,.28),blocks);
 assert.equal(grid.candidates(0,0,1),blocks);
 assert.equal(grid.candidates(NaN,0,.28),blocks);
});
