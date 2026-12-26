import test from "node:test";
import assert from "node:assert/strict";
import {boundedPhoneDecode,PHONE_DECODE_TIMEOUT_MS} from "../src/phone-decode.ts";

test("phone SVG decode has a bounded capture slot and preserves normal success/failure",async()=>{
  assert.ok(PHONE_DECODE_TIMEOUT_MS>0&&PHONE_DECODE_TIMEOUT_MS<1500);
  await boundedPhoneDecode(Promise.resolve(),20);
  await assert.rejects(boundedPhoneDecode(Promise.reject(new Error("decoder failure")),20),/decoder failure/);
  await assert.rejects(boundedPhoneDecode(new Promise(()=>{}),10),/timed out/);
});
test("late decode rejection is consumed after the fallback timeout",async()=>{
  let reject;
  const late=new Promise((_,r)=>{reject=r;});
  await assert.rejects(boundedPhoneDecode(late,6),/timed out/);
  reject(new Error("late decoder failure"));
  await new Promise(r=>setTimeout(r,12));
});
