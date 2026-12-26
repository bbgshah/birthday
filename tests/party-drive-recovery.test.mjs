import test from "node:test";
import assert from "node:assert/strict";
import {driveNetworkRecovery,freshHostHeartbeat,resumeGate,permissionProbe,HOST_HEARTBEAT_TIMEOUT_MS} from "../src/party-drive-recovery.ts";
import {groupProgress,playbackGuard} from "../src/drive-buffer.ts";
import {revisionGate} from "../src/party-revisions.ts";
function fixture(){
 return {src:"https://example.invalid/mock-authorized-stream",error:null,duration:90,readyState:3,seeking:false,currentTime:45,paused:false,muted:false,loads:0,plays:0,
 pause(){this.paused=true;},load(){this.loads++;this.readyState=0;this.error=null;this.currentTime=0;},async play(){this.plays++;this.paused=false;}};
}
test("Network recovery reloads only the same selection and restores held time without calling play",()=>{
 const r=driveNetworkRecovery(),v=fixture();v.error={code:2};
 assert.equal(r.tick(v,"a",45,0,true),true);assert.equal(v.loads,0);
 r.tick(v,"a",45,749,true);assert.equal(v.loads,0);
 r.tick(v,"a",45,750,true);assert.equal(v.loads,1);assert.equal(v.currentTime,0);assert.equal(v.paused,true);
 assert.equal(r.position(),45);assert.equal(r.tick(v,"a",0,1000,true),true);
 v.readyState=1;r.tick(v,"a",0,1100,true);assert.equal(v.currentTime,45);
 v.seeking=true;assert.equal(r.tick(v,"a",0,1200,true),true);
 v.seeking=false;v.readyState=3;assert.equal(r.tick(v,"a",0,1250,true),false);
 assert.equal(r.position(),undefined);assert.equal(v.plays,0);assert.ok(v.paused);
});
test("Network reload attempts are bounded, rate limited, visibility gated and reset on source change",()=>{
 const r=driveNetworkRecovery(),v=fixture();v.error={code:2};
 r.tick(v,"a",45,0,false);r.tick(v,"a",45,20000,false);assert.equal(v.loads,0);
 r.tick(v,"a",45,20000,true);assert.equal(v.loads,1);
 v.error={code:2};r.tick(v,"a",45,21999,true);assert.equal(v.loads,1);
 r.tick(v,"a",45,22000,true);assert.equal(v.loads,2);
 v.error={code:2};r.tick(v,"a",45,28000,true);assert.equal(v.loads,3);
 v.error={code:2};r.tick(v,"a",45,120000,true);assert.equal(v.loads,3);assert.equal(r.exhausted(),true);
 r.restart(120000);r.tick(v,"a",45,120000,true);assert.equal(v.loads,4);
 r.tick(v,"b",0,120100,true);assert.equal(r.attempts(),0);assert.equal(r.active(),false);
});
test("Permanent decoder faults and cached/local sources do not trigger automatic reload",()=>{
 const r=driveNetworkRecovery(),v=fixture();v.error={code:4};
 assert.equal(r.tick(v,"a",45,0,true),false);assert.equal(v.loads,0);
 v.src="blob:cached-title";v.error={code:2};r.tick(v,"b",45,10000,true);assert.equal(v.loads,0);
 v.src="data:video/mock";r.tick(v,"c",45,20000,true);assert.equal(v.loads,0);
 assert.equal(r.active(),false);
});
test("Fresh host authority expires safely; stale remote readiness contributes zero",()=>{
 assert.equal(freshHostHeartbeat({at:100},100),true);
 assert.equal(freshHostHeartbeat({at:100},100+HOST_HEARTBEAT_TIMEOUT_MS-1),true);
 assert.equal(freshHostHeartbeat({at:100},100+HOST_HEARTBEAT_TIMEOUT_MS),false);
 assert.equal(freshHostHeartbeat(null,100),false);assert.equal(freshHostHeartbeat({at:500},100),false);
 const reports=new Map([["a",{at:100,percent:100}]]);
 const guard=playbackGuard();
 assert.equal(guard.rebuffer(groupProgress(["a"],reports,100,3599).minimum,3599),false);
 assert.equal(guard.rebuffer(groupProgress(["a"],reports,100,3600).minimum,3600),false);
 assert.equal(guard.rebuffer(groupProgress(["a"],reports,100,4350).minimum,4350),true);
 assert.equal(groupProgress([],reports,100,4350).minimum,100);
});
test("Sequence gate rejects reordered and duplicate same-round reports and old unsequenced data",()=>{
 const gate=revisionGate();assert.equal(gate.accept("buffer",12),true);assert.equal(gate.accept("buffer",9),false);
 assert.equal(gate.accept("buffer",12),false);assert.equal(gate.accept("buffer",undefined),false);assert.equal(gate.accept("buffer",13),true);
});
test("Pending play token cannot complete a replaced hold or expired permission",()=>{
 const gate=resumeGate();const first=gate.begin(100);assert.ok(first);assert.equal(gate.begin(101),undefined);
 assert.equal(gate.expired(5099),false);assert.equal(gate.expired(5100),true);
 gate.invalidate();const next=gate.begin(5100);assert.ok(next>first);assert.equal(gate.finish(first),false);
 assert.equal(gate.pending(),true);assert.equal(gate.finish(next),true);assert.equal(gate.pending(),false);
});
test("A muted permission probe restores paused state, time and mute regardless of completion",async()=>{
 const v=fixture();v.paused=true;const p=permissionProbe();let failures=0;
 v.play=async()=>{assert.equal(v.muted,true);v.paused=false;v.currentTime=46;};
 assert.equal(p.start(v,()=>failures++),true);await Promise.resolve();await Promise.resolve();
 assert.equal(p.active(),false);assert.equal(v.muted,false);assert.equal(v.currentTime,45);assert.equal(v.paused,true);assert.equal(failures,0);
 let resolve;v.play=()=>new Promise(r=>{resolve=r;});
 p.start(v,()=>failures++);assert.equal(p.active(),true);p.stop();assert.equal(v.muted,false);assert.equal(v.paused,true);
 resolve();await Promise.resolve();assert.equal(failures,0);
 v.play=async()=>{throw new Error("gesture");};p.start(v,()=>failures++);await Promise.resolve();await Promise.resolve();
 assert.equal(v.muted,false);assert.equal(v.paused,true);assert.equal(failures,1);
});

test("A hung metadata reload retries on bounded watchdog and can be manually retried without play",()=>{
 const r=driveNetworkRecovery(),v=fixture();v.error={code:2};r.tick(v,"a",45,0,true);r.tick(v,"a",45,750,true);
 r.tick(v,"a",45,15749,true);assert.equal(v.loads,1);r.tick(v,"a",45,15750,true);assert.equal(v.loads,2);
 r.tick(v,"a",45,30750,true);assert.equal(v.loads,3);r.tick(v,"a",45,45750,true);assert.equal(r.exhausted(),true);
 r.restart(45750);r.tick(v,"a",45,45750,true);assert.equal(v.loads,4);assert.equal(v.plays,0);
});
