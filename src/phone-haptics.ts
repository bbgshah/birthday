import {phoneInput} from "./phone-input.ts";
import {createPhoneHapticController,type PhoneHapticCue} from "./phone-haptic-model.ts";
export function phoneVibrationSupported(){
 return typeof navigator!=="undefined"&&navigator.maxTouchPoints>0&&typeof navigator.vibrate==="function";
}
export function gentlePhoneHaptics(){
 return typeof document!=="undefined"&&(document.documentElement.classList.contains("gentle-motion")||typeof matchMedia==="function"&&matchMedia("(prefers-reduced-motion: reduce)").matches);
}
const controller=createPhoneHapticController({
 mode:()=>((window as unknown as {AV?:{hap?:number}}).AV?.hap===0?"off":phoneInput().haptics),
 gentle:gentlePhoneHaptics,
 supported:phoneVibrationSupported,
 active:()=>!document.hidden&&!!document.querySelector("#ph.on:not(.off) #phdev:not([inert])")&&!document.querySelector("dialog[open]"),
 activated:()=>!navigator.userActivation||navigator.userActivation.hasBeenActive,
 now:()=>performance.now(),
 vibrate:pattern=>navigator.vibrate(pattern),
});
export function requestPhoneHaptic(cue:PhoneHapticCue,trusted:boolean){return controller.play(cue,trusted);}
export function cancelPhoneHaptic(){controller.stop();}
