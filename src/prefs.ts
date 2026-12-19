declare global { interface Window { LVH:()=>number; AV:Partial<typeof ADEF> & {plat:string} } }
// Saved audio/video preferences and viewport height helper.
const ua = navigator.userAgent;
const iosDev = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const andDev = /Android/.test(ua);
const plat = iosDev ? "ios" : andDev ? "and" : "pc";
// Layout height that includes the area under Safari's toolbars (100lvh); falls back to innerHeight.
let lvp:HTMLDivElement|undefined;
window.LVH = () => { try { if (!lvp) { lvp = document.createElement("div"); lvp.style.cssText = "position:fixed;left:0;top:0;width:0;height:100lvh;visibility:hidden;pointer-events:none"; document.documentElement.appendChild(lvp); } return Math.max(innerHeight, lvp.offsetHeight || 0); } catch (e) { return innerHeight; } };
const AK = "birthday-av2";

const ADEF = { vol: "100", sfx: 1, amb: 1, spatial: 1, hdrb: 0, capt: 0, hap: 1, silent: 0, p3: 0, lowlat: 1, surr: "auto", sr: "48", hrtf: 0 };

const load = (k:string, d:typeof ADEF):Partial<typeof ADEF> => { try { return Object.assign({}, d, JSON.parse(localStorage.getItem(k)??"{}") || {}); } catch (e) { return Object.assign({}, d); } };
const A = {...load(AK, ADEF),plat};
if (!iosDev) delete A.hap;
window.AV = A;

export {};
