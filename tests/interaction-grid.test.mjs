import test from "node:test";
import assert from "node:assert/strict";
import {createInteractionGrid,reachableHit} from "../src/rooms/interaction-grid.ts";

test("hit broad-phase preserves reachable static targets, moving rigs and registration order",()=>{
 const grid=createInteractionGrid(),items=[];
 const moving={name:"drawer"};
 grid.register(moving);items.push(moving);
 let seed=941;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;};
 for(let i=0;i<400;i++){
   const target={x:random()*100-50,z:random()*120-60,halfWidth:random()*2,halfDepth:random()*2,range:2+random()*3};
   grid.register(target,target);items.push(target);
 }
 let checked=0;
 for(let i=0;i<3000;i++){
   const x=random()*105-52,z=random()*125-62;
   const candidates=grid.candidates(x,z);checked+=candidates.length;
   for(const target of items) {
     if(target===moving||Math.hypot(Math.max(0,Math.abs(x-target.x)-target.halfWidth),
          Math.max(0,Math.abs(z-target.z)-target.halfDepth))<=target.range)assert.ok(candidates.includes(target));
   }
   assert.deepEqual(candidates,items.filter(t=>candidates.includes(t)));
 }
 assert.ok(checked/3000<24);
 const added={x:-9,z:-3,halfWidth:1,halfDepth:1,range:2};
 grid.register(added,added);
 assert.ok(grid.candidates(-9,-3).includes(added));
});
test("unreachable prioritized hit no longer shadows the nearest reachable interaction",()=>{
 const hit=(distance,r,pri)=>({distance,object:{userData:{r,pri}}});
 const near=hit(1,2,false),farPriority=hit(8,2,true),nearPriority=hit(1.5,2,true);
 assert.equal(reachableHit([near,farPriority]),near);
 assert.equal(reachableHit([near,nearPriority,farPriority]),nearPriority);
 assert.equal(reachableHit([farPriority]),null);
});
