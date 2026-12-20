// Percentage measures contiguous playable time, never bytes downloaded.
export const PRELOAD_SECONDS = 10;
export function bufferPercent(media: Pick<HTMLMediaElement,"duration"|"currentTime"|"buffered"|"readyState"|"seeking"|"error">) {
  const {currentTime:t,duration,buffered}=media;
  if (media.error || media.seeking || media.readyState<2 || !Number.isFinite(t) || !(duration>0)) return 0;
  const goal=Math.min(PRELOAD_SECONDS,duration-t);
  if (goal<=0) return 100;
  for (let i=0;i<buffered.length;i++) {
    if (buffered.start(i)>t+.05 || buffered.end(i)<t) continue;
    const ahead=buffered.end(i)-t;
    return ahead+.04>=goal ? 100 : Math.floor(100*ahead/goal);
  }
  return 0;
}

export function groupProgress<T>(members:Iterable<T>, reports:Map<T,{percent:number;at:number}>, local:number, now:number) {
  let minimum=local, ready=Number(local===100), total=1;
  for (const member of members) {
    const sample=reports.get(member);
    const percent=sample && now-sample.at<3500 ? sample.percent : 0;
    minimum=Math.min(minimum,percent);
    ready+=Number(percent===100);
    total++;
  }
  return {minimum,ready,total};
}

// Some mobile browsers suspend a paused preload after the first byte range.
// Briefly run only the guest decoder, muted, then restore the host position.
// Do not advertise readiness until the seek back to the held position settles.
export function guestPreload() {
  let key="", high=-1, since=0, attempts=0;
  let active: {video:HTMLVideoElement; position:number; muted:boolean; rate:number; timer:number} | undefined;
  function stop(restore=true) {
    const job=active;
    if(!job)return;
    active=undefined;
    clearTimeout(job.timer);
    const v=job.video;
    v.pause();
    if(restore && v.readyState && !v.error && Math.abs(v.currentTime-job.position)>.01)
      v.currentTime=job.position;
    v.playbackRate=job.rate;
    v.muted=job.muted;
    delete v.dataset.preloading;
  }
  function reset() {
    stop(false);
    key="";high=-1;attempts=0;
  }
  function prime(v:HTMLVideoElement, position:number, now:number) {
    if(active || v.error || v.seeking)return;
    attempts++;
    since=now;
    const job=active={video:v,position,muted:v.muted,rate:v.playbackRate,timer:0};
    v.dataset.preloading="1";
    v.muted=true;
    job.timer=window.setTimeout(()=>{if(active===job)stop();},3000);
    try {
      v.playbackRate=.25;
      void v.play().catch(()=>{if(active===job)stop();});
    } catch {stop();}
  }
  function stalled(v:HTMLVideoElement, now:number) {
    const percent=bufferPercent(v);
    if(percent>high){high=percent;since=now;}
    if(active && (percent===100 || v.error || v.ended))stop();
    return !active && !v.error && percent<100 && now-since>=3000;
  }
  return {
    reset, prime,
    running:()=>!!active,
    align(id:string) {
      if(key!==id){reset();key=id;}
      return !!active;
    },
    tick(v:HTMLVideoElement,position:number,now:number) {
      if(!stalled(v,now))return false;
      if(!attempts && v.paused && !v.seeking && !document.hidden){
        prime(v,position,now);
        return false;
      }
      return true;
    }
  };
}

// Let the media element keep its audio and picture on the same clock.
// A delayed heartbeat must not flush a healthy decoder or change pitch.
export function playbackGuard() {
  let driftSince=-1, direction=0, corrected=-Infinity, lowSince=-1;
  function reset() {
    driftSince=lowSince=-1;
    direction=0;
    corrected=-Infinity;
  }
  return {
    reset,
    seek(offset:number,now:number) {
      if(Math.abs(offset)<2 || now-corrected<8000) {
        driftSince=-1;
        return false;
      }
      if(driftSince<0 || direction!==Math.sign(offset)) {
        driftSince=now;
        direction=Math.sign(offset);
        return false;
      }
      if(now-driftSince<1500)return false;
      corrected=now;
      driftSince=-1;
      return true;
    },
    rebuffer(percent:number,now:number) {
      if(percent>=10){lowSince=-1;return false;}
      if(lowSince<0)lowSince=now;
      return now-lowSince>=750;
    },
  };
}
