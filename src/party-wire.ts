// PeerJS packets are untrusted structured data. Keep malformed packets and
// stale connection failures from interrupting other players' shared state.
import { isDriveMovie } from "./rooms/auditorium/drive/source.ts";

const record=(v:unknown):v is Record<string,any>=>!!v&&typeof v==="object"&&!Array.isArray(v);
const string=(v:unknown,max:number):v is string=>typeof v==="string"&&v.length<=max;
const id=(v:unknown)=>string(v,160)&&v.length>0;
const finite=(v:unknown)=>typeof v==="number"&&Number.isFinite(v);
const optionalBool=(v:unknown)=>v==null||typeof v==="boolean";
const videoId=(v:unknown)=>typeof v==="string"&&/^[\w-]{11}$/.test(v);

export function validUiPacket(m:unknown) {
  if(!record(m)||(m.root!=="tv"&&m.root!=="pc")||(m.type!=="click"&&m.type!=="input"))return false;
  return Array.isArray(m.path)&&m.path.length<=64&&m.path.every((n:unknown)=>
    typeof n==="number"&&Number.isSafeInteger(n)&&n>=0&&n<=4096)&&
    string(m.tag,64)&&/^[A-Za-z][\w:-]*$/.test(m.tag)&&(m.v==null||string(m.v,8192));
}

export function validPartyPacket(m:unknown,hosting:boolean,peerId:string) {
  if(!record(m))return false;
  switch(m.k){
    case "hello":case "chat":case "phone":
      if(!id(m.id)||(hosting&&m.id!==peerId))return false;
      if(m.k==="hello")return string(m.name,128)&&!!m.name.trim();
      if(m.k==="chat")return string(m.text,400)&&!!m.text.trim();
      return string(m.frame,24000)&&m.frame.startsWith("data:image/jpeg;base64,");
    case "bye":
      // Only the host announces disconnects. A guest cannot evict another avatar.
      return !hosting&&id(m.id);
    case "pose":{
      const p=m.p;
      return record(p)&&id(p.id)&&(!hosting||p.id===peerId)&&string(p.n,128)&&
        [p.x,p.y,p.z,p.ry].every(finite)&&optionalBool(p.phone)&&optionalBool(p.seated)&&
        (p.activity==null||string(p.activity,64));
    }
    case "state":return string(m.key,160)&&m.key.length>0&&record(m.v);
    case "action":return string(m.key,160)&&m.key.length>0&&finite(m.value);
    case "ui":return validUiPacket(m);
    case "yid":return m.key==="tv"&&(m.id===""||videoId(m.id));
    case "yt":return m.key==="tv"&&record(m.s)&&videoId(m.s.id)&&
      typeof m.s.paused==="boolean"&&finite(m.s.t)&&m.s.t>=0;
    case "cine":return record(m.s)&&typeof m.s.paused==="boolean"&&finite(m.s.t)&&m.s.t>=0&&
      (m.s.drive==null||isDriveMovie(m.s.drive))&&optionalBool(m.s.transmitting)&&
      optionalBool(m.s.waiting)&&optionalBool(m.s.demo)&&
      (m.s.round==null||Number.isSafeInteger(m.s.round)&&m.s.round>=0);
    case "buffer":return hosting&&id(m.id)&&Number.isSafeInteger(m.round)&&m.round>=0&&
      Number.isInteger(m.percent)&&m.percent>=0&&m.percent<=100;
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
