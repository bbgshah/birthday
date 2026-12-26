export const COUNTDOWN_RANGE_MS=7*24*60*60*1000;
export function validCountdown(value:unknown,now:number){
 return typeof value==="number"&&Number.isSafeInteger(value)&&Number.isFinite(now)&&(value===0||Math.abs(value-now)<=COUNTDOWN_RANGE_MS);
}
export function countdownText(deadline:number,now:number){
 if(!deadline)return "No countdown set";
 const ms=Math.max(0,deadline-now);if(ms===0)return "It’s time!";
 const seconds=Math.ceil(ms/1000),d=Math.floor(seconds/86400),h=Math.floor(seconds/3600)%24,m=Math.floor(seconds/60)%60,s=seconds%60;
 return `${d?d+"d ":""}${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
}
export function localDateTimeValue(ms:number){
 const d=new Date(ms),pad=(v:number)=>String(v).padStart(2,"0");return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
