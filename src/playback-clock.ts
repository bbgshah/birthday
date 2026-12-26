export type PlayheadSample={t:number;paused:boolean;at:number;waiting?:boolean};
// All samples are stamped by the receiving device's monotonic clock.
// A civil-clock adjustment (or different timezone) cannot seek a movie.
export function playheadAt(sample:PlayheadSample,now:number) {
  const elapsed=Number.isFinite(now-sample.at)?Math.max(0,now-sample.at)/1000:0;
  return Math.max(0,sample.t+(sample.paused||sample.waiting?0:elapsed));
}

// YouTube reports its old state and position while a remote command is
// pending. Those transient reports must not be broadcast as new seeks.
export class PlaybackEchoGuard {
  private pending?:{sample:PlayheadSample;deadline:number};
  begin(sample:PlayheadSample,now:number) {
    this.pending={sample:{...sample},deadline:now+1600};
  }
  clear(){this.pending=undefined;}
  active(now:number){return !!this.pending&&now<this.pending.deadline;}
  observe(sample:PlayheadSample,now:number) {
    const pending=this.pending;
    if(!pending)return false;
    if(now>=pending.deadline){this.clear();return false;}
    const position=playheadAt(pending.sample,now);
    if(sample.paused===pending.sample.paused&&Math.abs(sample.t-position)<.9)this.clear();
    return true;
  }
}
