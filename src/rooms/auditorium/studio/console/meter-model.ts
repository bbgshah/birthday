export type MeterSample={rms:number;pk:number;t:number;hold:number;holdAt:number;clipUntil:number};
const db=(n:number)=>Number.isFinite(n)?Math.max(-120,Math.min(48,n)):-120;
export function nextMeterSample(previous:MeterSample|undefined,rms:number,peak:number,t:number):MeterSample{
 const pk=db(peak),prior=previous?.hold??-120,elapsed=previous?Math.max(0,t-Math.max(previous.t,previous.holdAt+900)):0;
 const decayed=prior-elapsed*.012;
 const raised=pk>=decayed;
 return {rms:db(rms),pk,t,hold:raised?pk:decayed,holdAt:raised?t:previous?.holdAt??t,
  clipUntil:pk>=0?t+1500:previous?.clipUntil??-Infinity};
}
export type MeterReading={state:"unmeasured"|"inactive"|"stale"|"silent"|"signal";rms:number;peak:number;hold:number;clip:boolean};
export function meterReading(sample:MeterSample|undefined,active:boolean,t:number):MeterReading{
 const empty={rms:-90,peak:-90,hold:-90,clip:false};
 if(!active)return {state:"inactive",...empty};
 if(!sample)return {state:"unmeasured",...empty};
 if(t-sample.t>500)return {state:"stale",...empty};
 return {state:sample.pk>-75?"signal":"silent",rms:sample.rms,peak:sample.pk,hold:sample.hold,clip:t<sample.clipUntil};
}
