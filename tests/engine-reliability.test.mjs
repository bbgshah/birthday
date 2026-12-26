import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { disposeGroup } from '../src/nyc/mesh.ts';
import { PackCache, download, readLimited } from '../src/nyc/pack-cache.ts';
import { FramePressure, deadline, StartupTimeout } from '../src/nyc/session-policy.ts';

const row = new Uint8Array([3,1,4,1,5,9]);
const bytes = buf=>[...new Uint8Array(buf)];
const partial = (a,b,total=6)=>new Response(row.slice(a,b+1),{
  status:206,headers:{'Content-Range':'bytes '+a+'-'+b+'/'+total}
});

test('200 fallback coalesces simultaneous reads and does not expose resident storage',async()=>{
  let n=0;
  const cache=new PackCache(async()=>{n++;return new Response(row)});
  const [a,b,c]=await Promise.all([0,2,4].map(i=>cache.member('a',6,i,2)));
  assert.deepEqual([bytes(a),bytes(b),bytes(c)],[[3,1],[4,1],[5,9]]);
  new Uint8Array(b).fill(0);
  assert.deepEqual(bytes(await cache.member('a',6,2,2)),[4,1]);
  assert.equal(n,1);
  assert.deepEqual(cache.stats(),{bytes:6,entries:1,probing:0});
});

test('206 slices use LRU by actual byte count and repeat visits are hits',async()=>{
  const reads=[];
  const cache=new PackCache(async(_,options)=>{
    const [,start,end]=/bytes=(\d+)-(\d+)/.exec(options.headers.Range);
    reads.push(+start);return partial(+start,+end);
  },4);
  for(const i of [0,2,0,4,0,2]){
    assert.deepEqual(bytes(await cache.member('a',6,i,2)),[...row.slice(i,i+2)]);
    assert.ok(cache.stats().bytes<=4);
  }
  assert.deepEqual(reads,[0,2,4,2]);
  cache.invalidate('a',2);
  assert.equal(cache.stats().bytes,2);
});

test('malformed ranges, oversized chunks and absent bytes fail closed and permit retry',async()=>{
  const replies=[partial(1,2),partial(0,1,7),new Response(row.slice(0,3)),new Response(null,{status:503}),partial(0,1)];
  const cache=new PackCache(async()=>replies.shift());
  for(const [size,i,n] of [[6,-1,2],[6,5,2],[450001,0,2],[6,0,0],[6,NaN,2]]){
    await assert.rejects(cache.member('a',size,i,n),/Unknown/);
  }
  for(let j=0;j<4;j++){
    await assert.rejects(cache.member('a',6,0,2));
    assert.deepEqual(cache.stats(),{entries:0,bytes:0,probing:0});
  }
  assert.deepEqual(bytes(await cache.member('a',6,0,2)),[3,1]);
  await assert.rejects(readLimited(new Response(row),4),/budget/);
  await assert.rejects(readLimited(new Response(row,{headers:{'content-length':'100'}}),8),/budget/);
});

test('unresponsive download is aborted, queued probe can proceed',async()=>{
  let first=true;
  const cache=new PackCache(async(_,opts)=>{
    if(!first)return new Response(row);
    first=false;
    return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(Error('aborted'))));
  },16,15);
  const one=cache.member('a',6,0,2),two=cache.member('a',6,2,2);
  await assert.rejects(one,/aborted/);
  assert.deepEqual(bytes(await two),[4,1]);
  await assert.rejects(download('a',20,undefined,async()=>partial(0,1)),/unavailable/);
});

test('release instance buffers and render bindings without touching shared material',()=>{
  const group=new THREE.Group(),nested=new THREE.Group(),m=new THREE.MeshBasicMaterial();
  const one=new THREE.InstancedMesh(new THREE.BoxGeometry(),m,3),two=new THREE.Mesh(new THREE.BoxGeometry(),m);
  one.setColorAt(0,new THREE.Color());
  group.add(nested);nested.add(one,two);
  new THREE.Group().add(group);
  const released=[];
  for(const [label,resource] of Object.entries({one,two,matrix:one.instanceMatrix,color:one.instanceColor,
    geo:one.geometry,geo2:two.geometry,material:m}))resource.addEventListener('dispose',()=>released.push(label));
  disposeGroup(group);
  assert.equal(group.parent,null);
  assert.deepEqual(released.sort(),['color','geo','geo2','matrix','one','two']);
  m.dispose();
});

test('Auto ignores isolated stalls, idle recovery and cooldown, recovers after sustained motion',()=>{
  const q=new FramePressure();
  let t=0,low=false;
  const step=(ms,active=true)=>low=q.sample(t+=ms,ms,low,active);
  step(1000);for(let i=0;i<10;i++)step(16);
  assert.equal(low,false);
  for(let i=0;i<8;i++)step(90);
  assert.equal(low,true);
  for(let i=0;i<200;i++)step(16);
  assert.equal(low,true);
  for(let i=0;i<900;i++)step(16,false);
  assert.equal(low,true);
  for(let i=0;i<150;i++)step(16);
  assert.equal(low,false);
  for(let i=0;i<10;i++)step(90);
  assert.equal(low,false);
});

test('late renderer is retired exactly once and cannot win a deadline race',async()=>{
  let release;
  const old=new Promise(resolve=>{release=resolve}), retired=[];
  await assert.rejects(deadline(old,10,v=>retired.push(v)),StartupTimeout);
  release(1);await Promise.resolve();
  assert.equal(await deadline(Promise.resolve(2),100,v=>retired.push(v)),2);
  assert.deepEqual(retired,[1]);
});

import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { trackBatch } from '../src/nyc/retire.ts';

test('shipping inventory fits both response and inflated data budgets',()=>{
  const read=name=>readFileSync(new URL('../public/nyc-data/'+name,import.meta.url));
  const raw=read('manifest.json'), m=JSON.parse(raw);
  assert.ok(raw.length<=500000);
  const rows=new Map();
  for(const [name,n] of Object.entries(m.packSizes)){
    const bytes=read(name);
    assert.equal(bytes.length,n);
    assert.ok(n<=450000);
    rows.set(name,bytes);
  }
  assert.ok([...rows.values()].reduce((sum,b)=>sum+b.length,0)<=4*1024*1024);
  for(const [id,[name,start,n]] of Object.entries(m.tiles)){
    const json=gunzipSync(rows.get(name).subarray(start,start+n));
    assert.ok(json.length<=1000000);
    assert.equal(JSON.parse(json).id,id);
  }
  const overview=read('map.json.gz');
  assert.ok(overview.length<=500000 && gunzipSync(overview).length<=1000000);
});

test('shared shader handoff retains one detached binding and drains on replacement or shutdown',async()=>{
  const material=new THREE.MeshBasicMaterial();
  const retired=[], geometry=[];
  function draw(i){
    const m=new THREE.Mesh(new THREE.BoxGeometry(),material);
    m.addEventListener('dispose',()=>retired.push(i));
    m.geometry.addEventListener('dispose',()=>geometry.push(i));
    trackBatch(m);
    m.onAfterRender();
    return m;
  }
  const a=draw(1), b=draw(2);
  disposeGroup(new THREE.Group().add(a,b));
  assert.equal(a.parent,null);
  assert.deepEqual(geometry,[1,2]);
  assert.deepEqual(retired,[2]);
  const c=draw(3);
  await Promise.resolve();
  assert.deepEqual(retired,[2,1]);
  disposeGroup(new THREE.Group().add(c));
  material.dispose();
  assert.deepEqual(retired,[2,1,3]);
});
