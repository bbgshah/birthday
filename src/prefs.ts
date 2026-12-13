// @ts-nocheck
// Saved audio/video preferences, viewport height helper and startup warm-up.
const ua = navigator.userAgent;
const iosDev = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const andDev = /Android/.test(ua);
const plat = iosDev ? "ios" : andDev ? "and" : "pc";
// Layout height that includes the area under Safari's toolbars (100lvh); falls back to innerHeight.
let lvp;
window.LVH = () => { try { if (!lvp) { lvp = document.createElement("div"); lvp.style.cssText = "position:fixed;left:0;top:0;width:0;height:100lvh;visibility:hidden;pointer-events:none"; document.documentElement.appendChild(lvp); } return Math.max(innerHeight, lvp.offsetHeight || 0); } catch (e) { return innerHeight; } };
const AK = "birthday-av2";

const ADEF = { vol: "100", sfx: 1, amb: 1, spatial: 1, hdrb: 0, capt: 0, hap: 1, silent: 0, p3: 0, lowlat: 1, surr: "auto", sr: "48", hrtf: 0 };
let A;
const load = (k, d) => { try { return Object.assign({}, d, JSON.parse(localStorage.getItem(k)) || {}); } catch (e) { return Object.assign({}, d); } };
A = load(AK, ADEF);
A.plat = plat;
if (!iosDev) delete A.hap;
window.AV = A;

// Real work behind the "Checking hardware" screen: warms the GPU, preloads images and fonts.
const wsleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lim = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), wsleep(ms)]);
function preImg(src) { return new Promise((res) => { const i = new Image(); i.onload = i.onerror = () => res(); i.src = src; i.decode ? i.decode().then(res, res) : 0; }); }
async function warm(min) {
  const t0 = performance.now();
  const jobs = [
    async () => {
      try { navigator.gpu && (await navigator.gpu.requestAdapter()); } catch (e) {}
    },
    () => Promise.all(["500 20px Fredoka", "600 20px Fredoka"].map((f) => document.fonts && document.fonts.load(f))),
    () => Promise.all(["img/spotify.png", "img/ui/bow.png", "img/ui/dolby.png", "img/ui/atmos.png", "img/ui/dd.png", "img/ui/dvision.png", "img/ui/hdr10.png"].map(preImg)),
    async () => { try { const C = window.AudioContext || window.webkitAudioContext; if (C) { const x = new C(); x.close && x.close(); } } catch (e) {} },
  ];
  await Promise.all(jobs.map((job) => lim(job(), 6000)));
  await wsleep(Math.max(500, min - (performance.now() - t0)));
}

window.OB2 = { warm };
export {};
