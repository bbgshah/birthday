// Keep all telemetry and diagnostics local. Report device latency only
// when the browser exposes it; never invent measured decoder latency.
export function audioLatencyReport(rate:number,base?:number,output?:number){
  const ms=(v:number|undefined)=>typeof v==="number"&&Number.isFinite(v)&&v>=0?Math.round(v*1000):undefined;
  return {rate,baseMs:ms(base),outputMs:ms(output),quantumMs:rate>0?128000/rate:undefined};
}
export const safeSignal=(sample:number|undefined)=>Number.isFinite(sample)&&Math.abs(sample!)>=1e-24?sample!:0;
export function audiblePlanes(planes:readonly Float32Array[],from=0){
  for(let channel=from;channel<planes.length;channel++){
    const data=planes[channel];
    for(let i=0;i<data.length;i++)if(Number.isFinite(data[i])&&Math.abs(data[i])>1e-7)return true;
  }
  return false;
}
export function fallbackProgress(elapsed:number,duration=750){
  const t=Math.max(0,Math.min(1,elapsed/duration));return t*t*(3-2*t);
}
// Audio quantum based hold prevents a quiet surround passage from
// switching back to an upmixed stereo image between discrete events.
export function nativeSignalHold(previous:number,frames:number,rate:number,present:boolean){
  return present?Math.round(rate*2):Math.max(0,previous-frames);
}
// Calibration mode does not inherit extreme programme volume or trim
// settings. Its original reference setting is unchanged.
export const calibrationGain=(value:number)=>Number.isFinite(value)?Math.max(0,Math.min(.08,value)):0;
export function mediaDecodeMessage(code:number|undefined,kind:"audio"|"video",remote=false){
  if(code===1)return "Playback was cancelled. Press Play to try again.";
  if(code===2)return remote?"Media network read failed. Check access and retry.":"The media could not be read. Reopen the file and retry.";
  if(code===3)return "The "+kind+" decoder failed. Try "+(kind==="video"?"an H.264 MP4.":"an MP3 or supported PCM WAV.");
  if(code===4)return "This "+kind+" format is not supported by the browser. Try "+(kind==="video"?"an H.264 MP4.":"an MP3 or supported PCM WAV.");
  return "Could not open the "+kind+". Check the format and retry.";
}
