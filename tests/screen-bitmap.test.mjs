import test from "node:test";
import assert from "node:assert/strict";
import {boundedScreenBitmap} from "../src/rooms/mansion/screen-bitmap.ts";
test("a successful bitmap stays owned by the caller and is not prematurely closed",async()=>{
 let closed=0;const bitmap={close:()=>closed++};
 assert.equal(await boundedScreenBitmap(Promise.resolve(bitmap),30),bitmap);
 assert.equal(closed,0);bitmap.close();assert.equal(closed,1);
});
test("a hung bitmap export settles to fallback and releases a late successful bitmap exactly once",async()=>{
 let resolve,closed=0;const pending=new Promise(r=>{resolve=r;});
 await assert.rejects(boundedScreenBitmap(pending,10),/timed out/);
 resolve({close:()=>closed++});await new Promise(r=>setImmediate(r));
 assert.equal(closed,1);
});
test("a native rejection is preserved, and a late rejection after timeout is consumed",async()=>{
 const err=new Error("native export rejected");
 await assert.rejects(boundedScreenBitmap(Promise.reject(err),30),e=>e===err);
 let reject;const pending=new Promise((_,r)=>{reject=r;});
 await assert.rejects(boundedScreenBitmap(pending,10),/timed out/);
 reject(err);await new Promise(r=>setImmediate(r));
});
