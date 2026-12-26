import {PHONE_HAPTIC_MODES,type PhoneHapticMode} from "./phone-haptic-model.ts";
import {PHONE_EDGE_MODES,type PhoneEdgeMode} from "./phone-edge-gesture.ts";
// Local input preferences; never part of party state or a saved game position.
export const PHONE_INPUT_KEY="birthday-phone-input-v1";
export const PHONE_SHORTCUTS=["KeyP","KeyO","KeyI","KeyU","KeyY"] as const;
export type PhoneShortcut=typeof PHONE_SHORTCUTS[number];
export type PhoneInput={shortcut:PhoneShortcut;fontScale:number;tapFeedback:boolean;largeTargets:boolean;locationIndicator:boolean;locationArrivalOnly:boolean;edgeSwipe:PhoneEdgeMode;hideScreen:boolean;haptics:PhoneHapticMode};
export const DEFAULT_PHONE_INPUT:PhoneInput={shortcut:"KeyP",fontScale:1,tapFeedback:false,largeTargets:false,locationIndicator:false,locationArrivalOnly:false,edgeSwipe:"either",hideScreen:false,haptics:"subtle"};
export function normalizePhoneInput(value:unknown):PhoneInput{
  const v=value&&typeof value==="object"?value as Partial<PhoneInput>:{};
  return {
    shortcut:PHONE_SHORTCUTS.includes(v.shortcut as PhoneShortcut)?v.shortcut!:DEFAULT_PHONE_INPUT.shortcut,
    fontScale:typeof v.fontScale==="number"&&Number.isFinite(v.fontScale)?Math.min(1.35,Math.max(1,v.fontScale)):1,
    tapFeedback:v.tapFeedback===true,
    largeTargets:v.largeTargets===true,
    locationIndicator:v.locationIndicator===true,
    locationArrivalOnly:v.locationArrivalOnly===true,
    edgeSwipe:PHONE_EDGE_MODES.includes(v.edgeSwipe as PhoneEdgeMode)?v.edgeSwipe!:DEFAULT_PHONE_INPUT.edgeSwipe,
    hideScreen:v.hideScreen===true,
    haptics:PHONE_HAPTIC_MODES.includes(v.haptics as PhoneHapticMode)?v.haptics!:DEFAULT_PHONE_INPUT.haptics,
  };
}
export function phoneInput():PhoneInput{
  try{return normalizePhoneInput(JSON.parse(localStorage.getItem(PHONE_INPUT_KEY)||"null"));}
  catch{return {...DEFAULT_PHONE_INPUT};}
}
export function savePhoneInput(input:PhoneInput){
  try{localStorage.setItem(PHONE_INPUT_KEY,JSON.stringify(normalizePhoneInput(input)));}catch{}
}
export function phoneShortcutLabel(){return phoneInput().shortcut.slice(3);}

export function phoneGestureLabel(){const p=phoneInput();return p.edgeSwipe==="off"?"Swipe up with two fingers":`Swipe up along the lower ${p.edgeSwipe==="either"?"side":p.edgeSwipe} edge (or use two fingers)`;}
