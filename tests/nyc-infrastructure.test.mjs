// Independent replay against the actual game functions. No renderer or browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { buildingBounds, intersectsBuilding, surfaceAt, tileOrigin, tileID, tileIsLand, tileHeight, insideMansionShell,
  moveWithCollision } from '../src/nyc/model.ts';
import { cityGateReturn, estateToCity, cityStart } from '../src/nyc/site.ts';

const root = new URL('../',import.meta.url);
const read = p => readFileSync(new URL(p, root));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const source = p => read('offline/nyc-infrastructure/'+p);
const asset = p => source('v1/'+p);
const raw = p => read('public/nyc-data/'+p);
const index = JSON.parse(asset('index.json'));
const report = JSON.parse(asset('coverage.json'));
const m = JSON.parse(raw('manifest.json'));
const cache = new Map();
function tile(id){
  const [pack,start,size] = m.tiles[id];
  if (!cache.has(pack)) cache.set(pack,raw(pack));
  const bytes = cache.get(pack).subarray(start,start+size);
  return {base:sha(bytes), t:JSON.parse(gunzipSync(bytes))};
}

test('infrastructure source pins, bounded packs and base tile identity',()=>{
  assert.equal(index.v,1);
  assert.equal(index.sources,sha(source('sources.json')));
  const pins=JSON.parse(source('sources.json'));
  for(const [p,h] of Object.entries(pins.archives)) assert.equal(sha(source(p)),h,p);
  for(const [p,h] of Object.entries(pins.inputs)) assert.equal(sha(read(p)),h,p);
  assert.equal(sha(asset('index.json')),report.storage.index_sha256);
  assert.equal(sha(asset('gate.svg')),report.preview_sha256);
  assert.deepEqual(Object.keys(index.tiles).sort(),Object.keys(m.tiles).sort());
  const ranges=new Map(), buffers=new Map(), internal = new Map();
  let links=0, count=0;
  for (const [name,[n,h]] of Object.entries(index.packs)) {
    assert.ok(n<=450000);
    const b=asset(name);
    assert.equal(b.length,n);
    assert.equal(sha(b),h);
    ranges.set(name,[]);
    buffers.set(name,b);
  }
  for (const [id,[k,o,n,d,h,u]] of Object.entries(index.tiles)) {
    const name='infra-'+k+'.bin';
    const buf=buffers.get(name).subarray(o,o+n);
    assert.equal(sha(buf),h);
    const decoded=gunzipSync(buf,{maxOutputLength:256000});
    assert.equal(decoded.length,d);
    assert.equal(sha(decoded),u);
    const t=JSON.parse(decoded), game=tile(id);
    assert.equal(t.v,1);
    assert.equal(t.id,id);
    assert.equal(t.base,game.base);
    assert.equal(t.edges.length,game.t.centers.length);
    ranges.get(name).push([o,o+n]);
    count+=t.edges.length;
    const origin=tileOrigin(id);
    for(const [i,row] of t.edges.entries()){
      assert.equal(row.length,11);
      const ring=game.t.centers[i][3];
      for(const [j,port] of row.slice(9).entries()){
        if(port>=0) continue;
        const q=j?ring.slice(-2):ring.slice(0,2);
        const key=[port,origin.x*10+q[0],origin.z*10+q[1]].join('/');
        internal.set(key,(internal.get(key)??0)+1);
      }
    }
    for(const [i,park] of t.parkStudy){
      assert.equal(game.t.centers[i][1],6);
      assert.equal(t.edges[i][7],0);
      assert.ok(t.edges[i][9] && t.edges[i][10] && park.startsWith('M'));
      links++;
    }
    for(const [,poly] of [...t.road,...t.walk,...t.water])
      for(const ring of poly) assert.ok(ring.length>=6 && ring.length%2===0 &&
        ring.every(x=>Number.isInteger(x) && x>=0 && x<=51200));
  }
  assert.ok(links>0);
  assert.equal(count,report.counts.centers);
  assert.ok(internal.size>1000);
  for(const [key,n] of internal) assert.equal(n,2,key);
  for(const [pack,rr] of ranges){
    let start=0;
    for(const [a,b] of rr.sort((x,y)=>x[0]-y[0])){
      assert.equal(a,start);
      start=b;
    }
    assert.equal(start,buffers.get(pack).length);
  }
});

