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
