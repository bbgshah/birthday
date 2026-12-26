import {phoneInput} from "./phone-input.ts";
// The party sees a read-only indication of these apps, not typed numbers,
// message drafts, search history, personalized settings, or private media.
// Public home controls, media playback and games still mirror normally.
const PRIVATE_APPS=new Set(["phone","messages","camera","photos","safari","maps","settings"]);
export function privatePhoneApp(id:unknown){return typeof id==="string"&&PRIVATE_APPS.has(id);}
export function privatePhoneScreen(screen:HTMLElement){return phoneInput().hideScreen||(screen as HTMLElement&{visiblePrivateApp?:boolean}).visiblePrivateApp===true;}

// Local files and untransmitted previews can expose private names. A live
// shared Server stream is already party-visible, so its exact title may
// still appear with the public Home transport. Never reflect a transitional
// "Opening <local file>" status even while an old Server stream is active.
export function sharedMediaStatusVisible(text:string){
 if(typeof window==="undefined")return false;
 const cinema=(window as unknown as {Cinema?:{drive?:()=>unknown;transmitting?:()=>boolean}}).Cinema;
 try{const media=cinema?.drive?.() as {title?:unknown}|undefined;return typeof media?.title==="string"&&text.trim()===media.title.trim()&&cinema?.transmitting?.()===true;}catch{return false;}
}
