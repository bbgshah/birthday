import test from "node:test";
import assert from "node:assert/strict";
import {Panner,coords,quietest,objectVoiceSlot,objectEnvelope,BED_VOICES} from "../src/rooms/auditorium/studio/objects.ts";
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

test("independent voice selection never steals a reserved stereo bed voice",()=>{
 for(const count of [16,48]){
  const levels=new Float32Array(count);
  assert.equal(objectVoiceSlot(levels),BED_VOICES);
  levels.fill(.5,BED_VOICES);
  levels[0]=0;levels[BED_VOICES+2]=.1;
  assert.equal(objectVoiceSlot(levels),BED_VOICES+2);
  levels[count-1]=0;
  assert.equal(objectVoiceSlot(levels),count-1);
 }
 for(const rate of [44100,48000,96000]){
  const fade=Math.round(rate*.004),n=4096;
  assert.equal(objectEnvelope(0,n,fade),0);
  assert.equal(objectEnvelope(n-1,n,fade),0);
  assert.equal(objectEnvelope(fade,n,fade),1);
  assert.equal(objectEnvelope(n-1-fade,n,fade),1);
  let previous=0;
  for(let i=0;i<=fade;i++){const v=objectEnvelope(i,n,fade);assert.ok(v>=previous&&v<=1);previous=v;}
 }
 assert.equal(objectEnvelope(0,1,192),1);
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

      // Hard-edged PCM sources fade in/out in place, not by delaying audio.
      const objects=new Renderer({processorOptions:{phone}});
      const silence=[new Float32Array(128),new Float32Array(128)];
      const home=coords(),position=(i)=>({x:home[3*i],y:home[3*i+1],z:home[3*i+2],size:0});
      const send=(speaker,stream)=>objects.port.onmessage({data:{...position(speaker),stream}});
      const target=3, length=2048;
      send(target,new Float32Array(length).fill(.2));
      objects.process([silence],output);
      assert.equal(channels[target][0],0);
      assert.ok(channels[target][127]>.02);
      for(let block=1;block<length/128;block++)objects.process([silence],output);
      assert.ok(channels[target][0]>0);
      assert.equal(channels[target][127],0);
      objects.process([silence],output);
      assert.ok(channels.every(ch=>ch.every(v=>v===0)));

      // Saturate the independent pool. The six analysis voices are quieter
      // than every object, yet a new object may not occupy them.
      const count=phone?16:48;
      const crowded=new Renderer({processorOptions:{phone}});
      const sendCrowded=(speaker,stream)=>crowded.port.onmessage({data:{...position(speaker),stream}});
      const live=new Float32Array(8192).fill(.12);
      for(let i=BED_VOICES;i<count;i++)sendCrowded(i===BED_VOICES?target:4,live);
      for(let block=0;block<12;block++)crowded.process([silence],output);
      const previous=channels[target][127];
      const old=crowded.voices[BED_VOICES].source;
      assert.ok(previous>.08);
      crowded.levels.fill(.5,BED_VOICES);
      crowded.levels[BED_VOICES]=.01; // quietest valid slot
      crowded.levels.fill(0,0,BED_VOICES);
      const incoming=new Float32Array(4096).fill(.1);
      sendCrowded(8,incoming);
      assert.ok(crowded.voices.slice(0,BED_VOICES).every(v=>v.source===null));
      assert.equal(crowded.voices[BED_VOICES].source.stream,incoming);
      assert.equal(crowded.voices[BED_VOICES].tail,old);
      // Another message before the next audio quantum must keep the actual
      // audible release, not replace it with the unsounded queued source.
      const queued=new Float32Array(4096).fill(.11);
      sendCrowded(8,queued);
      assert.equal(crowded.voices[BED_VOICES].source.stream,queued);
      assert.equal(crowded.voices[BED_VOICES].tail,old);
      crowded.process([silence],output);
      // The old signal starts its short release at its previous amplitude
      // and position instead of dropping to zero on the replacement event.
      assert.ok(Math.abs(channels[target][0]-previous)<.003);
      assert.ok(Math.abs(channels[target][127])<previous*.5);
      crowded.process([silence],output);
      assert.equal(crowded.voices[BED_VOICES].tail,null);
      assert.ok(channels[8].some(v=>Math.abs(v)>.005));
      assert.ok(channels.every(ch=>ch.every(v=>Number.isFinite(v)&&Math.abs(v)<=.89)));
      // Native HDMI surround activity suppresses synthetic duplicates while
      // keeping the two direct front channels; original discrete lanes are
      // independently patched by AVP, not copied by the object worklet.
      const native=new Renderer({processorOptions:{phone}});
      native.port.onmessage({data:{enabled:true,soft:false}});
      const hdmi=Array.from({length:8},()=>new Float32Array(128));
      hdmi[0].fill(.25);hdmi[1].fill(-.125);hdmi[2].fill(.2);
      for(let b=0;b<80;b++)native.process([hdmi],output);
      assert.equal(native.nativeBlend,0);
      assert.ok(channels[0].every(v=>v===.25)&&channels[4].every(v=>v===-.125));
      assert.ok(channels.every((ch,i)=>i===0||i===4||ch.every(v=>v===0)));
      // Connected silent planes also enter the bounded idle path (a
      // disconnected-only test misses the real media-browser behavior).
      const idle=new Renderer({processorOptions:{phone}});
      idle.silent=48000*11;
      for(const ch of channels)ch.fill(.8);
      idle.process([silence],output);
      assert.ok(idle.sleeping&&channels.every(ch=>ch.every(v=>v===0)));
      silence[0][0]=.2;idle.process([silence],output);
      assert.ok(!idle.sleeping&&Math.abs(channels[0][0]-.2)<1e-6);
      silence[0][0]=0;
    }
  } finally {
    delete globalThis.AudioWorkletProcessor;
    delete globalThis.registerProcessor;
    delete globalThis.sampleRate;
  }
});
