import { isMobileScreen } from "../../../video-render";
import url from "./object-worklet.ts?worker&url";
import { frameSize, telemetry, type SoundObject } from "./objects";
import { loadGraphics } from "../../../graphics-settings";

export const mobile=typeof navigator!=="undefined" && isMobileScreen(navigator);
export const simple=()=>mobile || loadGraphics(mobile).q==="low";
export const soft=()=>localStorage.getItem("rail-motion")==="1" || matchMedia("(prefers-reduced-motion: reduce)").matches;
export const dim=()=>localStorage.getItem("rail-flash")==="1";
let current:AudioWorkletNode|undefined;
let read: (()=>void)|undefined;
export function motionFrame(){read?.();return telemetry;}
export function playObject(object:SoundObject) {
  if(!current || !object.stream.length || !Number.isFinite(object.x+object.y+object.z+object.size) ||
    object.path?.some(p=>!Number.isFinite(p.x+p.y+p.z+p.time))) return false;
  current.port.postMessage(object);
  return true;
}
export function renderer(c:AudioContext,stereo:readonly AudioNode[],outputs:AudioNode[]){
  const input=c.createChannelMerger(2),bypass=c.createGain();
  stereo.forEach((node,i)=>node.connect(input,0,i));
  input.connect(bypass);
  const direct=c.createChannelSplitter(2);
  bypass.connect(direct);direct.connect(outputs[0],0);direct.connect(outputs[4],1);
  let enabled=false,node:AudioWorkletNode|undefined;
  const sync=()=>node?.port.postMessage({enabled,soft:soft()});
  const fallback=()=>{
    window.removeEventListener("rail-options",sync);
    bypass.gain.value=1;
    if(current===node){current=undefined;read=undefined;}
    node?.disconnect();node=undefined;
  };
  if(c.audioWorklet) void c.audioWorklet.addModule(url).then(()=>{
    const buffer=globalThis.crossOriginIsolated && typeof SharedArrayBuffer!=="undefined" ?
      new SharedArrayBuffer(4*(frameSize+1)):undefined;
    node=new AudioWorkletNode(c,"rail-renderer",{numberOfOutputs:3,outputChannelCount:[14,14,14],
      channelCount:2,channelCountMode:"explicit",channelInterpretation:"discrete",processorOptions:{phone:mobile,buffer}});
    node.onprocessorerror=fallback;
    current=node;
    if(buffer){
      const seq=new Int32Array(buffer,0,1),data=new Float32Array(buffer,4),copy=new Float32Array(frameSize);
      let last=0;
      read=()=>{
        const start=Atomics.load(seq,0);
        if(start===last || start%2)return;
        copy.set(data);
        if(Atomics.load(seq,0)===start){telemetry.set(copy);last=start;}
      };
    }else node.port.onmessage=e=>telemetry.set(e.data);
    input.connect(node);
    for(let bank=0;bank<3;bank++){
      const split=c.createChannelSplitter(14);
      node.connect(split,bank);
      for(let i=0;i<14;i++)split.connect(outputs[bank*14+i],i);
    }
    bypass.gain.value=0;
    sync();
    window.addEventListener("rail-options",sync);
  }).catch(fallback);
  return (active:boolean)=>{if(enabled!==active){enabled=active;sync();}};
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
