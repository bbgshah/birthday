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

test("upmix preserves broadband surrounds, clean attacks, headroom and stereo bypass", async () => {
  let Renderer;
  globalThis.sampleRate = 48000;
  globalThis.AudioWorkletProcessor = class { port = {postMessage(){}} };
  globalThis.registerProcessor = (_, processor) => { Renderer = processor; };
  try {
    await import("../src/rooms/auditorium/studio/object-worklet.ts");
    for (const phone of [true,false]) {
      const renderer = new Renderer({processorOptions:{phone}});
      const input = [new Float32Array(128), new Float32Array(128)];
      const output = Array.from({length:3},()=>Array.from({length:14},()=>new Float32Array(128)));
      const channels = output.flat();
      const play = () => renderer.process([input],output);
      renderer.port.onmessage({data:{enabled:true,soft:false}});
      input[0][0] = input[1][0] = .5;
      play();
      assert.ok(channels[2][0] > .49);
      for(const [i,channel] of channels.entries())if(i!==2)assert.ok(channel.every(x=>Math.abs(x)<.0001));
      const energy = new Float64Array(42);
      const tone = (hz,i) => Math.sin(2*Math.PI*hz*i/48000);
      // Identical stereo channels have no L-R signal. Both low mids and
      // treble must survive in the surrounds even on this material.
      const bins = [0,0];
      for(let b=0;b<300;b++){
        for(let s=0;s<128;s++){
          const i=b*128+s;
          input[0][s]=input[1][s]=.25*tone(250,i)+.1*tone(6000,i);
        }
        play();
        if(b<150)continue;
        for(let s=0;s<128;s++){
          const i=b*128+s;
          bins[0]+=channels[7][s]*tone(250,i);
          bins[1]+=channels[7][s]*tone(6000,i);
          for(let k=0;k<42;k++)energy[k]+=channels[k][s]**2;
        }
      }
      assert.ok(bins[0]>100 && bins[1]>50);
      for(const id of [0,2,4,7,12,16,20,22,23,24,25])assert.ok(energy[id]>0, CHANNELS[id]);
      assert.ok(energy.slice(26).some(x=>x>0));
      input[0].fill(3);input[1].fill(-2);input[0][15]=NaN;input[1][19]=Infinity;
      play();
      for(const channel of channels)assert.ok(channel.every(x=>Number.isFinite(x)&&Math.abs(x)<=.89));
      renderer.port.onmessage({data:{enabled:false,soft:false}});
      input[0].fill(.25);input[1].fill(-.125);
      play();
      for(const [i,channel] of channels.entries())assert.ok(channel.every(x=>x===(i===0?.25:i===4?-.125:0)));
    }
  } finally {
    delete globalThis.AudioWorkletProcessor;
    delete globalThis.registerProcessor;
    delete globalThis.sampleRate;
  }
});
