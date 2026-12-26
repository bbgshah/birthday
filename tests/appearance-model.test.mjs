import test from "node:test";
import assert from "node:assert/strict";
import {DEFAULT_APPEARANCE,normalizeAppearance,DESKTOPS,PHONE_THEMES,FINISHES,calendarMonth} from "../src/appearance-model.ts";
test("fresh or corrupt preferences retain original design and no widget",()=>{
 assert.deepEqual(normalizeAppearance(null),DEFAULT_APPEARANCE);assert.deepEqual(normalizeAppearance({desktop:"__proto__",phone:NaN,cup:"",garden:"bad",widget:"yes",hudSize:"large"}),DEFAULT_APPEARANCE);
});
test("all bounded finite local choices roundtrip, unsupported phone indices do not",()=>{
 for(const desktop of DESKTOPS)for(const cup of FINISHES)for(const garden of FINISHES)for(let phone=0;phone<PHONE_THEMES.length;phone++){
  const p={desktop:desktop.id,cup:cup.id,garden:garden.id,phone,widget:true,hudSize:"compact"};
  assert.deepEqual(normalizeAppearance(JSON.parse(JSON.stringify(p))),p);
 }
 for(const phone of [-1,6,Infinity,1.5,"3"])assert.equal(normalizeAppearance({phone}).phone,0);
});
test("calendar computes correct month offsets and leap years including Sunday starts",()=>{
 const leap=calendarMonth(new Date(2024,1,5));assert.deepEqual(leap.slice(0,5),[0,0,0,0,1]);assert.equal(leap.filter(Boolean).length,29);assert.equal(leap.length%7,0);
 const regular=calendarMonth(new Date(2025,1,18));assert.equal(regular.filter(Boolean).length,28);
 const sunday=calendarMonth(new Date(2024,8,1));assert.equal(sunday[0],1);assert.equal(sunday.filter(Boolean).length,30);
});

test("offline builders ignore stored appearance, and live finish listeners stop with runtime",async()=>{
 const oldWindow=globalThis.window,oldStorage=globalThis.localStorage;
 const store=new Map();globalThis.window=new EventTarget();
 Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}});
 try{
  const {activateAppearanceWorld,appearance,worldAppearance,setAppearance,bindFinish}=await import("../src/appearance.ts");
  setAppearance({desktop:"midnight",cup:"slate",garden:"linen",widget:true});
  assert.equal(appearance().desktop,"midnight");assert.deepEqual(worldAppearance(),DEFAULT_APPEARANCE);
  let color=FINISHES[0].frame,calls=0;
  const material={color:{setHex(v){color=v;calls++;}}};
  bindFinish(material,"frame");assert.equal(calls,0);assert.equal(color,0x3a5147);
  const live=new AbortController();activateAppearanceWorld(live.signal);bindFinish(material,"frame");
  assert.equal(color,0x7d8178);assert.equal(worldAppearance().desktop,"midnight");
  setAppearance({garden:"slate"});assert.equal(color,0x30383e);
  live.abort();setAppearance({garden:"olive"});assert.equal(color,0x30383e);assert.equal(calls,2);
  assert.deepEqual(worldAppearance(),DEFAULT_APPEARANCE);
 }finally{
  if(oldWindow===undefined)delete globalThis.window;else globalThis.window=oldWindow;
  if(oldStorage===undefined)delete globalThis.localStorage;else Object.defineProperty(globalThis,"localStorage",{configurable:true,value:oldStorage});
 }
});
