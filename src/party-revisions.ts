// Revision numbers are sender-local and never compared across connections.
// The host relays avatar streams unchanged but authors authoritative state.
export const validRevision = (v:unknown):v is number =>
  typeof v==="number" && Number.isSafeInteger(v) && v>0;

export function revisionGate(limit=128){
  const seen=new Map<string,number>();
  return {
    accept(stream:string,seq?:number){
      const previous=seen.get(stream);
      if(seq===undefined)return previous===undefined;
      if(!validRevision(seq)||seq<=(previous??0))return false;
      if(previous===undefined&&seen.size>=limit)return false;
      seen.set(stream,seq);
      return true;
    },
    forget(stream:string){seen.delete(stream);},
    clear(){seen.clear();}
  };
}

type Delta=Record<string,unknown>;
const nested=(v:unknown):v is Delta=>!!v&&typeof v==="object"&&!Array.isArray(v);

// Guests submit changed fields, not complete copies of their local state.
// A newer gain edit must not erase an older, separately delayed mute edit.
// Track individual leaves; arrays remain atomic just as in mergeState.
export function fieldRevisions(limit=32768,streamLimit=512){
  const revisions=new Map<string,number>(),modern=new Set<string>();
  return {
    accept(stream:string,patch:Delta,seq?:number):Delta|undefined {
      if(seq===undefined)return modern.has(stream)?undefined:patch;
      if(!validRevision(seq))return;
      if(!modern.has(stream)&&modern.size>=streamLimit)return;
      modern.add(stream);
      const walk=(node:Delta,path:string[]):Delta=>{
        const result:Delta=Object.create(null);
        for(const [key,value] of Object.entries(node)){
          const next=[...path,key];
          if(nested(value)){
            const children=walk(value,next);
            if(Object.keys(children).length)result[key]=children;
            continue;
          }
          const name=JSON.stringify(next),previous=revisions.get(name);
          if(seq<=(previous??0)||previous===undefined&&revisions.size>=limit)continue;
          revisions.set(name,seq);result[key]=value;
        }
        return result;
      };
      const accepted=walk(patch,[stream]);
      return Object.keys(accepted).length?accepted:undefined;
    },
  };
}

// Keep at most one pending value per field, including temporarily unloaded
// controls. This retains distinct old edits without a growing packet queue.
export function coalesceDelta(before:Delta,after:Delta):Delta {
  const next:Delta=Object.assign(Object.create(null),before);
  for(const [key,value] of Object.entries(after))
    next[key]=nested(value)&&nested(next[key])?coalesceDelta(next[key] as Delta,value):value;
  return next;
}

// A close then reopen is a different image-sharing session even if the same
// app or lock screen is visible. Revisions start at one and advance on edges.
export function phoneEpoch(){
  let held=false,epoch=1;
  return {
    observe(open:boolean){if(held!==open){held=open;epoch++;}return epoch;},
    advance(){return ++epoch;},
    get held(){return held;},
    get epoch(){return epoch;},
  };
}

export type MirrorFrame={frame:string;epoch?:number;receivedAt:number};
// Future frames can arrive before their matching pose. Keep one per member,
// never show a frame from a different session, and expire delayed frames.
export function mirrorInbox(maxAge=3000){
  let pending:MirrorFrame|undefined;
  return {
    offer(frame:MirrorFrame){
      if(pending?.epoch!==undefined&&(frame.epoch===undefined||frame.epoch<pending.epoch))return;
      pending=frame;
    },
    take(held:boolean,epoch:number|undefined,now:number){
      if(!pending)return;
      if(now-pending.receivedAt>maxAge||epoch!==undefined&&(pending.epoch===undefined||pending.epoch<epoch)){pending=undefined;return;}
      if(!held||pending.epoch!==epoch){
        // Legacy packets cannot be associated with future sessions.
        if(pending.epoch===undefined||pending.epoch===epoch)pending=undefined;
        return;
      }
      const value=pending;pending=undefined;return value.frame;
    },
    clear(){pending=undefined;},
  };
}

export type SeatPoint={x:number;y:number;z:number};
export function partySeatKey(point:SeatPoint){
  if(![point.x,point.y,point.z].every(Number.isFinite))return;
  // Scene builders use exact seat centres; centimetre quantization removes
  // floating point jitter without merging adjacent seats.
  return [point.x,point.y,point.z].map(n=>Math.round(n*100)).join(":");
}
export function partySeatWinner(seat:string,claims:Iterable<{id:string;seat?:string}>){
  let winner:string|undefined;
  for(const claim of claims)if(claim.seat===seat&&(!winner||claim.id<winner))winner=claim.id;
  return winner;
}
