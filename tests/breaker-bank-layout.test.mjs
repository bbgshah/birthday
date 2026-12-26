import test from "node:test";
import assert from "node:assert/strict";
import {breakerBankLayout} from "../src/rooms/auditorium/breaker-bank-layout.ts";
test("original bank layout stays aligned; extension feeders receive real non-overlapping cells",()=>{
 const baseline=breakerBankLayout(14,false);
 assert.deepEqual(baseline.offset(0),{x:.5,y:.21});
 assert.equal(baseline.columns,3);assert.equal(baseline.rows,5);
 for(const n of [14,16,17,20,24,30,42,64]){
  const plan=breakerBankLayout(n,false);
  const pts=Array.from({length:n},(_,i)=>plan.offset(i));
  const atlas=Array.from({length:n+2},(_,i)=>plan.atlasCell(i));
  assert.equal(new Set(atlas.map(c=>c.x+"/"+c.y)).size,n+2);
  assert.ok(atlas.every(c=>c.x+plan.cellWidth<=plan.atlasColumns*plan.cellWidth&&c.y+plan.cellHeight<=plan.atlasRows*plan.cellHeight));
  assert.ok(pts.every(p=>Math.abs(p.x)+plan.labelWidth/2<.76&&p.y-plan.labelHeight/2>=-1.1));
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)
   assert.ok(Math.abs(pts[i].x-pts[j].x)>=plan.labelWidth||Math.abs(pts[i].y-pts[j].y)>=plan.labelHeight);
 }
});
test("mobile label atlas has lower texture memory and never overwrites cabinet nameplate",()=>{
 const large=breakerBankLayout(17,false),small=breakerBankLayout(17,true);
 assert.equal(large.nameplate,18);assert.equal(small.nameplate,18);
 assert.ok(small.cellWidth*small.cellHeight<large.cellWidth*large.cellHeight);
});
