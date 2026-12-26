import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as THREE from 'three';
import {buildTreeDetail,treeDetailBudget} from '../src/nyc/tree-detail.ts';
import {buildStreetDetail} from '../src/nyc/street-detail.ts';
import {buildFacadeDetail} from '../src/nyc/facade-detail.ts';
import {createWeatherDaylight,skyKey,weatherPresets} from '../src/nyc/weather-state.ts';
import {createDaylight} from '../src/rooms/mansion/daylight.ts';
import {tileHeight,tileID,tileOrigin} from '../src/nyc/model.ts';
import {cityStart} from '../src/nyc/site.ts';
const read=p=>readFileSync(new URL('../public/nyc-data/'+p,import.meta.url));
const manifest=JSON.parse(read('manifest.json')),id=tileID(cityStart.x,cityStart.z),[pack,offset,length]=manifest.tiles[id],tile=JSON.parse(gunzipSync(read(pack).subarray(offset,offset+length))),o=tileOrigin(id);
const material=new THREE.MeshStandardMaterial({vertexColors:true}),m={trunk:material,foliage:material,streetDetail:material,streetLampGlow:material,streetLightPool:material,rockTrim:material,darkTrim:material};
const height=(x,z)=>tileHeight(tile,x,z),focus={x:cityStart.x-o.x,z:cityStart.z-o.z};
function stats(group){let draws=0,tri=0;group.traverse(o=>{if(o.isMesh){draws++;const g=o.geometry,n=g.index?.count??g.attributes.position.count;tri+=n/3*(o.isInstancedMesh?o.count:1);assert.ok(g.attributes.position.array.every(Number.isFinite))}});return {draws,tri}}
test('actual city tile uses bounded detailed trees, street props and building trim',()=>{
 for(const mobile of [true,false]){
  const a=stats(buildTreeDetail(tile,m,mobile,height,focus)),b=stats(buildStreetDetail(tile,m,mobile,height,focus)),c=stats(buildFacadeDetail(tile,m,mobile,focus));
  assert.ok(a.draws<=4&&a.tri<=(mobile?26000:82000));assert.ok(b.draws<=3&&b.tri<=(mobile?5400:10800));assert.ok(c.draws<=2&&c.tri<=(mobile?8400:20400));
  assert.ok(a.tri>0&&b.tri>0&&c.tri>0);assert.ok(treeDetailBudget(mobile).nearTrees<30);
 }
});
test('shared clear/cloud/rain/night presets are distinct and select correct sky assets',()=>{
 const base=createDaylight()(0,new Date(2026,1,1,12)),profiled=createWeatherDaylight(),[,clear]=weatherPresets[1],[,cloud]=weatherPresets[2],[,rain]=weatherPresets[3],[,night]=weatherPresets[4];
 const dry=profiled(base,clear,0,10000),dryStrength=dry.strength;
 assert.equal(skyKey(clear,dry),'clear');const cloudy=profiled(base,cloud,0,12000);assert.equal(skyKey(cloud,cloudy),'cloudy');assert.ok(cloudy.strength<dryStrength);
 const wet=profiled(base,rain,1,14000);assert.equal(skyKey(rain,wet),'rain');assert.ok(wet.strength<dryStrength);
 const dark=profiled(base,night,0,16000);assert.equal(skyKey(night,dark),'night');assert.ok(dark.strength<.1);
});
test('local CC0 physical textures and sky assets are credited, encoded and below static blob cap',()=>{
 const mats=JSON.parse(read('textures/credits.json')),skies=JSON.parse(read('sky/credits.json'));
 assert.equal(mats.files.length,12);assert.equal(skies.records.length,4);
 for(const record of mats.files){const f=read('textures/'+record.file);assert.equal(record.license,'CC0 1.0');assert.equal(f[0],255);assert.equal(f[1],216);assert.ok(f.length<450000)}
 for(const record of skies.records){const jpg=read('sky/'+record.background),hdr=read('sky/'+record.hdr);assert.equal(record.license,'CC0 1.0');assert.equal(jpg[0],255);assert.match(hdr.subarray(0,20).toString(),/^#\?RADIANCE/);assert.ok(jpg.length<450000&&hdr.length<450000)}
});
