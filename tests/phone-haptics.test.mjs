import test from "node:test";
import assert from "node:assert/strict";
import {PHONE_HAPTIC_MODES,createPhoneHapticController,phoneHapticPattern} from "../src/phone-haptic-model.ts";
import {normalizePhoneInput} from "../src/phone-input.ts";
test("phone feedback patterns are finite, bounded, distinct and sensitive to reduced motion",()=>{
 const cues=["tap","unlock","denied","switch","gesture","preview"];
 for(const mode of PHONE_HAPTIC_MODES)for(const cue of cues){
  const p=phoneHapticPattern(mode,cue,false);
  assert(p.length<=3);assert(p.every(n=>Number.isInteger(n)&&n>=0&&n<=34));assert(p.reduce((a,b)=>a+b,0)<=80);
  if(mode==="off")assert.deepEqual(p,[]);
  if(mode!=="off"&&cue!=="tap")assert.deepEqual(phoneHapticPattern(mode,cue,true),[8]);
 }
 assert.notDeepEqual(phoneHapticPattern("standard","unlock",false),phoneHapticPattern("standard","denied",false));
 assert.notDeepEqual(phoneHapticPattern("standard","gesture",false),phoneHapticPattern("standard","switch",false));
 assert.deepEqual(phoneHapticPattern("subtle","tap",false),[]);
 assert.deepEqual(phoneHapticPattern("standard","tap",true),[]);
 assert.equal(normalizePhoneInput({haptics:"off"}).haptics,"off");assert.equal(normalizePhoneInput({haptics:"bogus"}).haptics,"subtle");
});
test("controller never probes unsupported, background, untrusted or opted-out devices and throttles accepted cues",()=>{
 let now=100,mode="standard",active=true,supported=true,activated=true,gentle=false;const calls=[];
 const h=createPhoneHapticController({mode:()=>mode,gentle:()=>gentle,supported:()=>supported,active:()=>active,activated:()=>activated,now:()=>now,vibrate:p=>{calls.push(p);return true;}});
 assert.equal(h.play("tap",false),false);supported=false;assert.equal(h.play("unlock",true),false);
 supported=true;active=false;assert.equal(h.play("unlock",true),false);active=true;activated=false;assert.equal(h.play("unlock",true),false);
 activated=true;mode="off";assert.equal(h.play("preview",true),false);assert.equal(calls.length,0);
 mode="standard";assert.equal(h.play("tap",true),true);now+=30;assert.equal(h.play("switch",true),false);
 now+=100;assert.equal(h.play("unlock",true),true);assert.deepEqual(calls,[phoneHapticPattern("standard","tap",false),phoneHapticPattern("standard","unlock",false)]);
 h.stop();h.stop();assert.equal(calls.at(-1),0);assert.equal(calls.length,3);
 now+=100;gentle=true;assert.equal(h.play("tap",true),false);assert.equal(h.play("gesture",true),true);assert.deepEqual(calls.at(-1),[8]);now+=10;h.stop();assert.deepEqual(calls.at(-1),[8]);
});
test("blocked browser vibration is not retried at tap rate or misrepresented as accepted",()=>{
 let time=0,total=0;
 const h=createPhoneHapticController({mode:()=>"standard",gentle:()=>false,supported:()=>true,active:()=>true,activated:()=>true,now:()=>time,vibrate:()=>{total++;return false;}});
 assert.equal(h.play("preview",true),false);time=10;assert.equal(h.play("preview",true),false);h.stop();assert.equal(total,1);
 time=120;assert.equal(h.play("preview",true),false);assert.equal(total,2);
});
