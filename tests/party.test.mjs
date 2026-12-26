import test from 'node:test';
import assert from 'node:assert/strict';
import {bufferPercent,groupProgress} from '../src/drive-buffer.ts';
import {changes,mergeState,receiveAction,partyAction} from '../src/party-state.ts';

test('Drive measures ten contiguous seconds and caps at the end',()=>{
  const media={duration:120,currentTime:5,readyState:3,buffered:{length:2,start:i=>[0,12][i],end:i=>[10,40][i]}};
  assert.equal(bufferPercent(media),50);
  assert.equal(bufferPercent({...media,currentTime:11}),0);
  assert.equal(bufferPercent({...media,currentTime:30}),100);
  assert.equal(bufferPercent({...media,currentTime:31}),90);
  assert.equal(bufferPercent({...media,currentTime:38,duration:40}),100);
  assert.equal(bufferPercent({...media,seeking:true}),0);
  assert.equal(bufferPercent({...media,error:{}}),0);
  assert.equal(bufferPercent({...media,duration:NaN}),0);
});

test('new and stale connections hold the group until ready or disconnected',()=>{
  const reports=new Map([['a',{at:100,percent:100}]]);
  assert.deepEqual(groupProgress(['a','b'],reports,100,500),{minimum:0,ready:2,total:3});
  assert.equal(groupProgress(['a'],reports,100,500).minimum,100);
  assert.equal(groupProgress(['a'],reports,75,500).minimum,75);
  assert.equal(groupProgress(['a'],reports,100,4000).minimum,0);
  assert.equal(groupProgress([],reports,100,4000).minimum,100);
});

test('simultaneous rack and light edits merge without reverting unrelated fields',()=>{
  const before={s:{mix:{gain:0,mute:0}},lamp:false,c:['a>b']};
  const delta=changes(before,{...before,s:{mix:{gain:3,mute:0}}});
  const local={s:{mix:{gain:0,mute:1}},lamp:true,c:[]};
  assert.deepEqual(mergeState(local,delta),{...local,s:{mix:{gain:3,mute:1}}});
  assert.deepEqual(mergeState(local,{unknown:1,lamp:1}),local);
  assert.deepEqual(mergeState(before,changes(before,local)),local);
});
test('remote actions run once without retransmission',()=>{
  let calls=0;
  partyAction('serve',()=>calls++);
  receiveAction('serve',0);
  receiveAction('serve',NaN);
  receiveAction('unknown',0);
  assert.equal(calls,1);
});

test('a remote phone event cannot operate the local phone',async()=>{
  const {replay}=await import('../src/ui-sync.ts');
  // No DOM is present. Even attempting to resolve a phone target fails this test.
  replay({k:'ui',root:'phone',type:'click',path:[],tag:'DIV'});
  replay({k:'ui',root:'phone',type:'input',path:[1],tag:'INPUT',v:'test'});
});

test('pocket shortcut requires two upward strokes or an unmodified P press',async()=>{
  const {pocketControls}=await import('../src/rooms/pocket.ts');
  const stage=new EventTarget();
  globalThis.window=new EventTarget();
  let opens=0,chats=0;
  // Simulate input timing independently of test-runner scheduling.
  let time=0;
  const fire=(el,type,data)=>{
    const event=Object.assign(new Event(type),data);
    Object.defineProperty(event,'timeStamp',{value:time+=16});
    return el.dispatchEvent(event);
  };
  const touch=(type,id,y)=>fire(type==='pointerdown'?stage:window,type,{pointerType:'touch',pointerId:id,clientX:20*id,clientY:y,isPrimary:id===1});
  try {
    pocketControls(stage,()=>true,()=>{},()=>opens++,()=>chats++);
    touch('pointerdown',1,180);
    touch('pointermove',1,100);
    assert.equal(opens,0);
    touch('pointerdown',2,180);
    touch('pointermove',1,90);
    assert.equal(opens,0);
    touch('pointermove',2,100);
    touch('pointermove',2,80);
    assert.equal(opens,1);
    fire(window,'keydown',{code:'KeyP',ctrlKey:true});
    fire(window,'keydown',{code:'KeyP',repeat:true});
    assert.equal(opens,1);
    fire(window,'keydown',{code:'KeyP'});
    assert.equal(opens,2);
    touch('pointerdown',1,60);
    touch('pointerdown',2,60);
    touch('pointermove',1,150);
    assert.equal(chats,0);
    touch('pointermove',2,150);
    touch('pointermove',2,170);
    assert.equal(chats,1);
    assert.equal(opens,2);
  } finally { delete globalThis.window; }
});

