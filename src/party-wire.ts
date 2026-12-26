// PeerJS packets are untrusted structured data. Keep malformed packets and
// stale connection failures from interrupting other players' shared state.
import {validReadinessFault,validReadinessFaults} from "./party-media-status.ts";
import {validRevision} from "./party-revisions.ts";
import { validPhoneFrame } from "./phone-frame.ts";
import { isDriveMovie } from "./rooms/auditorium/drive/source.ts";

const record=(v:unknown):v is Record<string,any>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const string=(v:unknown,max:number):v is string=>typeof v==="string"&&v.length<=max;
const id=(v:unknown)=>string(v,160)&&v.length>0;
const finite=(v:unknown)=>typeof v==="number"&&Number.isFinite(v);
const optionalBool=(v:unknown)=>v==null||typeof v==="boolean";
// Generous limits cover all estate, cinema and service corridors while
// preventing huge transforms or recursive peer payloads reaching the renderer.
const worldCoordinate=(v:unknown)=>finite(v)&&Math.abs(v as number)<=512;
const worldAngle=(v:unknown)=>finite(v)&&Math.abs(v as number)<=Math.PI*4;
export function validSharedState(value:unknown) {
  if(!record(value))return false;
  const stack:{value:unknown;depth:number}[]=[{value,depth:0}];
  let nodes=0,characters=0;
  while(stack.length){
    const {value:v,depth}=stack.pop()!;
    if(++nodes>8192||depth>12)return false;
    if(v===null||typeof v==="boolean")continue;
    if(typeof v==="number"){if(!Number.isFinite(v)||Math.abs(v)>Number.MAX_SAFE_INTEGER)return false;continue;}
    if(typeof v==="string"){characters+=v.length;if(v.length>16384||characters>131072)return false;continue;}
    if(Array.isArray(v)){
      if(v.length>2048||nodes+stack.length+v.length>8192)return false;
      for(const child of v)stack.push({value:child,depth:depth+1});
      continue;
    }
    if(!record(v))return false;
    const prototype=Object.getPrototypeOf(v);
    if(prototype!==Object.prototype&&prototype!==null)return false;
    const keys=Object.keys(v);
    if(keys.length>1024||nodes+stack.length+keys.length>8192)return false;
    for(const key of keys){
      characters+=key.length;
      if(key.length>160||characters>131072||key==="__proto__"||key==="constructor"||key==="prototype")return false;
      stack.push({value:v[key],depth:depth+1});
    }
  }
  return true;
}
const videoId=(v:unknown)=>typeof v==="string"&&/^[\w-]{11}$/.test(v);

export function validUiPacket(m:unknown) {
  if(!record(m)||(m.root!=="tv"&&m.root!=="pc")||(m.type!=="click"&&m.type!=="input"))return false;
  return Array.isArray(m.path)&&m.path.length<=64&&m.path.every((n:unknown)=>
    typeof n==="number"&&Number.isSafeInteger(n)&&n>=0&&n<=4096)&&
    string(m.tag,64)&&/^[A-Za-z][\w:-]*$/.test(m.tag)&&(m.v==null||string(m.v,8192));
}

export function validPartyPacket(m:unknown,hosting:boolean,peerId:string) {
  if(!record(m)||(m.seq!==undefined&&!validRevision(m.seq)))return false;
  switch(m.k){
    case "hello":case "chat":case "phone":
      if(!id(m.id)||(hosting&&m.id!==peerId))return false;
      if(m.k==="hello")return string(m.name,128)&&!!m.name.trim();
      if(m.k==="chat")return string(m.text,400)&&!!m.text.trim();
      return (m.epoch===undefined||validRevision(m.epoch))&&validPhoneFrame(m.frame);
    case "bye":
      // Only the host announces disconnects. A guest cannot evict another avatar.
      return !hosting&&id(m.id);
    case "pose":{
      const p=m.p;
      return record(p)&&id(p.id)&&(!hosting||p.id===peerId)&&string(p.n,128)&&
        [p.x,p.y,p.z].every(worldCoordinate)&&worldAngle(p.ry)&&optionalBool(p.phone)&&optionalBool(p.seated)&&
        (p.seat==null||typeof p.seat==="string"&&/^-?\d{1,6}:-?\d{1,6}:-?\d{1,6}$/.test(p.seat)&&p.seated===true)&&
        (p.activity==null||string(p.activity,64))&&(p.phoneEpoch===undefined||validRevision(p.phoneEpoch));
    }
    case "state":return string(m.key,160)&&m.key.length>0&&validSharedState(m.v);
    case "action":return string(m.key,160)&&m.key.length>0&&finite(m.value);
    case "ui":return validUiPacket(m);
    case "yid":return m.key==="tv"&&(m.id===""||videoId(m.id));
    case "yt":return m.key==="tv"&&record(m.s)&&videoId(m.s.id)&&
      typeof m.s.paused==="boolean"&&finite(m.s.t)&&m.s.t>=0;
    case "cine":return record(m.s)&&typeof m.s.paused==="boolean"&&finite(m.s.t)&&m.s.t>=0&&
      (m.s.drive==null||isDriveMovie(m.s.drive))&&optionalBool(m.s.transmitting)&&
      optionalBool(m.s.waiting)&&optionalBool(m.s.demo)&&
      (m.s.round==null||Number.isSafeInteger(m.s.round)&&m.s.round>=0)&&
      (m.s.faults==null||validReadinessFaults(m.s.faults));
    case "buffer":return hosting&&id(m.id)&&Number.isSafeInteger(m.round)&&m.round>=0&&
      Number.isInteger(m.percent)&&m.percent>=0&&m.percent<=100&&(m.fault==null||validReadinessFault(m.fault));
    case "transport":
      if(!hosting)return false;
      if(m.command==="select")return isDriveMovie(m.value);
      return id(m.id)&&(m.command==="seek"?finite(m.value):
        ["toggle","transmit","preview"].includes(m.command));
    default:return false;
  }
}

type Sender = { open:boolean; send(message:any):void|Promise<void> };
export function sendPartyPacket(connection:Sender,message:unknown,onFailure:()=>void) {
  if(!connection.open)return false;
  // PeerJS can return a rejected promise when its binary packing is async.
  // Handle both that and a synchronous failure, independently per connection.
  try {
    const result=connection.send(message);
    if(result)void result.catch(onFailure);
    return true;
  } catch {
    onFailure();
    return false;
  }
}
