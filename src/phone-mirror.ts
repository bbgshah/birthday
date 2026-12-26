import {PHONE_DECODE_TIMEOUT_MS} from "./phone-decode.ts";

// One decoder and one replaceable queued image per displayed phone. Closing,
// reopening, disposal or a stalled decoder invalidates old completions.
export function latestPhoneMirror<T>(
  decode:(frame:string,signal:AbortSignal)=>Promise<T>,
  paint:(image:T)=>void,
  release:(image:T)=>void,
  clear:()=>void,
  timeout=PHONE_DECODE_TIMEOUT_MS
){
  let held=false,epoch:number|undefined,pending:string|undefined;
  let active:{abort:AbortController;timer:ReturnType<typeof setTimeout>}|undefined;
  function pump(){
    if(!held||active||pending===undefined)return;
    const frame=pending;pending=undefined;
    const abort=new AbortController();
    const job={abort,timer:setTimeout(()=>abort.abort(),timeout)};
    active=job;
    const finish=()=>{
      clearTimeout(job.timer);
      if(active!==job)return;
      active=undefined;
      pump();
    };
    abort.signal.addEventListener("abort",finish,{once:true});
    // Asynchronous decoder setup may throw synchronously as well.
    void Promise.resolve().then(()=>decode(frame,abort.signal)).then(image=>{
      try{
        if(active===job&&held&&!abort.signal.aborted)paint(image);
      }finally{release(image);}
    }).catch(()=>{/* A corrupt or interrupted frame is disposable. */}).finally(finish);
  }
  return {
    setSession(open:boolean,nextEpoch?:number){
      if(open===held&&nextEpoch===epoch)return;
      held=open;epoch=nextEpoch;pending=undefined;
      const job=active;active=undefined;
      job?.abort.abort();clear();
    },
    push(frame:string){if(held){pending=frame;pump();}},
  };
}

// Event-driven decoding works in browsers where Image.decode() is missing
// or can stall. Cancellation removes the src and every retained listener.
export function loadMirrorImage(frame:string,signal:AbortSignal):Promise<HTMLImageElement>{
  return new Promise((resolve,reject)=>{
    if(signal.aborted){reject(new Error("Cancelled phone image"));return;}
    const image=new Image();
    const detach=()=>{
      signal.removeEventListener("abort",cancel);
      image.onload=image.onerror=null;
    };
    const cancel=()=>{detach();image.removeAttribute("src");reject(new Error("Cancelled phone image"));};
    signal.addEventListener("abort",cancel,{once:true});
    image.onload=()=>{detach();resolve(image);};
    image.onerror=cancel;
    try{image.src=frame;}catch{cancel();}
  });
}