test("a paused guest stalled at 22% primes once and rejoins at the held time",async()=>{
  const {guestPreload}=await import("../src/drive-buffer.ts");
  const old=globalThis.window, doc=globalThis.document;
  globalThis.window=globalThis;
  globalThis.document={hidden:false};
  const preload=guestPreload();
  let end=7.2,plays=0;
  const video={currentTime:5,duration:90,readyState:3,paused:true,muted:false,playbackRate:1,
    dataset:{},buffered:{length:1,start:()=>5,end:()=>end},
    pause(){this.paused=true;},async play(){plays++;this.paused=false;}};
  try {
    preload.align("song/1/5");
    assert.equal(bufferPercent(video),22);
    preload.tick(video,5,0);
    preload.tick(video,5,2999);
    assert.equal(plays,0);
    preload.tick(video,5,3000);
    assert.equal(video.muted,true);
    assert.equal(preload.align("song/1/5"),true);
    video.currentTime=5.25;
    end=17;
    preload.tick(video,5,3500);
    assert.equal(video.currentTime,5);
    assert.equal(video.paused,true);
    assert.equal(video.muted,false);
    assert.equal(video.playbackRate,1);
    assert.equal(bufferPercent(video),100);
    assert.equal(plays,1);
    preload.align("song/2/5");
    end=7.2;
    video.play=async()=>{throw new Error("gesture required");};
    preload.tick(video,5,4000);
    preload.tick(video,5,7000);
    await Promise.resolve();
    assert.equal(preload.running(),false);
    assert.equal(video.muted,false);
    assert.equal(preload.tick(video,5,10001),true);
  } finally {
    preload.reset();
    if(old===undefined)delete globalThis.window;else globalThis.window=old;
    if(doc===undefined)delete globalThis.document;else globalThis.document=doc;
  }
});

test('Server playback tolerates jitter and corrects only persistent large drift',async()=>{
  const {playbackGuard}=await import('../src/drive-buffer.ts');
  const g=playbackGuard();
  for(let t=0;t<5000;t+=1000)assert.equal(g.seek(.65,t),false);
  assert.equal(g.seek(-3,5000),false);
  assert.equal(g.seek(3,6000),false);
  assert.equal(g.seek(3,7000),false);
  assert.equal(g.seek(3,8000),true);
  assert.equal(g.seek(3,10000),false);
  assert.equal(g.seek(3,12000),false);
  g.reset();
  assert.equal(g.seek(-4,13000),false);
  assert.equal(g.seek(-4,15000),true);
});

test('a single low guest report cannot pause a healthy party',async()=>{
  const {playbackGuard}=await import('../src/drive-buffer.ts');
  const g=playbackGuard();
  assert.equal(g.rebuffer(0,0),false);
  assert.equal(g.rebuffer(100,250),false);
  assert.equal(g.rebuffer(2,1100),false);
  assert.equal(g.rebuffer(0,1600),false);
  assert.equal(g.rebuffer(0,1850),true);
  g.reset();
  assert.equal(g.rebuffer(0,2000),false);
});

test("decoder range invalidation is unready rather than throwing during a shared preload",async()=>{
 const {bufferPercent,tryMediaSeek}=await import("../src/drive-buffer.ts");
 const media={duration:90,currentTime:5,readyState:3,seeking:false,error:null,buffered:{length:1,start(){throw new Error("range replaced");},end(){return 20;}}};
 assert.equal(bufferPercent(media),0);
 Object.defineProperty(media,"currentTime",{get:()=>5,set(){throw new Error("metadata replaced");}});
 assert.equal(tryMediaSeek(media,6),false);
 assert.equal(tryMediaSeek(media,NaN),false);
 const good={currentTime:3,readyState:2,error:null};assert.equal(tryMediaSeek(good,7),true);assert.equal(good.currentTime,7);
});
test("guest warm-up always restores audio and marker when a decoder rejects the return seek",async()=>{
 const {guestPreload}=await import("../src/drive-buffer.ts");
 const old=globalThis.window;
 globalThis.window=globalThis;
 const preload=guestPreload();
 let position=5,failSeek=false,failRate=false,end=7.2;
 const video={duration:90,readyState:3,paused:true,muted:false,dataset:{},seeking:false,error:null,
   buffered:{length:1,start:()=>5,end:()=>end},
   get currentTime(){return position;},set currentTime(v){if(failSeek)throw Error("decoder reset");position=v;},
   get playbackRate(){return this.rate??1;},set playbackRate(v){if(failRate)throw Error("unsupported");this.rate=v;},
   pause(){this.paused=true;},async play(){this.paused=false;}};
 try{
   preload.align("media/1/5");preload.prime(video,5,0);
   assert.equal(video.muted,true);assert.equal(video.dataset.preloading,"1");
   position=5.3;end=18;failSeek=true;
   assert.doesNotThrow(()=>preload.tick(video,5,500));
   assert.equal(preload.running(),false);assert.equal(video.muted,false);assert.equal(video.playbackRate,1);
   assert.equal(video.dataset.preloading,undefined);assert.equal(video.paused,true);
   preload.align("media/2/5");failSeek=false;failRate=true;end=7;
   assert.doesNotThrow(()=>preload.prime(video,5,1000));
   assert.equal(preload.running(),false);assert.equal(video.muted,false);assert.equal(video.dataset.preloading,undefined);
 }finally{
   preload.reset();if(old===undefined)delete globalThis.window;else globalThis.window=old;
 }
});
