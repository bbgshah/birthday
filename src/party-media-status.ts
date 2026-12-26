// Media faults are aggregate only. Never include source URLs, decoded titles
// or player identities in the group readiness indicator.
export type ReadinessFault="decode"|"network"|"gesture";
export const validReadinessFault=(value:unknown):value is ReadinessFault=>
  value==="decode"||value==="network"||value==="gesture";
export function mediaFault(error:{code:number}|null,blocked:boolean):ReadinessFault|undefined {
  if(error?.code===3||error?.code===4)return "decode";
  if(error?.code===2)return "network";
  if(blocked)return "gesture";
}
export function readinessFaultCount<T>(members:Iterable<T>,reports:Map<T,{at:number;fault?:ReadinessFault}>,local:ReadinessFault|undefined,now:number){
  const result={decode:0,network:0,gesture:0};
  if(local)result[local]++;
  for(const member of members){
    const sample=reports.get(member);
    if(sample?.fault&&now-sample.at<3500)result[sample.fault]++;
  }
  return result;
}
export function readinessFaultLabel(faults?:{decode:number;network:number;gesture:number}){
  if(!faults)return "";
  const parts:string[]=[];
  if(faults.decode)parts.push(faults.decode+" cannot decode");
  if(faults.network)parts.push(faults.network+" network error");
  if(faults.gesture)parts.push(faults.gesture+" need playback permission");
  return parts.length?" · "+parts.join(" · "):"";
}
export function validReadinessFaults(value:unknown){
  if(!value||typeof value!=="object")return false;
  const v=value as Record<string,unknown>;
  return ["decode","network","gesture"].every(k=>Number.isSafeInteger(v[k])&&(v[k] as number)>=0&&(v[k] as number)<=6)&&
    Number(v.decode)+Number(v.network)+Number(v.gesture)<=6;
}
