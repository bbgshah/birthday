import { gameHeight } from "./viewport";
declare global { interface Window { LVH:()=>number; AV:Partial<typeof ADEF> & {plat:string} } }
// Saved audio/video preferences and viewport height helper.
const ua = navigator.userAgent;
const iosDev = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const andDev = /Android/.test(ua);
const plat = iosDev ? "ios" : andDev ? "and" : "pc";
window.LVH = gameHeight;
const AK = "birthday-av2";

const ADEF = { vol: "100", ambienceVol:"100",uiVol:"100",effectsVol:"100",mediaVol:"100", sfx: 1, amb: 1, thunder: 0, spatial: 1, hdrb: 0, capt: 0, hap: 1, silent: 0, p3: 0, lowlat: 1, surr: "auto", sr: "48", hrtf: 0 };

const load = (k:string, d:typeof ADEF):Partial<typeof ADEF> => { try { return Object.assign({}, d, JSON.parse(localStorage.getItem(k)??"{}") || {}); } catch (e) { return Object.assign({}, d); } };
const A = {...load(AK, ADEF),plat};
if (!iosDev) delete A.hap;
window.AV = A;

export {};
