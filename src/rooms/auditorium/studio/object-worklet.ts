import {coords,dots,frameSize,meters,Panner,quietest,rails,type SoundObject} from "./objects";
import {HDMI_CHANNELS as bed, CENTRE, HEIGHT, LFE} from "./channels";
import {LISTENER} from "../layout";
import {safeSample} from "./discrete";
declare const sampleRate:number;
declare abstract class AudioWorkletProcessor {readonly port:MessagePort}
const sr=sampleRate, tau=2*Math.PI;
const coefficient=(f:number)=>1-Math.exp(-tau*f/sr);
const bands=[100,400,1400,4200,9000].map(coefficient);
const smooth=1-Math.exp(-1/(sr*.008));
const bassCut=coefficient(95),hp=coefficient(240);
const hasStream=(voice:{source:SoundObject|null})=>!!voice.source;
class Renderer extends AudioWorkletProcessor {
  frame=new Float32Array(frameSize);
  seq?:Int32Array;
  shared?:Float32Array;
  panner=new Panner();
  velocity=new Float32Array(42);
  voices=Array.from({length:48},()=>({
    source:null as SoundObject|null,index:0,x:LISTENER.x,y:5,z:LISTENER.z,size:0,
    target:new Float32Array(42),gain:new Float32Array(42),
    ll:0,rr:0,lr:0,energy:0
  }));
  levels:Float32Array;
  left=new Float32Array(5);right=new Float32Array(5);
  delay=new Float32Array(2048);
  count=0;phase=0;fast=0;slow=0;low=0;roomLow=0;motion=false;enabled=false;
  hz:number;
  constructor(options:{processorOptions:{phone:boolean;buffer?:SharedArrayBuffer}}){
    super();
    const {phone,buffer}=options.processorOptions;
    this.hz=phone?60:100;
    this.levels=new Float32Array(phone?16:48);
    this.frame.set(coords());this.panner.update(this.frame);
    if(buffer){this.seq=new Int32Array(buffer,0,1);this.shared=new Float32Array(buffer,4);}
    this.port.onmessage=({data})=>{
      if(data.stream instanceof Float32Array){
        const free=this.levels.indexOf(0,6);
        const slot=free===-1?quietest(this.levels):free,v=this.voices[slot];
        v.source=data;v.index=0;v.size=data.size;v.x=data.x;v.y=data.y;v.z=data.z;
        this.silent=0;this.levels[slot]=1e-6;v.gain.fill(0);this.panner.gains(this.frame,v.x,v.y,v.z,v.size,v.target);
      } else {this.motion=data.soft;this.enabled=data.enabled;}
    };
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
      } else if(i<6){
        const sum=v.ll+v.rr+1e-10,pan=(v.ll-v.rr)/sum,phase=2*v.lr/sum;
        const envelope=Math.min(1,Math.sqrt(sum*this.hz/sr)*7);
        v.x=LISTENER.x-8*phase+envelope*2;
        v.z=LISTENER.z+9*pan;
        v.y=4.52+i*1.25+envelope;
        v.size=.15+.28*(1-phase);
        v.ll=v.rr=v.lr=0;
      }
      this.levels[i]=src||i<6?Math.max(src?1e-7:0,v.energy):0;v.energy=0;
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
      const t=rail.travel,delta=rail.base+Math.max(-t,Math.min(t,sum/weight))-f[k];
      const limit=this.motion?.22:1.15,acc=(this.motion?.6:2.6)/this.hz;
      const goal=Math.max(-limit,Math.min(limit,delta*3));
      this.velocity[i]+=Math.max(-acc,Math.min(acc,goal-this.velocity[i]));
      f[k]=Math.max(rail.base-t,Math.min(rail.base+t,f[k]+this.velocity[i]/this.hz));
    }
    this.panner.update(f);
    for(let i=0;i<n;i++){
      const v=this.voices[i];
      if(this.levels[i]>0)this.panner.gains(f,v.x,v.y,v.z,v.size,v.target);
      else v.target.fill(0);
    }
    if(this.shared && this.seq){
      Atomics.add(this.seq,0,1);this.shared.set(f);Atomics.add(this.seq,0,1);
    }else this.port.postMessage(f);
    for(let i=0;i<42;i++)f[meters+i]*=.8;
  }
  mix=new Float32Array(42);
  silent=0;
  process(inputs:Float32Array[][],outputs:Float32Array[][]){
    const input=inputs[0],mix=this.mix;
    // Once rails and peak holds have settled, sleep through disconnected blocks.
    if(!input[0]?.length && this.silent>sr*5 && !this.voices.some(hasStream))return true;
    this.silent=input[0]?.length?0:this.silent+outputs[0][0].length;
    for(let s=0;s<outputs[0][0].length;s++){
      if((this.phase+=this.hz)>=sr){this.phase-=sr;this.tick();}
      mix.fill(0);
      const left=input[0]?.[s]??0,right=input[1]?.[s]??0;
      const l=Number.isFinite(left)?left:0,r=Number.isFinite(right)?right:0;
      const mid=(l+r)*.5,side=(l-r)*.5,level=Math.max(Math.abs(l),Math.abs(r));
      this.fast+=.16*(level-this.fast);this.slow+=.001*(level-this.slow);
      const transient=Math.max(0,Math.min(1,3*(this.fast-2*this.slow)/(.001+this.fast)));
      const sustain=1-transient;
      if(this.enabled){
        const centre=mid*Math.max(0,1-Math.abs(side)/(.001+Math.abs(mid)))*.72;
        const DryTransientBus=transient*(Math.abs(mid)>.3*level?mid:l);
        mix[CENTRE]=centre*sustain+DryTransientBus;
        mix[bed[0]]=(l-centre)*sustain*.78;mix[bed[1]]=(r-centre)*sustain*.78;
        this.low+=bassCut*(mid-this.low);
        for(let j=LFE;j<HEIGHT;j++)mix[j]=this.low*.32;
        this.roomLow+=hp*(side-this.roomLow);
        const ReverbSendBus=(side-this.roomLow)*sustain*.34;
        const i=this.count++&2047;
        this.delay[i]=ReverbSendBus;
        mix[bed[4]]=ReverbSendBus;mix[bed[5]]=-ReverbSendBus*.83;
        mix[bed[6]]=this.delay[(i+1311)&2047]*sustain;mix[bed[7]]=-this.delay[(i+1037)&2047]*sustain;
      }else {mix[bed[0]]=l;mix[bed[1]]=r;}
      let lastL=0,lastR=0;
      for(let j=0;j<this.levels.length;j++){
        const v=this.voices[j];
        let sample=0;
        if(j<6){
          const lo=j===5?l:this.left[j]+=bands[j]*(l-this.left[j]);
          const ro=j===5?r:this.right[j]+=bands[j]*(r-this.right[j]);
          const a=lo-lastL,b=ro-lastR;lastL=lo;lastR=ro;
          v.ll+=a*a;v.rr+=b*b;v.lr+=a*b;
          if(this.enabled)sample=(.36*(a-b)+.09*(a+b))*sustain;
        }
        if(v.source){
          sample=v.source.stream[v.index++]||0;
          if(!Number.isFinite(sample))sample=0;
          if(v.index>=v.source.stream.length)v.source=null;
        }
        v.energy=Math.max(v.energy,Math.abs(sample));
        if(!sample&&!v.source&&j>=6)continue;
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
