import test from "node:test";
import assert from "node:assert/strict";
import { mobileRackUploadBudget,rackUploadBudget,RoundRobinRefresh } from "../src/rooms/auditorium/studio/rack-refresh.ts";

test("state changes never bypass the mobile canvas upload cap",()=>{
 assert.equal(mobileRackUploadBudget(),3);
 assert.equal(mobileRackUploadBudget(1),2);
 assert.equal(mobileRackUploadBudget(3),0);
 let cursor=new RoundRobinRefresh(),painted=new Set();
 for(let i=0;i<15;i++){
   let calls=0;
   const used=cursor.run(30,mobileRackUploadBudget(1),n=>{calls++;painted.add(n);return true;});
   assert.equal(calls,2);assert.equal(used,2);
 }
 assert.equal(painted.size,30,"every visible plate is serviced under sustained invalidations");
});

test("invisible or already-current plates do not consume the upload budget",()=>{
 const cursor=new RoundRobinRefresh(),seen=[];
 const used=cursor.run(20,3,n=>{if(n%7!==0)return false;seen.push(n);return true;});
 assert.equal(used,3);assert.deepEqual(seen,[0,7,14]);
 const fresh=[];
 assert.equal(cursor.run(20,1,n=>{fresh.push(n);return true;}),1);
 assert.deepEqual(fresh,[15]);
});

test("desktop dirty refresh also drains visible work in a bounded fair queue",()=>{
 assert.equal(rackUploadBudget(false),6);assert.equal(rackUploadBudget(false,1),5);
 const rr=new RoundRobinRefresh(),seen=new Set();
 for(let i=0;i<12;i++)assert.equal(rr.run(60,rackUploadBudget(false,1),n=>{seen.add(n);return true;}),5);
 assert.equal(seen.size,60);
});
