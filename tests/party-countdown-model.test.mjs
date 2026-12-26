import test from "node:test";
import assert from "node:assert/strict";
import {validCountdown,countdownText,localDateTimeValue,COUNTDOWN_RANGE_MS} from "../src/party-countdown-model.ts";
test("shared target is bounded, displays whole remaining seconds and can be cleared",()=>{
 const now=1_800_000_000_000;
 assert.equal(validCountdown(now+60_000,now),true);
 assert.equal(validCountdown(0,now),true);
 assert.equal(validCountdown(now+COUNTDOWN_RANGE_MS+1,now),false);
 assert.equal(validCountdown(Infinity,now),false);
 assert.equal(validCountdown("123",now),false);
 assert.equal(countdownText(now+61_001,now),"00:01:02");
 assert.equal(countdownText(now,now),"It’s time!");
 assert.equal(countdownText(0,now),"No countdown set");
 assert.match(localDateTimeValue(now),/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
});

test("countdown snapshot and local target use the same shared panel without accepting invalid values",async()=>{
 const old=globalThis.window;globalThis.window={};
 try{
   const {installPartyCountdown,getPartyCountdown,setPartyCountdown,COUNTDOWN_KEY}=await import("../src/party-countdown.ts");
   installPartyCountdown();
   const deadline=Date.now()+30_000;
   assert.equal(setPartyCountdown(deadline),true);
   const panel=window.SyncShared[COUNTDOWN_KEY];
   assert.deepEqual(panel.get(),{deadline});
   panel.set({deadline:deadline+1000});assert.equal(getPartyCountdown(),deadline+1000);
   panel.set({deadline:Infinity});assert.equal(getPartyCountdown(),deadline+1000);
   panel.set({deadline:0});assert.equal(getPartyCountdown(),0);
 }finally{globalThis.window=old;}
});