test('Charles St gate return and two same-block ramp approaches clear game collision',()=>{
  const tiles = new Map(), obstacles=[];
  for(let i=6;i<=8;i++)for(let j=3;j<=5;j++){
    const id=i+','+j;
    if(!m.tiles[id]) continue;
    const {t}=tile(id);
    tiles.set(id,t);
    const {x,z}=tileOrigin(id);
    for(const b of t.b){
      const poly=b[5],bounds=buildingBounds(poly);
      if(bounds.x2+x>=3699 && bounds.x1+x<=3861 && bounds.z2+z>=2199 && bounds.z1+z<=2311)
        obstacles.push({poly,bounds,x,z,bin:b[3]});
    }
  }
  const allowed=(x,z)=>surfaceAt(tiles,x,z)!==null && !insideMansionShell(x,z) &&
    !obstacles.some(b=>intersectsBuilding(b,x-b.x,z-b.z));
  const center=estateToCity(18,28.18);
  assert.ok(obstacles.some(b=>b.bin===1011845 && intersectsBuilding(b,center.x-b.x,center.z-b.z)));
  assert.ok(allowed(cityStart.x,cityStart.z));
  function follow(points){
    let pos={...cityStart},returned=false,step=0;
    for(const [x,z] of points){
      const from=pos, n=Math.ceil(Math.hypot(x-pos.x,z-pos.z)/.05);
      for(let i=1;i<=n;i++){
        const px=from.x+(x-from.x)*i/n,pz=from.z+(z-from.z)*i/n;
        const after=moveWithCollision(pos,px-pos.x,pz-pos.z,allowed);
        assert.ok(Math.hypot(px-after.x,pz-after.z)<1e-6);
        step=Math.max(step,Math.abs(surfaceAt(tiles,px,pz)-surfaceAt(tiles,pos.x,pos.z)));
        returned ||= cityGateReturn(pos,after);
        pos=after;
      }
    }
    return {returned,step};
  }
  assert.ok(follow([...report.gate.gate_m].reverse()).returned);
  assert.equal(report.gate.routes.length,2);
  for(const r of report.gate.routes) {
    const trial=follow(r.cm.map(([x,z])=>[x/100,z/100]));
    assert.ok(!trial.returned && r.stops_short_m<1);
    // Preserve the observed height discontinuity as a regression finding.
    assert.ok(trial.step>.4 && trial.step<.7,JSON.stringify(trial));
  }
});

test('park study samples stay on game ground and clear neighbouring buildings',()=>{
  const tiles=new Map(), obstacles=new Map();
  for(const id of Object.keys(m.tiles)){
    const {t}=tile(id), {x,z}=tileOrigin(id);
    tiles.set(id,t);
    for(const b of t.b){
      const poly=b[5], bounds=buildingBounds(poly);
      for(let i=Math.floor((x+bounds.x1-1)/32);i<=Math.floor((x+bounds.x2+1)/32);i++){
        for(let j=Math.floor((z+bounds.z1-1)/32);j<=Math.floor((z+bounds.z2+1)/32);j++){
          const key=i+','+j;
          if(!obstacles.has(key)) obstacles.set(key,[]);
          obstacles.get(key).push({x,z,bounds,poly});
        }
      }
    }
  }
  const packs=Object.fromEntries(Object.keys(index.packs).map(name=>[name,asset(name)]));
  let samples=0;
  for(const [id,[k,o,l]] of Object.entries(index.tiles)){
    const rec=JSON.parse(gunzipSync(packs['infra-'+k+'.bin'].subarray(o,o+l),{maxOutputLength:256000}));
    const a=tileOrigin(id);
    for(const [i] of rec.parkStudy){
      const r=tiles.get(id).centers[i][3];
      for(let j=2;j<r.length;j+=2){
        const dx=r[j]-r[j-2], dz=r[j+1]-r[j-1], n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/2));
        for(let step=0;step<=n;step++){
          const x=a.x+(r[j-2]+dx*step/n)/10, z=a.z+(r[j-1]+dz*step/n)/10;
          const tid=tileID(x,z), t=tiles.get(tid), b=tileOrigin(tid);
          assert.ok(t && tileIsLand(t,x-b.x,z-b.z),id);
          assert.equal(surfaceAt(tiles,x,z),tileHeight(t,x-b.x,z-b.z),id);
          const bucket=obstacles.get(Math.floor(x/32)+','+Math.floor(z/32));
          assert.ok(!bucket?.some(c=>intersectsBuilding(c,x-c.x,z-c.z)),id);
          samples++;
        }
      }
    }
  }
  assert.ok(samples>50000);
});
