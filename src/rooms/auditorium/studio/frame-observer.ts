// Observe decoded frame serials only while a programme/preview can be seen.
// A callback from an older source or hidden view never schedules another.
type FrameSource = Pick<HTMLVideoElement,"requestVideoFrameCallback"|"cancelVideoFrameCallback">;
export function createVideoFrameObserver(source: Partial<FrameSource>) {
  let active = false, token = 0, frame = -1, handle: number | undefined;
  function schedule() {
    if (!active || handle !== undefined || !source.requestVideoFrameCallback) return;
    const generation = token;
    try{
      const request=source.requestVideoFrameCallback((_now,meta)=>{
        if(handle!==request)return;
        handle=undefined;
        if(active&&generation===token)frame=meta.presentedFrames;
        schedule();
      });
      handle=request;
    }catch{frame=-1; /* currentTime fallback */}
  }
  function invalidate() {
    token++;
    frame=-1;
    if(handle!==undefined&&source.cancelVideoFrameCallback){
      try{source.cancelVideoFrameCallback(handle);handle=undefined;}
      catch{/* retain the slot until the existing callback returns */}
    }
  }
  return {
    get frame(){return frame},
    setActive(next:boolean){
      if(active===next)return;
      active=next;
      if(!active)invalidate();
      else schedule();
    },
    reset(){invalidate();schedule();},
  };
}
