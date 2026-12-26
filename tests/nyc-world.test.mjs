import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {CITY_SITE,cityStart,estateToCity,cityToEstate,withinProperty,onApproach,estateGateExit,cityGateReturn} from '../src/nyc/site.ts';
import {tileID,tileOrigin,surfaceAt,insideMansionShell,moveWithCollision,nearbyTiles,nearestStreet,pixelRatioFor,buildingBounds,intersectsBuilding} from '../src/nyc/model.ts';
const data=new URL('../public/nyc-data/',import.meta.url);
const read=(p)=>readFileSync(new URL(p,data));
const manifest=JSON.parse(read('manifest.json')),packs=new Map();
function tile(id){const [name,offset,length]=manifest.tiles[id];if(!packs.has(name))packs.set(name,read(name));return JSON.parse(gunzipSync(packs.get(name).subarray(offset,offset+length)))}
test('all actual Manhattan chunk ranges are decodable and indexed',()=>{
  let parts=0,trees=0;
  for(const [id,[name,offset,length,bc,tc]] of Object.entries(manifest.tiles)){
    assert.match(name,/^row-[+-][0-9]+-[0-9]+[.]bin$/);assert.ok(offset>=0&&length>0&&offset+length<=manifest.packSizes[name]);
    const t=tile(id);assert.equal(t.id,id);assert.equal(t.grid.length,289);assert.equal(t.b.length,bc);assert.equal(t.trees.length,tc);parts+=bc;trees+=tc;
  }
  for(const [n,b] of packs){assert.equal(b.length,manifest.packSizes[n]);assert.ok(b.length<=450000)}
  assert.equal(parts,manifest.stats.building_parts);assert.equal(trees,manifest.stats.rendered_tree_count);
  assert.ok(parts>45000);assert.ok(manifest.stats.street_source_count>14000);assert.ok(Object.keys(manifest.tiles).length>300);
});
test('mansion and street share reversible metric frame; street walk starts outside the glass shell',()=>{
 const q=cityToEstate(cityStart.x,cityStart.z);assert.ok(Math.abs(q.x-18)<1e-8&&Math.abs(q.z-33)<1e-8);
 for(const [x,z] of [[4,-10],[32,20],[0,-14],[36,28]]){const p=estateToCity(x,z),e=cityToEstate(p.x,p.z);assert.ok(Math.abs(e.x-x)<1e-8&&Math.abs(e.z-z)<1e-8)}
 assert.ok(withinProperty(CITY_SITE.x,CITY_SITE.z));assert.ok(onApproach(cityStart.x,cityStart.z));assert.equal(insideMansionShell(cityStart.x,cityStart.z),false);
 const id=tileID(cityStart.x,cityStart.z),t=tile(id),tiles=new Map([[id,t]]);
 assert.equal(surfaceAt(tiles,cityStart.x,cityStart.z),CITY_SITE.y);
 const n=nearestStreet([t],cityStart.x,cityStart.z);assert.ok(n&&/CHARLES/i.test(n.name));assert.ok(n.distance<15);
 const o=tileOrigin(id);for(const b of t.b){assert.equal(intersectsBuilding({poly:b[5],bounds:buildingBounds(b[5])},cityStart.x-o.x,cityStart.z-o.z),false)}
});
test('bounded tile geometry streaming and collision sweep',()=>{
 const a=nearbyTiles(manifest,cityStart.x,cityStart.z,1,9);assert.equal(a[0],tileID(cityStart.x,cityStart.z));assert.ok(a.length<=9);
 assert.ok(pixelRatioFor(390,844,3,true)**2*390*844<=950001);
 const p=moveWithCollision({x:0,z:0},10,0,(x)=>!(x>=2&&x<=3));assert.ok(p.x<2);
});
test('credits explicitly distinguish actual map data from render approximations',()=>{
 const c=JSON.parse(read('credits.json'));assert.ok(c.datasets.some(d=>d.id==='5zhs-2jue'));assert.ok(c.datasets.some(d=>d.id==='inkn-q76z'));assert.match(JSON.stringify(c),/fictional/i);assert.match(JSON.stringify(c),/illustrative/i);
});

test('street and mansion gate crossings require correct direction, position and floor',()=>{
 assert.ok(estateGateExit(18,1.6,27.8));assert.equal(estateGateExit(18,1.6,25),false);assert.equal(estateGateExit(18,5.8,27.8),false);assert.equal(estateGateExit(22,1.6,27.8),false);
 assert.ok(cityGateReturn(estateToCity(18,29),estateToCity(18,28)));assert.equal(cityGateReturn(estateToCity(18,28),estateToCity(18,29)),false);assert.equal(cityGateReturn(estateToCity(22,29),estateToCity(22,28)),false);
});
