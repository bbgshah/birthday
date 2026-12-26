import { isMobileScreen } from "../../../video-render";
import url from "./object-worklet.ts?worker&url";
import { frameSize, telemetry,coords,meters,objectEnd,rails,railTargets,railSpeeds,railState,railClock,railReduced,type SoundObject } from "./objects";
import {fallbackProgress} from "./audio-reliability.ts";
import {railHealth} from "./rail-health.ts";
import { loadGraphics } from "../../../graphics-settings";

export const mobile=typeof navigator!=="undefined" && isMobileScreen(navigator);
export const simple=()=>mobile || loadGraphics(mobile).q==="low";
export const soft=()=>localStorage.getItem("rail-motion")==="1" || matchMedia("(prefers-reduced-motion: reduce)").matches;
export const dim=()=>localStorage.getItem("rail-flash")==="1";
let current:AudioWorkletNode|undefined;
let read: (()=>void)|undefined;
let rendererMode:"idle"|"loading"|"worklet"|"stereo fallback"="idle",upmixRequested=false;
let rendererContext:AudioContext|undefined;
export function rendererDiagnostics(){
 const context=current?.context??rendererContext;
 return {mode:rendererMode,upmixRequested,virtualSlots:mobile?16:48,contextState:context?.state??"absent",
  sampleAgeMs:rendererMode==="worklet"&&context&&telemetry[railState]>0?
    Math.max(0,(context.currentTime-telemetry[railClock])*1000):null};
}
export function motionFrame(){read?.();return telemetry;}
if(typeof window!=="undefined")window.mansionRailHealth=()=>railHealth(motionFrame(),rendererDiagnostics());
function playObject(object:SoundObject) {
  if(!current || !object.stream.length || !Number.isFinite(object.x+object.y+object.z+object.size) ||
    object.path?.some(p=>!Number.isFinite(p.x+p.y+p.z+p.time))) return false;
  current.port.postMessage(object);
  return true;
}
export function renderer(c:AudioContext,stereo:readonly AudioNode[],outputs:AudioNode[],nativeSplit?:AudioNode){
  rendererContext=c;
  const input=c.createChannelMerger(8),stereoInput=c.createChannelMerger(2),bypass=c.createGain();
  stereo.forEach((node,i)=>{node.connect(input,0,i);node.connect(stereoInput,0,i);});
  // Additional native HDMI lanes are analysis-only in this worklet. Their
  // existing independent speaker paths in AVP remain untouched.
  if(nativeSplit)for(let i=2;i<8;i++)nativeSplit.connect(input,i,i);
  stereoInput.connect(bypass);
  const direct=c.createChannelSplitter(2);
  bypass.connect(direct);direct.connect(outputs[0],0);direct.connect(outputs[4],1);
  let enabled=false,node:AudioWorkletNode|undefined;
  const bankGains:GainNode[]=[],splits:ChannelSplitterNode[]=[];
  const sync=()=>node?.port.postMessage({enabled,soft:soft()});
  const fade=(p:AudioParam,target:number,seconds=.025)=>{
    const t=c.currentTime;
    if(typeof p.cancelAndHoldAtTime==="function")p.cancelAndHoldAtTime(t);
    else{p.cancelScheduledValues(t);p.setValueAtTime(p.value,t);}
    p.linearRampToValueAtTime(target,t+seconds);
  };
  rendererMode=c.audioWorklet?"loading":"stereo fallback";
  const fallback=()=>{
    rendererMode="stereo fallback";
    window.removeEventListener("rail-options",sync);
    fade(bypass.gain,1,.01);
    if(current===node){
      current=undefined;
      const start=performance.now(),previous=telemetry.slice(),home=coords();
      read=()=>{
        const elapsed=performance.now()-start,t=Math.max(0,Math.min(1,elapsed/750)),blend=fallbackProgress(elapsed);
        for(let i=0;i<meters;i++)telemetry[i]=previous[i]+(home[i]-previous[i])*blend;
        for(let i=meters;i<objectEnd;i++)telemetry[i]=previous[i]*(1-blend);
        for(const [i,rail] of rails.entries()){
          const k=i*3+(rail.axis==="z"?2:0);
          telemetry[railTargets+i]=rail.base;telemetry[railSpeeds+i]=(home[k]-previous[k])*6*t*(1-t)/.75;
        }
        telemetry[railState]=0;telemetry[railReduced]=0;
        if(blend===1)read=undefined;
      };
    }
    if(node){
      node.port.onmessage=null;
      try{input.disconnect(node);}catch{/* disconnected */}
      node.disconnect();
    }
    for(const gain of bankGains)gain.disconnect();
    for(const split of splits)split.disconnect();
    node=undefined;
  };
  if(c.audioWorklet) void c.audioWorklet.addModule(url).then(()=>{
    const buffer=globalThis.crossOriginIsolated && typeof SharedArrayBuffer!=="undefined" ?
      new SharedArrayBuffer(4*(frameSize+1)):undefined;
    node=new AudioWorkletNode(c,"rail-renderer",{numberOfOutputs:3,outputChannelCount:[14,14,14],
      channelCount:8,channelCountMode:"explicit",channelInterpretation:"discrete",processorOptions:{phone:mobile,buffer}});
    node.onprocessorerror=fallback;
    current=node;rendererMode="worklet";telemetry[railState]=0;
    if(buffer){
      const seq=new Int32Array(buffer,0,1),data=new Float32Array(buffer,4),copy=new Float32Array(frameSize);
      let last=0;
      read=()=>{
        const start=Atomics.load(seq,0);
        if(start===last || start%2)return;
        copy.set(data);
        if(Atomics.load(seq,0)===start){telemetry.set(copy);last=start;}
      };
    }else {read=undefined;node.port.onmessage=e=>{if(e.data instanceof Float32Array&&e.data.length===frameSize)telemetry.set(e.data);};}
    input.connect(node);
    for(let bank=0;bank<3;bank++){
      const split=c.createChannelSplitter(14),gate=c.createGain();
      gate.gain.value=0;gate.channelCount=14;gate.channelCountMode="explicit";gate.channelInterpretation="discrete";
      bankGains.push(gate);splits.push(split);
      node.connect(gate,bank);gate.connect(split);
      for(let i=0;i<14;i++)split.connect(outputs[bank*14+i],i);
    }
    sync();
    // Same L/R programme in the two routes during startup: a short
    // unity-sum crossfade avoids the previous instantaneous level jump.
    fade(bypass.gain,0);
    for(const gate of bankGains)fade(gate.gain,1);
    window.addEventListener("rail-options",sync);
  }).catch(fallback);
  return (active:boolean)=>{upmixRequested=active;if(enabled!==active){enabled=active;sync();}};
}

export function demonstration(kind:string){
  if(!current)return false;
  const rate=current.context.sampleRate;
  for(let i=0;i<(kind==="Rain"?9:1);i++){
    const rain=kind==="Rain",duration=rain?1+i*.3:6;
    const stream=new Float32Array(Math.round(rate*duration));
    for(let j=0;j<stream.length;j++){
      const t=j/rate;
      stream[j]=Math.sin(Math.PI*t/duration)**2*(rain?.026*(Math.random()-.5):.09*Math.sin(2*Math.PI*(220*t+14*t*t)));
    }
    const path=Array.from({length:25},(_,j)=>{
      const a=j*Math.PI/12,time=duration*j/24;
      if(rain)return {time,x:-27+i*2,y:12-6*j/24,z:5.5+7*Math.sin(i*2)};
      return kind==="Flyover"?{time,x:-30+j,y:6+6*Math.sin(a/2),z:5.5}:
        {time,x:-19+10*Math.cos(a),z:5.5+9*Math.sin(a),y:5};
    });
    playObject({...path[0],size:rain?.5:.04,path,stream});
  }
  return true;
}
