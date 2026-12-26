import test from "node:test";
import assert from "node:assert/strict";
import {revisionGate,fieldRevisions,coalesceDelta,phoneEpoch,mirrorInbox,partySeatKey,partySeatWinner} from "../src/party-revisions.ts";
import {latestPhoneMirror} from "../src/phone-mirror.ts";
import {physicalActionAllowed} from "../src/party-action-policy.ts";
import {mergeState,applySharedBatch} from "../src/party-state.ts";
import {validPartyPacket} from "../src/party-wire.ts";
const plain=x=>JSON.parse(JSON.stringify(x));
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

test("per-stream revisions reject replay, downgrade and delayed older snapshots",()=>{
  const gate=revisionGate(3);
  assert.ok(gate.accept("a"));
  assert.ok(gate.accept("a",7));
  assert.equal(gate.accept("a",7),false);
  assert.equal(gate.accept("a",6),false);
  assert.equal(gate.accept("a"),false);
  assert.ok(gate.accept("b",1)); // independent avatar, not global host clock
  assert.ok(gate.accept("c",2));
  assert.equal(gate.accept("d",3),false);
  gate.forget("a");
  assert.ok(gate.accept("d",3));
  gate.clear();
  assert.ok(gate.accept("a",1)); // newly connected transport
});
test("delayed, duplicate and reordered guest edits keep unrelated fields",()=>{
  const clock=fieldRevisions();
  let pending={};
  for(const [seq,delta] of [
    [8,{s:{gain:3},c:["new>b"]}],
    [5,{s:{gain:1,mute:true},c:["old>b"]}],
    [8,{s:{gain:3}}],
    [9,{lamp:false}],
    [7,{lamp:true}],
  ]){
    const accepted=clock.accept("studio",delta,seq);
    if(accepted)pending=coalesceDelta(pending,accepted);
  }
  assert.deepEqual(plain(pending),{s:{gain:3,mute:true},c:["new>b"],lamp:false});
  const base={s:{gain:0,mute:false},c:[],lamp:true,unrelated:true};
  assert.deepEqual(mergeState(base,pending),{...base,s:{gain:3,mute:true},c:["new>b"],lamp:false});
  assert.equal(clock.accept("studio",{lamp:true}),undefined);
});
test("authority snapshots recover a dropped breaker update and a deferred lift arrival",()=>{
  const gate=revisionGate();
  let pending,actual={stop:0,rearOpen:false,master:true};
  // Revision 1 was dropped; new authoritative snapshot contains both fields.
  if(gate.accept("lift",2))pending={stop:-14,rearOpen:false,master:false};
  if(gate.accept("lift",1))pending={stop:4.2,rearOpen:true,master:true};
  let docked=false;
  const channel={set(v){if(!docked)return false;actual=v;}};
  assert.equal(applySharedBatch(channel,actual,[pending]).status,"deferred");
  if(gate.accept("lift",3))pending={stop:4.2,rearOpen:false,master:true};
  if(gate.accept("lift",2))pending={stop:-14,rearOpen:false,master:false};
  docked=true;
  assert.equal(applySharedBatch(channel,actual,[pending]).status,"applied");
  assert.deepEqual(actual,{stop:4.2,rearOpen:false,master:true});
});
test("phone epochs distinguish a close/reopen even without an intermediate pose",()=>{
  const sender=phoneEpoch();
  const opened=sender.observe(true),closed=sender.observe(false),reopened=sender.observe(true);
  assert.ok(opened<closed&&closed<reopened);
  assert.equal(sender.observe(true),reopened);
  const box=mirrorInbox(1000);
  box.offer({frame:"new",epoch:reopened,receivedAt:5});
  box.offer({frame:"old",epoch:opened,receivedAt:6});
  assert.equal(box.take(true,opened,7),undefined);
  assert.equal(box.take(false,closed,8),undefined);
  assert.equal(box.take(true,reopened,9),"new");
  box.offer({frame:"old",epoch:opened,receivedAt:10});
  assert.equal(box.take(true,reopened,11),undefined);
  box.offer({frame:"expired",epoch:reopened,receivedAt:11});
  assert.equal(box.take(true,reopened,1500),undefined);
  box.offer({frame:"legacy",receivedAt:2000});
  assert.equal(box.take(false,undefined,2001),undefined);
  assert.equal(box.take(true,undefined,2002),undefined);
});
test("held-screen receive decoder keeps one latest frame and cancels stale generation",async()=>{
  const jobs=[],painted=[],released=[],clears=[];
  const mirror=latestPhoneMirror((frame,signal)=>new Promise(resolve=>jobs.push({frame,signal,resolve})),
    frame=>painted.push(frame),frame=>released.push(frame),()=>clears.push(1),10000);
  mirror.setSession(true,1);
  mirror.push("old");
  await wait(0);
  assert.equal(jobs.length,1);
  mirror.push("intermediate");mirror.push("latest-before-close");
  mirror.setSession(false,2);
  assert.ok(jobs[0].signal.aborted);
  mirror.setSession(true,3);
  mirror.push("fresh");mirror.push("freshest");
  await wait(0);
  assert.equal(jobs.length,2);
  jobs[0].resolve("old");
  jobs[1].resolve("fresh");
  await wait(0);
  assert.deepEqual(painted,["fresh"]);
  assert.deepEqual(released,["old","fresh"]);
  assert.equal(jobs.length,3);
  assert.equal(jobs[2].frame,"freshest");
  jobs[2].resolve("freshest");
  await wait(0);
  assert.deepEqual(painted,["fresh","freshest"]);
  mirror.setSession(false);
  assert.equal(clears.length,4);
});
test("a never-settling image cannot wedge a remote handset or paint after timeout",async()=>{
  const painted=[],released=[],jobs=[];
  let done;const recovered=new Promise(resolve=>{done=resolve;});
  const mirror=latestPhoneMirror((frame,signal)=>new Promise(resolve=>{
    jobs.push({frame,signal,resolve});
    // Resolve recovery in the same turn as its decoder starts. The test
    // remains deterministic even if a busy CI worker delays timers.
    if(frame==="recover"){jobs[0].resolve("hung");resolve(frame);}
  }),frame=>{painted.push(frame);done();},frame=>released.push(frame),()=>{},15);
  mirror.setSession(true,1);
  mirror.push("hung");mirror.push("discard");mirror.push("recover");
  await recovered;await Promise.resolve();
  assert.equal(jobs[0].signal.aborted,true);
  assert.equal(jobs[1].frame,"recover");
  assert.deepEqual(painted,["recover"]);
  assert.deepEqual(released,["hung","recover"]);
  mirror.setSession(false);
});
test("deterministic seat claims converge regardless of arrival order and release",()=>{
  const key=partySeatKey({x:4.00001,y:1.2,z:-3});
  const adjacent=partySeatKey({x:4.4,y:1.2,z:-3});
  assert.notEqual(key,adjacent);
  const claims=[{id:"z",seat:key},{id:"a",seat:key},{id:"b",seat:adjacent}];
  assert.equal(partySeatWinner(key,claims),"a");
  assert.equal(partySeatWinner(key,claims.slice().reverse()),"a");
  assert.equal(partySeatWinner(key,claims.filter(p=>p.id!=="a")),"z");
});
test("physical actions require fresh nearby pose on the correct floor, but note release remains safe",()=>{
  assert.ok(physicalActionAllowed("serve",0,{x:28.55,y:1.6,z:5.75}));
  assert.equal(physicalActionAllowed("serve",0,{x:28.55,y:5.8,z:5.75}),false);
  assert.equal(physicalActionAllowed("serve",0,{x:7.55,y:1.6,z:4.8}),false);
  assert.equal(physicalActionAllowed("west-court-shot",.5,undefined),false);
  assert.ok(physicalActionAllowed("piano",-42,undefined));
  assert.ok(physicalActionAllowed("future-nonphysical-command",0,undefined));
});
test("protocol accepts native revisions and seat claim keys while rejecting malformed metadata",()=>{
  const p={id:"guest",n:"Guest",x:1,y:1.2,z:3,ry:0,seated:true,seat:"100:120:300",phone:true,phoneEpoch:2};
  assert.ok(validPartyPacket({k:"pose",p,seq:7},true,"guest"));
  for(const seq of [NaN,-1,0,2.1,Infinity,"2"])assert.equal(validPartyPacket({k:"pose",p,seq},true,"guest"),false);
  assert.equal(validPartyPacket({k:"pose",p:{...p,seated:false},seq:7},true,"guest"),false);
  assert.equal(validPartyPacket({k:"pose",p:{...p,phoneEpoch:-1},seq:7},true,"guest"),false);
});

