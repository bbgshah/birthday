import test from "node:test";
import assert from "node:assert/strict";
import {createLazyRoom} from "../src/rooms/lazy-room.ts";
const turn=()=>new Promise(resolve=>setImmediate(resolve));

test("closing a room during an asynchronous import warms the cache without attaching or duplicating state",async()=>{
 let resolveLoad,loads=0;
 const actions=[];
 const content={candle:true};
 const room=createLazyRoom({
  now:()=>0,status:value=>actions.push(value),
  load:()=>{loads++;return new Promise(resolve=>resolveLoad=resolve)},
  attach:value=>actions.push(value),detach:()=>actions.push("detached")
 });
 room.setOccupied(true);
 await turn();
 room.setOccupied(false);
 resolveLoad(content);await turn();
 assert.equal(room.content,content);
 assert.equal(room.attached,false);
 assert.deepEqual(actions,["loading","ready"]);
 room.setOccupied(true);
 room.setOccupied(true);
 assert.deepEqual(actions,["loading","ready",content]);
 content.candle=false;
 room.setOccupied(false);room.setOccupied(true);
 assert.equal(loads,1);assert.equal(room.content.candle,false);
 assert.deepEqual(actions,["loading","ready",content,"detached",content]);
});

test("failed lazy room imports retry with bounded exponential backoff while player waits",async()=>{
 let now=0,loads=0,attaches=0;
 const states=[];
 const room=createLazyRoom({
  now:()=>now,status:value=>states.push(value),
  load:async()=>{if(++loads<3)throw Error("not available");return {}},
  attach:()=>attaches++,detach:()=>{}
 });
 room.setOccupied(true);await turn();
 assert.equal(loads,1);
 now=2999;room.setOccupied(true);await turn();assert.equal(loads,1);
 now=3000;room.setOccupied(true);await turn();assert.equal(loads,2);
 now=8999;room.setOccupied(true);await turn();assert.equal(loads,2);
 now=9000;room.setOccupied(true);await turn();assert.equal(loads,3);assert.equal(attaches,1);
 assert.deepEqual(states,["loading","retry","loading","retry","loading","ready"]);
});
test("restore may await the existing off-scene load and inspect collision content without attaching",async()=>{
 let attaches=0,loads=0,complete;
 const room=createLazyRoom({now:()=>0,load:()=>{loads++;return new Promise(resolve=>complete=resolve);},attach:()=>attaches++,detach(){},status(){}});
 const first=room.warm(),duplicate=room.warm();
 assert.equal(first,duplicate);
 await Promise.resolve();assert.equal(loads,1);
 complete({blocks:[1,2]});await first;
 assert.deepEqual(room.content.blocks,[1,2]);assert.equal(room.attached,false);assert.equal(attaches,0);
 room.setOccupied(true);assert.equal(room.attached,true);assert.equal(attaches,1);
});
