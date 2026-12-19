import test from "node:test";
import assert from "node:assert/strict";
import {Panner,coords,quietest} from "../src/rooms/auditorium/studio/objects.ts";
import {CHANNELS,HDMI_CHANNELS} from "../src/rooms/auditorium/studio/channels.ts";
test("rail renderer preserves power, point sources, channel order and voice priority",()=>{
  const positions=coords(),g=new Float32Array(42),p=new Panner();
  p.update(positions);
  for(let i=0;i<42;i++){
    const [x,y,z]=positions.subarray(3*i,3*i+3);
    p.gains(positions,x,y,z,0,g);
    assert.equal(g[i],1);
    p.gains(positions,x+.42,y-.2,z-.51,.15,g);
    assert.ok(Math.abs(g.reduce((s,n)=>s+n*n,0)-1)<1e-5);
  }
  assert.deepEqual(HDMI_CHANNELS.map(i=>CHANNELS[i]),["L","R","C","LFE_L","SL3","SR3","SBL2","SBR2"]);
  assert.equal(quietest(Float32Array.of(.42,.17,.03,.9)),2);
});
