import {initializeRailFrame,dots,frameSize,meters,railTargets,railSpeeds,railState,railClock,railReduced,Panner,objectVoiceSlot,objectEnvelope,BED_VOICES,rails,type SoundObject} from "./objects.ts";
import {HDMI_CHANNELS as bed} from "./channels.ts";
import {StereoBed} from "./stereo-bed.ts";
import {LISTENER} from "../layout.ts";
import {safeSample} from "./discrete.ts";
import {audiblePlanes,nativeSignalHold,safeSignal} from "./audio-reliability.ts";
declare const sampleRate:number;
declare const currentTime:number;
declare abstract class AudioWorkletProcessor {readonly port:MessagePort}
const sr=sampleRate, tau=2*Math.PI;
const coefficient=(f:number)=>1-Math.exp(-tau*f/sr);
const bands=[100,400,1400,4200,9000].map(coefficient);
const smooth=1-Math.exp(-1/(sr*.008));

const fadeSamples=Math.max(1,Math.round(sr*.004));
const hasStream=(voice:{source:SoundObject|null;tail:SoundObject|null})=>!!(voice.source||voice.tail);
const streamSample=(src:SoundObject,index:number)=>{
  const sample=src.stream[index];
  return safeSignal(sample)*objectEnvelope(index,src.stream.length,fadeSamples);
};
class Renderer extends AudioWorkletProcessor {
  frame=new Float32Array(frameSize);
  seq?:Int32Array;
  shared?:Float32Array;
  panner=new Panner();
  velocity=new Float32Array(42);
  voices=Array.from({length:48},()=>({
    source:null as SoundObject|null,index:0,x:LISTENER.x,y:5,z:LISTENER.z,size:0,
    target:new Float32Array(42),gain:new Float32Array(42),
    tail:null as SoundObject|null,tailIndex:0,tailLeft:0,tailGain:new Float32Array(42),
    ll:0,rr:0,lr:0,energy:0,pan:0,correlation:0,envelope:0
  }));
  levels:Float32Array;
  left=new Float32Array(5);right=new Float32Array(5);
  bed=new StereoBed(sr);
  phase=0;motion=false;enabled=false;
  hz:number;
  constructor(options:{processorOptions:{phone:boolean;buffer?:SharedArrayBuffer}}){
    super();
    const {phone,buffer}=options.processorOptions;
    this.hz=phone?60:100;
    this.levels=new Float32Array(phone?16:48);
    initializeRailFrame(this.frame);this.panner.update(this.frame);
    if(buffer){this.seq=new Int32Array(buffer,0,1);this.shared=new Float32Array(buffer,4);}
    this.port.onmessage=({data})=>{
      if(data.stream instanceof Float32Array){
        const slot=objectVoiceSlot(this.levels),v=this.voices[slot];
        // Keep a four-ms release of the stolen source at its old position.
        // Snapshot the existing gain vector rather than re-panning this tail
        // toward the new source, which would create a directional glitch.
        // A queued replacement has not sounded yet; preserve the audible
        // earlier release instead of overwriting it with a silent source.
        if(v.source&&v.index>0){
          v.tail=v.source;v.tailIndex=v.index;v.tailLeft=fadeSamples;
          v.tailGain.set(v.gain);
        }
        v.source=data;v.index=0;v.size=data.size;v.x=data.x;v.y=data.y;v.z=data.z;
        this.silent=0;this.levels[slot]=1e-6;v.gain.fill(0);this.panner.gains(this.frame,v.x,v.y,v.z,v.size,v.target);
      } else {
        this.motion=data.soft;
        if(this.enabled && !data.enabled){
          this.bed=new StereoBed(sr);
          this.left.fill(0);this.right.fill(0);
        }
        this.enabled=data.enabled;
      }
    };
  }
  private publish(state:number){
    const f=this.frame;
    f[railState]=state;
    f[railClock]=typeof currentTime==="number"?currentTime:this.samples/sr;
    f[railReduced]=Number(this.motion);
    if(this.shared && this.seq){
      Atomics.add(this.seq,0,1);this.shared.set(f);Atomics.add(this.seq,0,1);
    }else this.port.postMessage(f);
  }
  tick(){
    const f=this.frame,n=this.levels.length;
    for(let i=0;i<n;i++){
      const v=this.voices[i],src=v.source;
      if(src){
        const path=src.path;
        if(path?.length){
          const t=v.index/sr;
          let j=0;while(j+1<path.length && path[j+1].time<t)j++;
          const a=path[j],b=path[j+1]||a,q=Math.min(1,Math.max(0,(t-a.time)/(b.time-a.time||1)));
          v.x=a.x+(b.x-a.x)*q;v.y=a.y+(b.y-a.y)*q;v.z=a.z+(b.z-a.z)*q;
        }
      } else if(i<BED_VOICES){
        const sum=v.ll+v.rr+1e-10,pan=(v.ll-v.rr)/sum,phase=2*v.lr/sum;
        const envelope=Math.min(1,Math.sqrt(sum*this.hz/sr)*7);
        // Each pair has a stable left/right home. Smooth placement over
        // roughly 90 ms to avoid bouncing between triangles on every tick.
        const follow=1-Math.exp(-1/(.09*this.hz));
        v.pan+=(pan-v.pan)*follow;
        v.correlation+=(phase-v.correlation)*follow;
        v.envelope+=(envelope-v.envelope)*follow;
        const sign=i%2===0?1:-1;
        v.x=LISTENER.x+(i<2?5:i<4?-3:1)-3*v.correlation+v.envelope*2;
        v.z=LISTENER.z+(i<4?7:3.5)*sign+3*v.pan;
        v.y=4.52+Math.floor(i/2)*2.7+v.envelope;
        v.size=.42+.17*(1-v.correlation);
        v.ll=v.rr=v.lr=0;
      }
      this.levels[i]=src||i<BED_VOICES?Math.max(src?1e-7:0,v.energy):0;v.energy=0;
      const k=dots+i*4;
      f[k]=v.x;f[k+1]=v.y;f[k+2]=v.z;f[k+3]=this.levels[i];
    }
    for(let i=0;i<42;i++){
      const rail=rails[i];
      if(!rail.travel)continue;
      const k=i*3+(rail.axis==="z"?2:0);
      let weight=.001,sum=0;
      for(let j=0;j<n;j++){
        const v=this.voices[j],dx=v.x-rail.home.x,dy=v.y-rail.home.y,dz=v.z-rail.home.z;
        const gain=this.levels[j]/(1+.05*(dx*dx+dy*dy+dz*dz));
        weight+=gain;sum+=gain*(rail.axis==="z"?dz:dx);
      }
      const t=rail.travel,setpoint=rail.base+Math.max(-t,Math.min(t,sum/weight)),before=f[k],delta=setpoint-before;
      f[railTargets+i]=setpoint;
      const limit=this.motion?.22:1.15,acc=(this.motion?.6:2.6)/this.hz;
      const goal=Math.max(-limit,Math.min(limit,delta*3));
      this.velocity[i]+=Math.max(-acc,Math.min(acc,goal-this.velocity[i]));
      f[k]=Math.max(rail.base-t,Math.min(rail.base+t,f[k]+this.velocity[i]/this.hz));
      // Observed displacement, not the internal motor velocity at a hard stop.
      f[railSpeeds+i]=(f[k]-before)*this.hz;
    }
    this.panner.update(f);
    for(let i=0;i<n;i++){
      const v=this.voices[i];
      if(this.levels[i]>0)this.panner.gains(f,v.x,v.y,v.z,v.size,v.target);
      else v.target.fill(0);
    }
    this.publish(1);
    for(let i=0;i<42;i++)f[meters+i]*=.8;
  }
  mix=new Float32Array(42);
  silent=0;
  samples=0;
  sleeping=false;
  private sleepReportAt=-Infinity;
  nativeHold=0;nativeBlend=1;
  process(inputs:Float32Array[][],outputs:Float32Array[][]){
    const input=inputs[0]??[],mix=this.mix,frames=outputs[0]?.[0]?.length??0;
    if(!frames)return true;
    this.samples+=frames;
    const audible=audiblePlanes(input);
    // AudioWorklet receives connected zero-filled planes even when paused.
    // Sleep only after enough time for the slowest reduced-motion rail.
    this.silent=audible?0:this.silent+frames;
    if(this.silent>sr*10&&!this.voices.some(hasStream)){
      if(!this.sleeping){
        this.sleeping=true;this.bed=new StereoBed(sr);this.left.fill(0);this.right.fill(0);
        // No simulated rail travel occurs during this sleep. Publish the
        // last commanded/observed positions with zero observed speed and
        // peaks, and explicitly mark the held state instead of faking live.
        this.frame.fill(0,railSpeeds,railSpeeds+42);
        this.frame.fill(0,meters,dots);this.publish(2);this.sleepReportAt=this.samples;
      }
      // One tiny idle heartbeat per second distinguishes a sleeping graph
      // from a stalled/disconnected telemetry publisher.
      if(this.samples-this.sleepReportAt>=sr){this.publish(2);this.sleepReportAt=this.samples;}
      for(const bank of outputs)for(const plane of bank)plane.fill(0);
      return true;
    }
    this.sleeping=false;
    this.nativeHold=nativeSignalHold(this.nativeHold,frames,sr,audiblePlanes(input,2));
    const targetNative=this.nativeHold>0?0:1;
    for(let s=0;s<outputs[0][0].length;s++){
      if((this.phase+=this.hz)>=sr){this.phase-=sr;this.tick();}
      mix.fill(0);
      const left=input[0]?.[s]??0,right=input[1]?.[s]??0;
      const l=safeSignal(left),r=safeSignal(right);
      // Continuous native programme detection; preserve all direct 7.1
      // lanes and stop synthesizing duplicate centre/surround content.
      this.nativeBlend+=(targetNative-this.nativeBlend)*smooth;
      if(Math.abs(targetNative-this.nativeBlend)<1e-5)this.nativeBlend=targetNative;
      const blend=this.enabled?this.nativeBlend:0;
      if(this.enabled){
        this.bed.render(l,r,mix);
        if(blend!==1)for(let k=0;k<42;k++)mix[k]*=blend;
        mix[bed[0]]+=l*(1-blend);mix[bed[1]]+=r*(1-blend);
      }else{mix[bed[0]]=l;mix[bed[1]]=r;}
      let lastL=0,lastR=0;
      for(let j=0;j<this.levels.length;j++){
        const v=this.voices[j];
        let sample=0;
        if(j<BED_VOICES && this.enabled){
          const lo=j===5?this.bed.left:this.left[j]+=bands[j]*(this.bed.left-this.left[j]);
          const ro=j===5?this.bed.right:this.right[j]+=bands[j]*(this.bed.right-this.right[j]);
          const a=lo-lastL,b=ro-lastR;lastL=lo;lastR=ro;
          v.ll+=a*a;v.rr+=b*b;v.lr+=a*b;
          const body=j%2===0?this.bed.left:this.bed.right;
          const focus=j%2===0?a:b;
          sample=(.165*body+.105*focus)*blend;
        }
        if(v.tail){
          const t=v.tailLeft/fadeSamples;
          const tail=streamSample(v.tail,v.tailIndex++)*t*t*(3-2*t);
          if(tail)for(let k=0;k<42;k++)mix[k]+=tail*v.tailGain[k];
          if(--v.tailLeft<=0||v.tailIndex>=v.tail.stream.length)v.tail=null;
        }
        if(v.source){
          sample=streamSample(v.source,v.index++);
          if(v.index>=v.source.stream.length)v.source=null;
        }
        v.energy=Math.max(v.energy,Math.abs(sample));
        if(!sample&&!v.source&&j>=BED_VOICES)continue;
        for(let k=0;k<42;k++){
          const g=v.gain[k]+=smooth*(v.target[k]-v.gain[k]);
          mix[k]+=sample*g;
        }
      }
      for(let j=0;j<42;j++){
        const value=safeSample(mix[j]);
        outputs[Math.floor(j/14)][j%14][s]=value;
        this.frame[meters+j]=Math.max(this.frame[meters+j],Math.abs(value));
      }
    }
    return true;
  }
}
declare function registerProcessor(name:string,processor:typeof Renderer):void;
registerProcessor("rail-renderer",Renderer);
