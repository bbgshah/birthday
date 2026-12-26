// Short, bounded programmable pulses for supported touch browsers.
// iOS room-switch feedback is independent and remains unchanged.
export const PHONE_HAPTIC_MODES=["off","subtle","standard"] as const;
export type PhoneHapticMode=typeof PHONE_HAPTIC_MODES[number];
export type PhoneHapticCue="tap"|"unlock"|"denied"|"switch"|"gesture"|"preview";
const STANDARD:Record<PhoneHapticCue,readonly number[]>={tap:[7],unlock:[12,28,17],denied:[18,34,18],switch:[10,22,10],gesture:[14],preview:[10,22,10]};
const SUBTLE:Record<PhoneHapticCue,readonly number[]>={tap:[],unlock:[9,23,12],denied:[13,25,13],switch:[8,18,8],gesture:[9],preview:[8,18,8]};
export function phoneHapticPattern(mode:PhoneHapticMode,cue:PhoneHapticCue,gentle:boolean):number[]{
 if(mode==="off"||cue==="tap"&&(mode==="subtle"||gentle))return [];
 if(gentle)return [8];
 return [...(mode==="standard"?STANDARD:SUBTLE)[cue]];
}
export type PhoneHapticHost={
 mode:()=>PhoneHapticMode;gentle:()=>boolean;supported:()=>boolean;active:()=>boolean;activated:()=>boolean;
 now:()=>number;vibrate:(pattern:number[]|number)=>boolean;
};
export function createPhoneHapticController(host:PhoneHapticHost){
 let last=-Infinity,until=-Infinity;
 return {
  play(cue:PhoneHapticCue,trusted:boolean){
   if(!trusted||!host.supported()||!host.active()||!host.activated())return false;
   const pattern=phoneHapticPattern(host.mode(),cue,host.gentle()),now=host.now();
   if(!pattern.length||!Number.isFinite(now)||now-last<95)return false;
   // Throttle even a blocked request; do not repeatedly probe permission.
   last=now;
   try{
    const accepted=host.vibrate(pattern);
    if(accepted)until=now+pattern.reduce((sum,n)=>sum+n,0);
    return accepted;
   }catch{return false;}
  },
  stop(){
   const now=host.now();
   if(!Number.isFinite(now)||now>=until)return;
   until=-Infinity;
   // Only cancel a previously accepted, still-running pattern.
   try{if(host.supported())host.vibrate(0);}catch{}
  }
 };
}
