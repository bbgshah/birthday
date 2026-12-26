import test from "node:test";
import assert from "node:assert/strict";
import {hdrEligibility,isExtendedHdrCanvas,hdrStatusText} from "../src/hdr-capabilities.ts";

test("HDR display detection distinguishes browser and protected Apple path",()=>{
  const eligible={highDynamicRange:true,hasWebGPU:true,appleProtected:false};
  assert.equal(hdrEligibility(eligible),"checking");
  assert.equal(hdrEligibility({...eligible,appleProtected:true}),"apple-protected");
  assert.equal(hdrEligibility({...eligible,hasWebGPU:false}),"webgpu-unavailable");
  assert.equal(hdrEligibility({...eligible,highDynamicRange:false}),"display-sdr");
  assert.match(hdrStatusText("apple-protected"),/HDR display detected.*protected/);
  assert.match(hdrStatusText("checking"),/Checking/);
});

test("HDR is confirmed only when the canvas accepts both float output and extended tone mapping",()=>{
  assert.equal(isExtendedHdrCanvas({format:"rgba16float",toneMapping:{mode:"extended"}}),true);
  assert.equal(isExtendedHdrCanvas({format:"rgba16float",toneMapping:{mode:"standard"}}),false);
  assert.equal(isExtendedHdrCanvas({format:"bgra8unorm",toneMapping:{mode:"extended"}}),false);
  assert.equal(isExtendedHdrCanvas(undefined),false);
  assert.equal(isExtendedHdrCanvas({format:"rgba16float"}),false);
});
