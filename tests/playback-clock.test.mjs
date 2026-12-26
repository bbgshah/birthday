import test from "node:test";
import assert from "node:assert/strict";
import { playheadAt,PlaybackEchoGuard } from "../src/playback-clock.ts";

test("monotonic media timing ignores civil clock jumps, waits and negative elapsed values",()=>{
  const sample={t:17,paused:false,at:1000};
  assert.equal(playheadAt(sample,1500),17.5);
  assert.equal(playheadAt(sample,500),17);
  assert.equal(playheadAt({...sample,paused:true},90000),17);
  assert.equal(playheadAt({...sample,waiting:true},90000),17);
});
test("a remote seek suppresses old decoder reports until its acknowledgement",()=>{
  const guard=new PlaybackEchoGuard();
  const sample={t:42,paused:false,at:0};
  guard.begin(sample,0);
  assert.equal(guard.observe({t:5,paused:true,at:100},100),true);
  assert.equal(guard.observe({t:8,paused:false,at:300},300),true);
  assert.equal(guard.observe({t:42.6,paused:false,at:600},600),true);
  assert.equal(guard.observe({t:31,paused:false,at:750},750),false);
});
test("remote echo suppression expires and clears on source replacement",()=>{
  const guard=new PlaybackEchoGuard(),sample={t:18,paused:true,at:0};
  guard.begin(sample,0);
  assert.equal(guard.observe({t:0,paused:false,at:1200},1200),true);
  assert.equal(guard.observe({t:3,paused:false,at:1600},1600),false);
  guard.begin(sample,2000);guard.clear();
  assert.equal(guard.observe({t:0,paused:false,at:2050},2050),false);
});
