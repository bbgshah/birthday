import test from "node:test";
import assert from "node:assert/strict";
import {createRoomArrival,ROOM_ARRIVAL_MS} from "../src/room-arrival.ts";
import {normalizePhoneInput} from "../src/phone-input.ts";
test("off remains default; legacy enabled mode is persistent",()=>{
 assert.equal(normalizePhoneInput(null).locationIndicator,false);
 assert.equal(normalizePhoneInput({locationIndicator:true}).locationArrivalOnly,false);
 assert.equal(normalizePhoneInput({locationArrivalOnly:true}).locationIndicator,false);
 assert.equal(normalizePhoneInput({locationIndicator:true,locationArrivalOnly:true}).locationArrivalOnly,true);
});
test("arrival needs two consistent samples, ignores boundary noise, expires and does not repeat",()=>{
 const a=createRoomArrival();
 assert.equal(a.sample("Foyer",0),null);
 assert.equal(a.sample("Gallery",600),null);
 assert.equal(a.sample("Foyer",1200),null);
 assert.equal(a.sample("Gallery",1800),null);
 assert.deepEqual(a.sample("Gallery",2400),{label:"Gallery",until:2400+ROOM_ARRIVAL_MS});
 assert.equal(a.sample("Gallery",5199)?.label,"Gallery");
 assert.equal(a.sample("Gallery",5200),null);
 assert.equal(a.sample("Gallery",5800),null);
 assert.equal(a.sample("Foyer",6400),null);
 assert.equal(a.sample("Foyer",7000)?.label,"Foyer");
});
test("blocked transitions discard pending and active titles, resuming never replays",()=>{
 const a=createRoomArrival();
 a.sample("Foyer",0);a.sample("Gallery",600);
 assert.equal(a.sample(null,800),null);
 assert.equal(a.sample("Gallery",1000),null);
 assert.equal(a.sample("Gallery",1600),null);
 a.sample("Foyer",2200);
 assert.equal(a.sample("Foyer",2800)?.label,"Foyer");
 a.reset();
 assert.equal(a.sample("Library",3100),null);
 assert.equal(a.sample("Library",3700),null);
});
