export const SOUND_CAPTION_MS=2200;
export type CaptionPoint={x:number;y:number;z:number};
export function nearbyCaptionSource(source:CaptionPoint|null|undefined,listener:CaptionPoint|null){
 if(!source||!listener||![source.x,source.y,source.z,listener.x,listener.y,listener.z].every(Number.isFinite))return false;
 return Math.abs(source.y-listener.y)<=1.5&&Math.hypot(source.x-listener.x,source.z-listener.z)<=6;
}
export function createCaptionGate(){
 let text="",until=0,lastNearby=-Infinity,explicitUntil=0;
 function reset(){text="";until=explicitUntil=0;lastNearby=-Infinity;}
 function accept(next:string,now:number,nearby:boolean){
  if(!next||!Number.isFinite(now))return false;
  if(nearby&&(now<explicitUntil||now-lastNearby<650))return false;
  if(next===text&&now<until)return false;
  text=next;until=now+SOUND_CAPTION_MS;
  if(nearby)lastNearby=now;else explicitUntil=now+SOUND_CAPTION_MS;
  return true;
 }
 return {accept,reset};
}
