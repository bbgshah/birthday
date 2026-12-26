import {test} from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {ClimateTrack,climateTarget,illumination,solarTime,sunVector} from "../src/nyc/solar.ts";
import {readWeather,weatherPresets,matches} from "../src/nyc/weather-state.ts";
import {createCityWeather} from "../src/nyc/weather.ts";
import {paving} from "../src/nyc/pavement.ts";

const clear=weatherPresets[1][1],rain=weatherPresets[3][1],now=new Date("2026-06-21T17:00:00Z");
test("Manhattan basis, real UTC, seasonal solar altitude and direction",()=>{
  assert.ok(sunVector(6,0).x>.999&&sunVector(18,0).x<-.999);
  const noon=solarTime(now);
  assert.ok(Math.abs(noon.hour-12)<.12);
  const summer=sunVector(noon.hour,noon.declination),winter=solarTime(new Date("2026-12-21T17:00Z"));
  assert.ok(summer.z>0&&summer.y>.94&&sunVector(winter.hour,winter.declination).y<.49);
  for(let h=0;h<24;h+=.2){
    const {x,y,z}=sunVector(h,noon.declination);
    assert.ok(Math.abs(Math.hypot(x,y,z)-1)<1e-12);
  }
});
test("cycle is periodic and preset direction is independent of visitor clock",()=>{
  const p={...clear,cycleMinutes:24,hour:23};
  const sample=(s,date)=>illumination(climateTarget(p,s,date));
  assert.deepEqual(sample(0,now),sample(1440,new Date(0)));
  assert.equal(sample(0,now).night,1);
  assert.ok(sample(720,now).sunPower>.7);
});
test("transitions wrap through midnight and interrupted drying retains surface water",()=>{
  const t=new ClimateTrack({...rain,hour:23},0,now);
  t.select({...clear,hour:1},0);
  const half=t.sample(1400,now);
  assert.ok(illumination(half).night>.99&&half.wet>.98);
  assert.ok(t.sample(4000,now).rain===0);
  const from=t.sample(6200,now);
  t.select(rain,6200);
  assert.equal(from.wet,t.sample(6200,now).wet);
  assert.equal(t.sample(10200,now).wet,1);
  t.select(clear,10200);
  assert.equal(t.sample(34200,now).wet,0);
});
test("presets are unique, partial cloud, storm and post-rain are distinct",()=>{
  for(const [,p] of weatherPresets)assert.equal(weatherPresets.filter(([,q])=>matches(p,q)).length,1);
  const values=weatherPresets.map(([,p])=>climateTarget(p,0,now));
  const [dry,over,storm]=values.slice(1,4).map(illumination);
  assert.ok(dry.sunPower>over.sunPower&&storm.density>over.density);
  assert.ok(values[6].cloud>values[1].cloud&&values[6].cloud<values[2].cloud);
  assert.ok(values[7].wet>.6&&!values[7].rain);
});
test("malformed optional session fields fall back without losing valid condition",()=>{
  const saved=Object.getOwnPropertyDescriptor(globalThis,"sessionStorage");
  try{
    Object.defineProperty(globalThis,"sessionStorage",{configurable:true,value:{getItem:()=>JSON.stringify({...rain,cloudCover:8,cycleMinutes:0,hour:-1,afterRain:"yes"})}});
    assert.deepEqual(readWeather(),rain);
  }finally{if(saved)Object.defineProperty(globalThis,"sessionStorage",saved);else delete globalThis.sessionStorage}
});
test("weather owns one reusable local rain mesh, respects mobile limits and releases resources",()=>{
  for(const mobile of [true,false]){
    const scene=new THREE.Scene(),sun=new THREE.DirectionalLight(),camera=new THREE.PerspectiveCamera();
    scene.fog=new THREE.FogExp2();
    const m=Object.fromEntries("brick brick2 stone stone2 glass glass2 closeGlass closeLit streetLampGlow streetLightPool road walkway driveway water".split(" ").map(key=>[key,new THREE.MeshStandardMaterial()]));
    const w=createCityWeather(scene,m,sun,new THREE.HemisphereLight(),mobile);
    const t=performance.now();
    w.set(rain);
    w.update(t+5000,.02,camera,false,false);
    const mesh=scene.children[0];
    assert.equal(mesh.count,mobile?210:680);
    assert.equal(sun.castShadow,false);
    w.update(t+5100,.02,camera,true,false);
    assert.equal(mesh.count,mobile?120:300);
    const disposed=[];
    for(const o of [mesh,mesh.geometry,mesh.material])o.addEventListener("dispose",()=>disposed.push(o));
    w.set(clear);w.update(t+31000,.03,camera,false,!mobile);
    assert.equal(mesh.visible,false);
    assert.equal(sun.castShadow,!mobile);
    assert.ok(m.road.roughness>.9);
    w.set(rain);w.update(t+32000,.02,camera,false,false);
    assert.equal(scene.children[0],mesh);
    w.dispose();
    assert.equal(scene.children.length,0);
    assert.equal(scene.backgroundNode,null);
    assert.equal(disposed.length,3);
  }
});
test("puddle field uses standard node shading and no extra render pass",()=>{
  const make=paving(),road=make(new THREE.Texture(),true),walk=make(new THREE.Texture());
  for(const m of [road,walk]){
    assert.ok(m.colorNode&&m.normalNode&&m.roughnessNode);
    assert.equal(m.transparent,false);m.map.dispose();m.dispose();
  }
});
