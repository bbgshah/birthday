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
