// Persistent objects use snapshots. Momentary actions must never replay on join.
export function sharedPanel<T extends Record<string,unknown>>(key:string,get:()=>T,set:(value:T)=>void|boolean,authority?:"host") {
  const host=window as Window & {SyncShared?:Record<string,unknown>};
  (host.SyncShared??={})[key]=authority==="host"?{get,set,guestPatch:()=>({})}:{get,set};
}

// Only the authoritative host publishes intermediate motion phases. Guests
// continue to submit target requests through the ordinary switch path.
export function motionRequest(delta:Record<string,unknown>){
  return typeof delta.open==="boolean"?{open:delta.open}:{};
}
export function sharedMotion<T>(key:string,read:()=>boolean,write:(open:boolean)=>void,
  phase:()=>T,sync:(value:unknown)=>boolean|void){
  const host=window as Window & {SyncShared?:Record<string,unknown>};
  (host.SyncShared??={})[key]={
    get:()=>({open:read(),motion:phase()}),
    guestPatch:motionRequest,
    set(value:{open?:boolean;motion?:unknown}){
      if(typeof value.open==="boolean"&&value.open!==read())write(value.open);
      if(value.motion!==undefined)return sync(value.motion);
    }
  };
}

export function sharedSwitch(key:string, read:()=>boolean, write:(open:boolean)=>void) {
  const host = window as Window & {SyncShared?:Record<string,unknown>};
  (host.SyncShared ??= {})[key] = {
    get:()=>({open:read()}),
    set(value:{open?:boolean}) {
      if (typeof value?.open === "boolean" && read() !== value.open) write(value.open);
    },
  };
}

const actions = new Map<string,(value:number)=>void|boolean>();
export function emitAction(key:string,value:number) {
  window.dispatchEvent(new CustomEvent("party:action",{detail:{key,value}}));
}
export function partyAction(key:string, run:(value:number)=>void|boolean) {
  actions.set(key,run);
  return (value=0) => {
    if(run(value)!==false)emitAction(key,value);
  };
}
export function receiveAction(key:string,value:number) {
  if (!Number.isFinite(value))return false;
  const action=actions.get(key);return action?action(value)!==false:undefined;
}

// Only transmit changed fields. Arrays (e.g. the patch list) are atomic.
type State = Record<string,any>;
const nested=(v:unknown):v is State=>!!v && typeof v==="object" && !Array.isArray(v);
export function changes(before:State, after:State):State {
  const delta:State=Object.create(null);
  for (const key of Object.keys(after)) {
    const a=before[key], b=after[key];
    if (a===b) continue;
    if (nested(a)&&nested(b)) {
      const child=changes(a,b);
      if (Object.keys(child).length) delta[key]=child;
    } else if (!Array.isArray(b)||JSON.stringify(a)!==JSON.stringify(b)) delta[key]=b;
  }
  return delta;
}
export function mergeState(base:State, delta:State):State {
  const result={...base};
  for (const key of Object.keys(base)) {
    if (!Object.hasOwn(delta,key)) continue;
    const a=base[key],b=delta[key];
    if (nested(a)&&nested(b)) result[key]=mergeState(a,b);
    else if (Array.isArray(a) && Array.isArray(b)) result[key]=b;
    else if (typeof a===typeof b && !nested(a) && !Array.isArray(a)) result[key]=b;
  }
  return result;
}


// A broken or partially loaded interactive object must not wedge the shared
// state loop. Keep deferred snapshots, but discard a rejected batch so other
// rooms and controls can continue to acknowledge their own updates.
export function applySharedBatch(channel:{set(v:State):void|boolean},state:State,updates:State[]):
  {status:"applied"|"deferred"}|{status:"rejected";error:unknown} {
  try{
    let next=state;
    for(const change of updates)next=mergeState(next,change);
    return {status:channel.set(next)===false?"deferred":"applied"};
  }catch(error){return {status:"rejected",error};}
}
