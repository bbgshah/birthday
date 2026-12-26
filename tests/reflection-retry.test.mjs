import test from "node:test";
import assert from "node:assert/strict";
import { ReflectionRetry } from "../src/rooms/mansion/reflection-retry.ts";

test("reflection retries never overlap and recover without reloading the room",()=>{
  const retry=new ReflectionRetry();
  assert.equal(retry.begin(0),true);
  for(let i=0;i<30;i++)assert.equal(retry.begin(i),false);
  retry.finish(false,30);
  assert.equal(retry.begin(2029),false);
  assert.equal(retry.begin(2030),true);
  retry.finish(true,2031);
  assert.equal(retry.begin(1e8),false);
});

test("reflection retries remain isolated and cap exponential backoff",()=>{
  const failed=new ReflectionRetry(),other=new ReflectionRetry();
  let now=0;
  for(const delay of [2000,4000,8000,16000,32000,60000,60000]){
    assert.equal(failed.begin(now),true);
    failed.finish(false,now);
    assert.equal(failed.begin(now+delay-1),false);
    now+=delay;
  }
  assert.equal(other.begin(0),true);
  other.finish(true,100);
  assert.equal(failed.begin(now),true);
  assert.equal(other.begin(now),false);
});
