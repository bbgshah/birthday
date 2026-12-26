import test from "node:test";
import assert from "node:assert/strict";
import {graphicsStatusLines,isGraphicsNoop} from "../src/graphics-live-status.ts";
import {presetForDevice} from "../src/graphics-settings.ts";
const sample={preferences:{q:"ultra",res:"1.5",reflections:"high"},native:true,hdr:false,hdrRequested:true,lost:false,width:1260,height:720,ratio:1.1,effects:"contact",effectsRequested:true,advancedRequested:true};
test("readback identifies actual HDR fallback, buffer and simpler effects separately from preference",()=>{
 assert.deepEqual(graphicsStatusLines(sample),[
  "Selected: Ultra · 150% scale · High reflections",
  "WebGPU · SDR fallback",
  "Live buffer: 1260 × 720 · 110% CSS scale",
  "Last rendered effects: Contact shading + bloom (simpler path)"
 ]);
 assert.match(graphicsStatusLines({...sample,native:false})[1],/WebGL 2 compatibility/);
 assert.match(graphicsStatusLines({...sample,hdr:true})[1],/HDR active/);
 assert.match(graphicsStatusLines({...sample,effects:"off"})[3],/protected or fallback/);
 assert.match(graphicsStatusLines({...sample,effects:"off",effectsRequested:false})[3],/Off$/);
 assert.match(graphicsStatusLines({...sample,lost:true})[1],/recovering/);
 assert.match(graphicsStatusLines({...sample,width:0})[2],/waiting/);
});
test("identical settings no-op, but reapplying preset restores overrides and explicit recovery choice remains possible",()=>{
 const s={...presetForDevice("ultra",true),drs:1};
 assert.equal(isGraphicsNoop(s,"q","ultra",true,false),true);
 assert.equal(isGraphicsNoop(s,"reflections","high",true,false),true);
 assert.equal(isGraphicsNoop(s,"drs","1",true,false),true);
 assert.equal(isGraphicsNoop(s,"q","ultra",true,true),false);
 assert.equal(isGraphicsNoop(s,"reflections","high",true,true),false);
 assert.equal(isGraphicsNoop({...s,res:"1"},"q","ultra",true,false),false);
 assert.equal(isGraphicsNoop(s,"q","ultra",false,false),false);
});
