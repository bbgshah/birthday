import test from "node:test";
import assert from "node:assert/strict";
import {DISPLAY_PHOTOMETRY as P,calibratedExposure,filmicChannel,shadowReferenceChannel,shadowAgxWeight,displayEncodeChannel,roomBloomProfile,bloomSourceGain} from "../src/rooms/display-photometry.ts";
import {displayToneProfile} from "../src/graphics-settings.ts";
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,{a,b});
test("Existing calibrated SDR and HDR settings and the neutral-exposure toe remain unchanged",()=>{
 near(calibratedExposure(false),.9);near(calibratedExposure(true),.7);
 assert.deepEqual(displayToneProfile(false),{curve:"agx",exposure:.9});
 assert.deepEqual(displayToneProfile(true),{curve:"extended-filmic",exposure:.7});
 for(const scene of [0,.001,.005,.018,.035,.10,.18,.25,1,10]){
  near(shadowReferenceChannel(scene,.9),filmicChannel(scene*.7));
 }
 near(shadowAgxWeight(.035,.9),0);near(shadowAgxWeight(.25,.9),1);
});
test("Exposure changes affect shadow radiance and the AgX blend, without lifting true black",()=>{
 for(const scene of [.001,.01,.035,.1]){
  assert.ok(shadowReferenceChannel(scene,.225)<shadowReferenceChannel(scene,.9));
  assert.ok(shadowReferenceChannel(scene,.9)<shadowReferenceChannel(scene,3.6));
 }
 assert.ok(shadowAgxWeight(.06,.225)<shadowAgxWeight(.06,.9));
 assert.ok(shadowAgxWeight(.06,.9)<shadowAgxWeight(.06,3.6));
 for(const exposure of [0,.225,.7,.9,3.6,16])assert.equal(shadowReferenceChannel(0,exposure),0);
});
test("Output transfer is continuous at the SDR toe, black is exact, HDR headroom is retained",()=>{
 assert.equal(displayEncodeChannel(0),0);
 near(displayEncodeChannel(.001),.01292);
 assert.ok(Math.abs(displayEncodeChannel(.0031308-1e-9)-displayEncodeChannel(.0031308+1e-9))<2e-7);
 near(displayEncodeChannel(1),1);assert.ok(displayEncodeChannel(1.8)>1);
 assert.ok(Number.isFinite(filmicChannel(P.maxLinear)));
 assert.equal(filmicChannel(-1),0);assert.equal(filmicChannel(NaN),0);
});
test("Bloom sensitivity is exposure-relative, ordinary white remains below gate at every supported EV",()=>{
 const sdr=roomBloomProfile(.9),hdr=roomBloomProfile(.7);
 near(sdr.threshold,1.8);near(sdr.knee,.45);
 near(sdr.threshold*.9,hdr.threshold*.7);near(sdr.knee*.9,hdr.knee*.7);
 for(const exposure of [.1,.225,.7,.9,1.4,3.6,16,NaN,Infinity]){
  const p=roomBloomProfile(exposure);assert.ok(p.threshold>=P.bloomMinThreshold&&p.threshold<=P.bloomMaxThreshold);
  assert.ok(p.knee>=P.bloomMinKnee&&p.knee<=P.bloomMaxKnee);
 }
});
test("Bloom soft shoulder is smooth, monotonic, bounded and leaves moderate radiance unchanged",()=>{
 for(const exposure of [.225,.7,.9,3.6]){
  const {threshold}=roomBloomProfile(exposure),start=threshold*P.bloomShoulder;
  for(const l of [0,.5,1,threshold,start,start-1e-7])near(bloomSourceGain(l,threshold),1);
  let last=0;
  for(const L of [start,start+1e-7,start+1,start*2,start*5,start*10,1000,P.maxLinear]){
   const out=L*bloomSourceGain(L,threshold);assert.ok(out>=last);assert.ok(out<start*2+1e-9);assert.ok(out<=L+1e-9);last=out;
  }
 }
});

test("Low-resolution mobile bloom has a stricter independent energy budget",()=>{
 const {threshold}=roomBloomProfile(.9);
 assert.ok(P.bloomMobileStrength<P.bloomStrength);
 assert.ok(P.bloomMobileShoulder<P.bloomShoulder);
 near(bloomSourceGain(1,threshold,true),1);
 const L=3000,desktop=L*bloomSourceGain(L,threshold)*P.bloomStrength,mobile=L*bloomSourceGain(L,threshold,true)*P.bloomMobileStrength;
 assert.ok(mobile<desktop*.5,{desktop,mobile});
});