test("aggregate media fault status is bounded, distinguishes decode failure and expires old reports",async()=>{
  const {mediaFault,readinessFaultCount,readinessFaultLabel,validReadinessFaults}=await import("../src/party-media-status.ts");
  assert.equal(mediaFault({code:3},false),"decode");
  assert.equal(mediaFault({code:4},true),"decode");
  assert.equal(mediaFault(null,true),"gesture");
  const reports=new Map([["a",{at:100,fault:"decode"}],["b",{at:100,fault:"network"}],["c",{at:0,fault:"gesture"}]]);
  const faults=readinessFaultCount(["a","b","c"],reports,undefined,3550);
  assert.deepEqual(faults,{decode:1,network:1,gesture:0});
  assert.equal(readinessFaultLabel(faults)," · 1 cannot decode · 1 network error");
  assert.ok(validReadinessFaults(faults));
  assert.equal(validReadinessFaults({decode:7,network:0,gesture:0}),false);
  assert.equal(validPartyPacket({k:"buffer",id:"video",round:1,percent:0,fault:"decode"},true,"guest"),true);
  assert.equal(validPartyPacket({k:"buffer",id:"video",round:1,percent:0,fault:"private file name"},true,"guest"),false);
});

test("only accepted game actions relay, and host snapshots reconcile optimistic draughts",async()=>{
  const {partyAction,receiveAction,sharedPanel}=await import("../src/party-state.ts");
  const {createDraughtsGame}=await import("../src/rooms/mansion/draughts.ts");
  const {authoritativeGameChannel,hostGameChannel}=await import("../src/party-action-policy.ts");
  const game=createDraughtsGame(),initial=game.state();
  const first=game.legal()[0];
  assert.ok(game.receive(first.from*64+first.to));
  game.set(initial);assert.equal(game.state().revision,1);
  game.set(initial,true);assert.equal(game.state().revision,0);
  partyAction("test-failed-action",()=>false);
  assert.equal(receiveAction("test-failed-action",0),false);
  assert.equal(receiveAction("unknown",0),undefined);
  assert.ok(hostGameChannel(authoritativeGameChannel("west-court-reset")));
  const old=globalThis.window;globalThis.window={};
  try{
    sharedPanel("test-game",game.state,next=>game.set(next,true),"host");
    assert.deepEqual(window.SyncShared["test-game"].guestPatch({revision:999}),{});
  }finally{globalThis.window=old;}
});
